import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { reportIncident } from '$lib/server/incidents';

const TRIAGE_ROLES = ['owner', 'ops_manager', 'manager', 'supervisor'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	const canTriage = Boolean(profile && TRIAGE_ROLES.includes(profile.role));

	const [incidentsRes, branchesRes, managersRes] = await Promise.all([
		supabase
			.from('incidents')
			.select('*, reporter:profiles!incidents_reported_by_fkey(full_name), assignee:profiles!incidents_assigned_to_fkey(full_name), branches(name)')
			.order('created_at', { ascending: false })
			.limit(100),
		supabase.from('branches').select('id, name').order('name'),
		canTriage
			? supabase.from('profiles').select('id, full_name').in('role', TRIAGE_ROLES).order('full_name')
			: Promise.resolve({ data: [] as { id: string; full_name: string }[] })
	]);

	const incidents = await Promise.all(
		(incidentsRes.data ?? []).map(async (incident) => {
			if (!incident.photo_path) return { ...incident, photoUrl: null };
			const { data: signed } = await supabase.storage.from('incident-photos').createSignedUrl(incident.photo_path, 3600);
			return { ...incident, photoUrl: signed?.signedUrl ?? null };
		})
	);

	return {
		incidents,
		branches: branchesRes.data ?? [],
		managers: managersRes.data ?? [],
		canTriage
	};
};

export const actions: Actions = {
	report: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);

		const formData = await request.formData();
		const type = String(formData.get('type') ?? 'incident');
		const severity = String(formData.get('severity') ?? 'medium');
		const branchId = String(formData.get('branchId') ?? '');
		const description = String(formData.get('description') ?? '').trim();
		const photo = formData.get('photo') as File | null;

		let photoPath: string | null = null;
		if (profile?.restaurant_id && photo && photo.size > 0) {
			photoPath = `${profile.restaurant_id}/${Date.now()}-${photo.name}`;
			const { error: uploadError } = await supabase.storage.from('incident-photos').upload(photoPath, photo);
			if (uploadError) return fail(400, { error: uploadError.message });
		}

		const result = await reportIncident(supabase, user, profile, { type, severity, branchId, description, photoPath });
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	update: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile || !TRIAGE_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Only supervisors and managers can update incidents.' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const status = String(formData.get('status') ?? 'open');
		const assignedTo = String(formData.get('assignedTo') ?? '');

		const { error: updateError } = await supabase
			.from('incidents')
			.update({
				status,
				assigned_to: assignedTo || null,
				resolved_at: status === 'resolved' ? new Date().toISOString() : null
			})
			.eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	}
};
