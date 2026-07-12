import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const { data } = await supabase.from('company_settings').select('*').limit(1).single();
	return { company: data };
};

export const actions: Actions = {
	update: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const legalName = String(formData.get('legalName') ?? '').trim();

		if (!id || !legalName) return fail(400, { error: 'Legal name is required.' });

		const { error: updateError } = await supabase
			.from('company_settings')
			.update({
				legal_name: legalName,
				address_line1: String(formData.get('addressLine1') ?? '').trim() || null,
				address_line2: String(formData.get('addressLine2') ?? '').trim() || null,
				postal_code: String(formData.get('postalCode') ?? '').trim() || null,
				city: String(formData.get('city') ?? '').trim() || null,
				country: String(formData.get('country') ?? 'NL').trim(),
				kvk_number: String(formData.get('kvkNumber') ?? '').trim() || null,
				branch_number: String(formData.get('branchNumber') ?? '').trim() || null,
				vat_number: String(formData.get('vatNumber') ?? '').trim() || null,
				bank_name: String(formData.get('bankName') ?? '').trim() || null,
				iban: String(formData.get('iban') ?? '').trim() || null,
				bic: String(formData.get('bic') ?? '').trim() || null,
				email: String(formData.get('email') ?? '').trim() || null,
				phone: String(formData.get('phone') ?? '').trim() || null,
				updated_at: new Date().toISOString()
			})
			.eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	}
};
