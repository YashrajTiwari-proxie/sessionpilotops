import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { loadOwnProfile } from '$lib/server/profile';
import { renderContractDocx } from '$lib/server/contractDocx';

export const GET: RequestHandler = async ({ params, locals: { supabase, user } }) => {
	const profile = await loadOwnProfile(supabase, user);
	if (!profile) error(401, 'Not signed in.');

	const admin = getSupabaseAdmin();
	const { data: contract } = await admin.from('contracts').select('*').eq('id', params.id).single();
	if (!contract) error(404, 'Contract not found.');

	const isOwnRestaurant = profile.restaurant_id && profile.restaurant_id === contract.restaurant_id && ['owner', 'ops_manager'].includes(profile.role);
	if (!profile.is_super_admin && !isOwnRestaurant) {
		error(403, 'Not authorized to view this contract.');
	}

	const docxBuffer = await renderContractDocx(contract);
	return new Response(new Uint8Array(docxBuffer), {
		headers: {
			'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'content-disposition': `attachment; filename="contract-v${contract.version}.docx"`
		}
	});
};
