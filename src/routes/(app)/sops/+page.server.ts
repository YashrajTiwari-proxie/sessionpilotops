import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const canManage = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	const [sopsRes, myAcksRes] = await Promise.all([
		supabase.from('sops').select('*, sop_acknowledgements(id)').order('created_at', { ascending: false }),
		user ? supabase.from('sop_acknowledgements').select('sop_id').eq('profile_id', user.id) : Promise.resolve({ data: [] })
	]);

	const ackedIds = new Set((myAcksRes.data ?? []).map((a) => a.sop_id));

	return {
		sops: (sopsRes.data ?? []).map((s) => ({ ...s, acknowledgedByMe: ackedIds.has(s.id) })),
		canManage
	};
};
