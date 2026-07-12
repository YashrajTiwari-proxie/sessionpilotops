import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (profile && !['owner', 'ops_manager', 'manager'].includes(profile.role)) {
		redirect(303, '/sops');
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const title = String(formData.get('title') ?? '').trim();
		const description = String(formData.get('description') ?? '').trim();
		const files = formData.getAll('attachments') as File[];

		if (!title) return fail(400, { error: 'Title is required.' });
		if (!profile?.restaurant_id || !user) return fail(400, { error: 'No restaurant found.' });

		const { data: sop, error: insertError } = await supabase
			.from('sops')
			.insert({ restaurant_id: profile.restaurant_id, title, description: description || null, created_by: user.id })
			.select()
			.single();

		if (insertError || !sop) return fail(400, { error: insertError?.message ?? 'Failed to create SOP.' });

		const attachments: { name: string; path: string }[] = [];
		for (const file of files) {
			if (!file || file.size === 0) continue;
			const path = `${profile.restaurant_id}/${sop.id}/${Date.now()}-${file.name}`;
			const { error: uploadError } = await supabase.storage.from('sop-attachments').upload(path, file);
			if (!uploadError) attachments.push({ name: file.name, path });
		}

		if (attachments.length > 0) {
			await supabase.from('sops').update({ attachments }).eq('id', sop.id);
		}

		redirect(303, `/sops/${sop.id}`);
	}
};
