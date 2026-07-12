import { fail, redirect } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

// Deliberately does NOT auto-redirect into Team Chat: this route is the
// chat list itself now (mobile shows it full-screen, desktop shows it beside
// the sidebar), and the "back to list" button in the thread header links
// here - if this redirected into a conversation, back would never work.
export const load: PageServerLoad = async () => {
	return {};
};

export const actions: Actions = {
	startDirectMessage: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile?.restaurant_id || !user) return fail(401, { error: 'Sign in required.' });

		const formData = await request.formData();
		const otherId = String(formData.get('otherProfileId') ?? '');
		if (!otherId || otherId === user.id) return fail(400, { error: 'Choose a teammate to message.' });

		// Reuse an existing 1:1 conversation between exactly these two people, if one exists.
		const { data: directConvos } = await supabase
			.from('chat_conversations')
			.select('id')
			.eq('restaurant_id', profile.restaurant_id)
			.eq('type', 'direct');
		const convIds = (directConvos ?? []).map((c) => c.id);

		if (convIds.length) {
			const { data: members } = await supabase.from('chat_conversation_members').select('conversation_id, profile_id').in('conversation_id', convIds);
			const byConv = new Map<string, Set<string>>();
			for (const m of members ?? []) {
				const set = byConv.get(m.conversation_id) ?? new Set<string>();
				set.add(m.profile_id);
				byConv.set(m.conversation_id, set);
			}
			for (const [convId, memberSet] of byConv) {
				if (memberSet.size === 2 && memberSet.has(user.id) && memberSet.has(otherId)) {
					redirect(303, `/chat/${convId}`);
				}
			}
		}

		// Generate the id ourselves and skip .select(): asking Postgres to return the
		// new row re-runs the SELECT policy against it via is_chat_member(), which
		// re-queries chat_conversations by id - a self-referential lookup that can't
		// see this same in-progress INSERT's row yet, and fails every time.
		const conversationId = randomUUID();
		const { error: createError } = await supabase
			.from('chat_conversations')
			.insert({ id: conversationId, restaurant_id: profile.restaurant_id, type: 'direct', created_by: user.id });
		if (createError) return fail(400, { error: createError.message });

		// Two sequential inserts, not one batched call: within a single multi-row
		// INSERT, row 2's policy check can't yet see row 1 as "already a member".
		const { error: selfError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: user.id });
		if (selfError) return fail(400, { error: selfError.message });

		const { error: memberError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: otherId });
		if (memberError) return fail(400, { error: memberError.message });

		redirect(303, `/chat/${conversationId}`);
	},

	openShiftGroup: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile?.restaurant_id || !user) return fail(401, { error: 'Sign in required.' });

		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const shiftDate = String(formData.get('shiftDate') ?? '');
		if (!branchId || !shiftDate) return fail(400, { error: 'Choose a branch and date.' });

		const dayStart = new Date(`${shiftDate}T00:00:00`);
		const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
		const { data: shifts } = await supabase
			.from('shifts')
			.select('profile_id')
			.eq('branch_id', branchId)
			.gte('start_time', dayStart.toISOString())
			.lt('start_time', dayEnd.toISOString());

		const scheduledIds = new Set((shifts ?? []).map((s) => s.profile_id));

		let conversationId: string;
		const { data: existing } = await supabase
			.from('chat_conversations')
			.select('id')
			.eq('branch_id', branchId)
			.eq('shift_date', shiftDate)
			.eq('type', 'shift')
			.maybeSingle();

		if (existing) {
			conversationId = existing.id;
		} else {
			conversationId = randomUUID();
			const { error: createError } = await supabase
				.from('chat_conversations')
				.insert({ id: conversationId, restaurant_id: profile.restaurant_id, type: 'shift', branch_id: branchId, shift_date: shiftDate, created_by: user.id });
			if (createError) return fail(400, { error: createError.message });
		}

		// Whoever opens the group should be able to see it, even if not personally scheduled that day.
		scheduledIds.add(user.id);

		await supabase
			.from('chat_conversation_members')
			.upsert({ conversation_id: conversationId, profile_id: user.id }, { onConflict: 'conversation_id,profile_id', ignoreDuplicates: true });

		const others = [...scheduledIds].filter((id) => id !== user.id);
		if (others.length) {
			await supabase
				.from('chat_conversation_members')
				.upsert(
					others.map((id) => ({ conversation_id: conversationId, profile_id: id })),
					{ onConflict: 'conversation_id,profile_id', ignoreDuplicates: true }
				);
		}

		redirect(303, `/chat/${conversationId}`);
	}
};
