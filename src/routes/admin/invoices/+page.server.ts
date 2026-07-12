import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

export const load: PageServerLoad = async ({ locals: { supabase }, url }) => {
	const statusFilter = url.searchParams.get('status') ?? '';

	let query = supabase.from('invoices').select('*, restaurants(name)').order('period_start', { ascending: false });
	if (statusFilter) query = query.eq('status', statusFilter);

	const { data } = await query;

	return { invoices: data ?? [], statusFilter };
};

export const actions: Actions = {
	markPaid: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile) return fail(401, { error: 'Not signed in.' });

		const formData = await request.formData();
		const invoiceId = String(formData.get('invoiceId') ?? '');

		const { error: updateError } = await supabase
			.from('invoices')
			.update({ status: 'paid', paid_at: new Date().toISOString(), paid_by: profile.id })
			.eq('id', invoiceId);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	}
};
