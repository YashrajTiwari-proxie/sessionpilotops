import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { generateAiSummary } from '$lib/server/gemini';

export const POST: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) {
		error(401, 'Not authenticated.');
	}

	const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
	if (!profile?.restaurant_id) {
		error(400, 'No restaurant associated with this account.');
	}

	const sevenDaysAgo = new Date();
	sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
	const since = sevenDaysAgo.toISOString();

	// RLS scopes every read below to the caller's own restaurant.
	const [tasksRes, tempRes, wasteRes, checklistRes] = await Promise.all([
		supabase.from('tasks').select('status, priority, title').gte('created_at', since),
		supabase.from('temperature_logs').select('area, value_c, is_critical').gte('created_at', since),
		supabase.from('waste_logs').select('reason, weight_kg, cost').gte('created_at', since),
		supabase.from('checklist_runs').select('status').gte('created_at', since)
	]);

	const tasks = tasksRes.data ?? [];
	const temps = tempRes.data ?? [];
	const waste = wasteRes.data ?? [];
	const checklists = checklistRes.data ?? [];

	const overdueTasks = tasks.filter((t) => t.status === 'overdue').length;
	const completedTasks = tasks.filter((t) => t.status === 'completed').length;
	const criticalTemps = temps.filter((t) => t.is_critical).length;
	const totalWasteKg = waste.reduce((sum, w) => sum + (w.weight_kg ?? 0), 0);
	const totalWasteCost = waste.reduce((sum, w) => sum + (w.cost ?? 0), 0);
	const overdueChecklists = checklists.filter((c) => c.status === 'overdue').length;
	const completedChecklists = checklists.filter((c) => c.status === 'completed').length;
	const hasAnyData = tasks.length > 0 || temps.length > 0 || waste.length > 0 || checklists.length > 0;

	const prompt = `You are an operations assistant for a restaurant management platform called SessionPilot OPS.
Summarize the last 7 days of operations for a restaurant manager in plain, concise prose (max ~150 words).
Highlight risks first, then wins. Be specific and actionable.

Data:
- Tasks: ${tasks.length} total, ${completedTasks} completed, ${overdueTasks} overdue
- Checklists: ${checklists.length} total runs, ${completedChecklists} completed, ${overdueChecklists} overdue
- Temperature logs: ${temps.length} recorded, ${criticalTemps} flagged critical
- Waste: ${totalWasteKg.toFixed(1)}kg logged, estimated cost ${totalWasteCost.toFixed(2)} SEK
${hasAnyData ? '' : '\nNote: little to no data was recorded in the last 7 days - mention this and suggest getting daily checklists and temperature logging started.'}`;

	let content: string;
	try {
		content = await generateAiSummary(prompt);
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'Failed to generate AI summary.');
	}

	const periodEnd = new Date();
	let saved;
	try {
		const { data, error: insertError } = await getSupabaseAdmin()
			.from('ai_summaries')
			.insert({
				restaurant_id: profile.restaurant_id,
				period_start: sevenDaysAgo.toISOString().slice(0, 10),
				period_end: periodEnd.toISOString().slice(0, 10),
				content
			})
			.select()
			.single();
		if (insertError) {
			error(500, insertError.message);
		}
		saved = data;
	} catch (e) {
		error(500, e instanceof Error ? e.message : 'Failed to save AI summary.');
	}

	return json(saved);
};
