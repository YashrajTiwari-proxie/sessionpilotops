import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { loadOwnProfile } from '$lib/server/profile';
import { renderInvoicePdf } from '$lib/server/invoicePdf';

export const GET: RequestHandler = async ({ params, locals: { supabase, user } }) => {
	const profile = await loadOwnProfile(supabase, user);
	if (!profile) error(401, 'Not signed in.');

	const admin = getSupabaseAdmin();
	const { data: invoice } = await admin.from('invoices').select('*').eq('id', params.id).single();
	if (!invoice) error(404, 'Invoice not found.');

	const isOwnRestaurant = profile.restaurant_id && profile.restaurant_id === invoice.restaurant_id && ['owner', 'ops_manager'].includes(profile.role);
	if (!profile.is_super_admin && !isOwnRestaurant) {
		error(403, 'Not authorized to view this invoice.');
	}

	const pdf = await renderInvoicePdf(invoice);
	return new Response(new Uint8Array(pdf), {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': `attachment; filename="${invoice.invoice_number}.pdf"`
		}
	});
};
