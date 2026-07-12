import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { loadOwnProfile } from '$lib/server/profile';
import { generateTempPassword } from '$lib/server/password';
import { FEATURE_KEYS } from '$lib/features';

export const load: PageServerLoad = async () => {
	return {};
};

export const actions: Actions = {
	create: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();

		const displayName = String(formData.get('displayName') ?? '').trim();
		const legalName = String(formData.get('legalName') ?? '').trim();
		const country = String(formData.get('country') ?? '');
		const orgNumber = String(formData.get('orgNumber') ?? '').trim();
		const kvkNumber = String(formData.get('kvkNumber') ?? '').trim();
		const address = String(formData.get('address') ?? '').trim();
		const googleMapsUrl = String(formData.get('googleMapsUrl') ?? '').trim();
		const currency = String(formData.get('currency') ?? '');
		const timeFormat = String(formData.get('timeFormat') ?? '24h');
		const planPriceAmount = Number(formData.get('planPriceAmount') ?? 0);
		const planPricePeriod = String(formData.get('planPricePeriod') ?? '');
		const billingFrequency = String(formData.get('billingFrequency') ?? '');
		const commitmentMode = String(formData.get('commitmentMode') ?? 'none');
		const commitmentMonths = commitmentMode === 'months' ? Number(formData.get('commitmentMonths') ?? 0) : null;
		const commitmentStartDate = String(formData.get('commitmentStartDate') ?? '') || null;
		const ownerFullName = String(formData.get('ownerFullName') ?? '').trim();
		const ownerEmail = String(formData.get('ownerEmail') ?? '').trim().toLowerCase();

		const branchNames = formData.getAll('branchName').map((v) => String(v).trim());
		const branchAddresses = formData.getAll('branchAddress').map((v) => String(v).trim());
		const branches = branchNames
			.map((name, i) => ({ name, address: branchAddresses[i] ?? '' }))
			.filter((b) => b.name.length > 0);

		const values = {
			displayName, legalName, country, orgNumber, kvkNumber, address, googleMapsUrl, currency, timeFormat,
			planPriceAmount, planPricePeriod, billingFrequency, commitmentMode, commitmentMonths,
			commitmentStartDate, ownerFullName, ownerEmail, branches
		};

		if (!displayName || !legalName || !ownerFullName || !ownerEmail) {
			return fail(400, { error: 'Restaurant name, legal name, owner name and owner email are required.', values });
		}
		if (country !== 'SE' && country !== 'NL') {
			return fail(400, { error: 'Choose a country.', values });
		}
		if (country === 'SE' && !orgNumber) {
			return fail(400, { error: 'Org number is required for Sweden.', values });
		}
		if (country === 'NL' && !kvkNumber) {
			return fail(400, { error: 'KVK number is required for the Netherlands.', values });
		}
		if (currency !== 'SEK' && currency !== 'EUR') {
			return fail(400, { error: 'Choose a currency.', values });
		}
		if (!planPriceAmount || planPriceAmount <= 0) {
			return fail(400, { error: 'Enter a plan price greater than zero.', values });
		}
		if (planPricePeriod !== 'monthly' && planPricePeriod !== 'annual') {
			return fail(400, { error: 'Choose what the price is denominated as.', values });
		}
		if (billingFrequency !== 'monthly' && billingFrequency !== 'annual') {
			return fail(400, { error: 'Choose how often to invoice.', values });
		}
		if (commitmentMode === 'months' && (!commitmentMonths || commitmentMonths <= 0)) {
			return fail(400, { error: 'Enter a commitment length in months.', values });
		}

		const superAdmin = await loadOwnProfile(supabase, user);
		if (!superAdmin) return fail(401, { error: 'Not signed in.', values });

		const admin = getSupabaseAdmin();
		const tempPassword = generateTempPassword();

		const { data: created, error: createError } = await admin.auth.admin.createUser({
			email: ownerEmail,
			password: tempPassword,
			email_confirm: true,
			user_metadata: { full_name: ownerFullName }
		});
		if (createError || !created?.user) {
			return fail(400, { error: createError?.message ?? 'Could not create the owner account.', values });
		}

		const { data: restaurant, error: restaurantError } = await admin
			.from('restaurants')
			.insert({
				owner_id: created.user.id,
				name: displayName,
				legal_name: legalName,
				country,
				org_number: country === 'SE' ? orgNumber : null,
				kvk_number: country === 'NL' ? kvkNumber : null,
				address: address || null,
				google_maps_url: googleMapsUrl || null,
				currency,
				time_format: timeFormat,
				plan_price_amount: planPriceAmount,
				plan_price_period: planPricePeriod,
				billing_frequency: billingFrequency,
				commitment_months: commitmentMonths,
				commitment_start_date: commitmentStartDate
			})
			.select()
			.single();
		if (restaurantError || !restaurant) {
			return fail(400, { error: restaurantError?.message ?? 'Could not create the restaurant.', values });
		}

		await admin
			.from('profiles')
			.update({ restaurant_id: restaurant.id, role: 'owner', full_name: ownerFullName })
			.eq('id', created.user.id);

		await admin.from('restaurant_feature_flags').insert(
			FEATURE_KEYS.map((f) => ({ restaurant_id: restaurant.id, feature_key: f.key, enabled: true }))
		);

		await admin.from('restaurant_plan_history').insert({
			restaurant_id: restaurant.id,
			plan_price_amount: planPriceAmount,
			plan_price_period: planPricePeriod,
			billing_frequency: billingFrequency,
			commitment_months: commitmentMonths,
			commitment_start_date: commitmentStartDate,
			currency,
			changed_by: superAdmin.id,
			note: 'Initial plan at onboarding'
		});

		let branchWarning: string | null = null;
		if (branches.length > 0) {
			const { error: branchError } = await admin.from('branches').insert(
				branches.map((b) => ({ restaurant_id: restaurant.id, name: b.name, address: b.address || null }))
			);
			if (branchError) branchWarning = `Restaurant created, but the branches could not be added automatically (${branchError.message}). Add them from Restaurant & Branches instead.`;
		}

		return {
			success: true as const,
			restaurantId: restaurant.id as string,
			restaurantName: displayName,
			ownerEmail,
			tempPassword,
			branchWarning
		};
	}
};
