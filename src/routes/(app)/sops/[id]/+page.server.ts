import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase, user }, parent }) => {
	const { profile } = await parent();

	const { data: sop } = await supabase
		.from('sops')
		.select('*, sop_acknowledgements(id, profile_id, acknowledged_at, profiles(full_name))')
		.eq('id', params.id)
		.maybeSingle();

	if (!sop) {
		error(404, 'SOP not found.');
	}

	const attachmentsWithUrls = await Promise.all(
		(sop.attachments ?? []).map(async (att: { name: string; path: string }) => {
			const { data: signed } = await supabase.storage.from('sop-attachments').createSignedUrl(att.path, 3600);
			return { ...att, url: signed?.signedUrl ?? null };
		})
	);

	const { data: myAck } = user
		? await supabase.from('sop_acknowledgements').select('id').eq('sop_id', params.id).eq('profile_id', user.id).maybeSingle()
		: { data: null };

	const canManage = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	return { sop, attachments: attachmentsWithUrls, acknowledgedByMe: Boolean(myAck), canManage };
};

export const actions: Actions = {
	acknowledge: async ({ params, locals: { supabase, user } }) => {
		if (!user) return fail(401, { error: 'Not authenticated.' });

		const { error: insertError } = await supabase
			.from('sop_acknowledgements')
			.insert({ sop_id: params.id, profile_id: user.id });

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	}
};
