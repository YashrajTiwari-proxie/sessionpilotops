import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { generateTempPassword } from '$lib/server/password';
import { computeAnnualFee, snapshotLicensee, snapshotLicensor } from '$lib/server/contractData';
import { FEATURE_KEYS } from '$lib/features';
import { getFeatureFlags, getTierBaseline } from '$lib/server/features';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
	const [restaurantRes, historyRes, invoicesRes, contractsRes, tiersRes] = await Promise.all([
		supabase.from('restaurants').select('*').eq('id', params.id).single(),
		supabase
			.from('restaurant_plan_history')
			.select('*, profiles(full_name)')
			.eq('restaurant_id', params.id)
			.order('changed_at', { ascending: false }),
		supabase.from('invoices').select('*').eq('restaurant_id', params.id).order('period_start', { ascending: false }),
		supabase.from('contracts').select('*').eq('restaurant_id', params.id).order('version', { ascending: false }),
		supabase.from('plan_tiers').select('*').order('sort_order')
	]);

	if (!restaurantRes.data) {
		error(404, 'Restaurant not found.');
	}

	// Resolved (tier + per-restaurant override), not just raw override rows -
	// otherwise these checkboxes silently ignore whatever tier is assigned.
	const resolvedFlags = await getFeatureFlags(supabase, params.id);
	const features = FEATURE_KEYS.map((f) => ({ ...f, enabled: resolvedFlags[f.key] ?? true }));

	const invoices = invoicesRes.data ?? [];
	const totalReceived = invoices.filter((i) => i.status === 'paid').reduce((sum, i) => sum + Number(i.amount), 0);

	const now = new Date();
	const currentMonthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
	const today = now.toISOString().slice(0, 10);

	const { data: ownerUser } = await getSupabaseAdmin().auth.admin.getUserById(restaurantRes.data.owner_id);

	return {
		restaurant: restaurantRes.data,
		ownerEmail: ownerUser?.user?.email ?? null,
		features,
		planHistory: historyRes.data ?? [],
		invoices,
		totalReceived,
		currentMonthStart,
		contracts: contractsRes.data ?? [],
		today,
		tiers: tiersRes.data ?? []
	};
};

export const actions: Actions = {
	updateLegal: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const legalName = String(formData.get('legalName') ?? '').trim();
		const country = String(formData.get('country') ?? '');
		const orgNumber = String(formData.get('orgNumber') ?? '').trim();
		const kvkNumber = String(formData.get('kvkNumber') ?? '').trim();
		const branchNumber = String(formData.get('branchNumber') ?? '').trim();
		const address = String(formData.get('address') ?? '').trim();
		const googleMapsUrl = String(formData.get('googleMapsUrl') ?? '').trim();
		const currency = String(formData.get('currency') ?? '');
		const timeFormat = String(formData.get('timeFormat') ?? '24h');

		if (!name || !legalName) return fail(400, { error: 'Name and legal name are required.', section: 'legal' as const });

		const { error: updateError } = await supabase
			.from('restaurants')
			.update({
				name,
				legal_name: legalName,
				country: country || null,
				org_number: country === 'SE' ? orgNumber : null,
				kvk_number: country === 'NL' ? kvkNumber : null,
				branch_number: branchNumber || null,
				address: address || null,
				google_maps_url: googleMapsUrl || null,
				currency,
				time_format: timeFormat
			})
			.eq('id', params.id);
		if (updateError) return fail(400, { error: updateError.message, section: 'legal' as const });
		return { success: true, section: 'legal' as const };
	},

	updatePlan: async ({ request, params, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile) return fail(401, { error: 'Not signed in.', section: 'plan' as const });

		const formData = await request.formData();
		const planPriceAmount = Number(formData.get('planPriceAmount') ?? 0);
		const planPricePeriod = String(formData.get('planPricePeriod') ?? '');
		const billingFrequency = String(formData.get('billingFrequency') ?? '');
		const commitmentMode = String(formData.get('commitmentMode') ?? 'none');
		const commitmentMonths = commitmentMode === 'months' ? Number(formData.get('commitmentMonths') ?? 0) : null;
		const commitmentStartDate = String(formData.get('commitmentStartDate') ?? '') || null;
		const note = String(formData.get('note') ?? '').trim() || null;
		const employeeLimitRaw = String(formData.get('employeeLimit') ?? '').trim();
		const employeeLimit = employeeLimitRaw ? Number(employeeLimitRaw) : null;
		const branchLimitRaw = String(formData.get('branchLimit') ?? '').trim();
		const branchLimit = branchLimitRaw ? Number(branchLimitRaw) : null;

		if (!planPriceAmount || planPriceAmount <= 0) return fail(400, { error: 'Enter a plan price greater than zero.', section: 'plan' as const });

		const { error: rpcError } = await supabase.rpc('update_restaurant_plan', {
			p_restaurant_id: params.id,
			p_price_amount: planPriceAmount,
			p_price_period: planPricePeriod,
			p_billing_frequency: billingFrequency,
			p_commitment_months: commitmentMonths,
			p_commitment_start: commitmentStartDate,
			p_changed_by: profile.id,
			p_note: note
		});
		if (rpcError) return fail(400, { error: rpcError.message, section: 'plan' as const });

		const { error: limitError } = await supabase
			.from('restaurants')
			.update({ employee_limit: employeeLimit, branch_limit: branchLimit })
			.eq('id', params.id);
		if (limitError) return fail(400, { error: limitError.message, section: 'plan' as const });

		return { success: true, section: 'plan' as const };
	},

	updatePlanTier: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const planTierId = String(formData.get('planTierId') ?? '') || null;

		const { error: updateError } = await supabase.from('restaurants').update({ plan_tier_id: planTierId }).eq('id', params.id);
		if (updateError) return fail(400, { error: updateError.message, section: 'features' as const });

		// Every restaurant currently has an explicit restaurant_feature_flags row
		// for every key (all "true", from before tiers existed), which would
		// otherwise silently override the tier's defaults for every single key.
		// Assigning a tier resets to that tier's baseline; "Save features" below
		// creates fresh, deliberate per-restaurant overrides going forward.
		const { error: clearError } = await supabase.from('restaurant_feature_flags').delete().eq('restaurant_id', params.id);
		if (clearError) return fail(400, { error: clearError.message, section: 'features' as const });

		return { success: true, section: 'features' as const };
	},

	updateFeatures: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();

		// Diff against the assigned tier's own baseline rather than always
		// writing a hard override for every key - otherwise saving this form
		// (even without changing anything) freezes in whatever the checkboxes
		// happened to show and permanently defeats the tier, which is exactly
		// what caused features to appear "not assigned" after picking a tier.
		const { data: restaurant } = await supabase.from('restaurants').select('plan_tier_id').eq('id', params.id).maybeSingle();
		const baseline = await getTierBaseline(supabase, restaurant?.plan_tier_id);

		const toUpsert: { restaurant_id: string; feature_key: string; enabled: boolean }[] = [];
		const toDeleteKeys: string[] = [];
		for (const f of FEATURE_KEYS) {
			const submitted = formData.get(f.key) === 'on';
			if (submitted === baseline[f.key]) {
				toDeleteKeys.push(f.key);
			} else {
				toUpsert.push({ restaurant_id: params.id, feature_key: f.key, enabled: submitted });
			}
		}

		if (toUpsert.length > 0) {
			const { error: upsertError } = await supabase.from('restaurant_feature_flags').upsert(toUpsert, { onConflict: 'restaurant_id,feature_key' });
			if (upsertError) return fail(400, { error: upsertError.message, section: 'features' as const });
		}
		if (toDeleteKeys.length > 0) {
			const { error: deleteError } = await supabase
				.from('restaurant_feature_flags')
				.delete()
				.eq('restaurant_id', params.id)
				.in('feature_key', toDeleteKeys);
			if (deleteError) return fail(400, { error: deleteError.message, section: 'features' as const });
		}

		return { success: true, section: 'features' as const };
	},

	toggleLock: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const lock = formData.get('lock') === 'true';
		const reason = String(formData.get('reason') ?? '').trim() || null;

		const { error: updateError } = await supabase
			.from('restaurants')
			.update({
				is_locked: lock,
				locked_at: lock ? new Date().toISOString() : null,
				locked_reason: lock ? reason : null
			})
			.eq('id', params.id);
		if (updateError) return fail(400, { error: updateError.message, section: 'lock' as const });
		return { success: true, section: 'lock' as const };
	},

	archiveRestaurant: async ({ params, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile) return fail(401, { error: 'Not signed in.', section: 'archive' as const });

		const { error: updateError } = await supabase
			.from('restaurants')
			.update({
				archived_at: new Date().toISOString(),
				archived_by: profile.id,
				is_locked: true,
				locked_at: new Date().toISOString(),
				locked_reason: 'Restaurant archived'
			})
			.eq('id', params.id);
		if (updateError) return fail(400, { error: updateError.message, section: 'archive' as const });
		return { success: true, section: 'archive' as const };
	},

	restoreRestaurant: async ({ params, locals: { supabase } }) => {
		const { error: updateError } = await supabase
			.from('restaurants')
			.update({ archived_at: null, archived_by: null, is_locked: false, locked_at: null, locked_reason: null })
			.eq('id', params.id);
		if (updateError) return fail(400, { error: updateError.message, section: 'archive' as const });
		return { success: true, section: 'archive' as const };
	},

	generateInvoice: async ({ request, params, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile) return fail(401, { error: 'Not signed in.', section: 'invoices' as const });

		const formData = await request.formData();
		const periodStart = String(formData.get('periodStart') ?? '');
		if (!periodStart) return fail(400, { error: 'Choose a period.', section: 'invoices' as const });

		const { error: rpcError } = await supabase.rpc('generate_invoice_for_period', {
			p_restaurant_id: params.id,
			p_period_start: periodStart,
			p_created_by: profile.id
		});
		if (rpcError) return fail(400, { error: rpcError.message, section: 'invoices' as const });
		return { success: true, section: 'invoices' as const };
	},

	resetOwnerPassword: async ({ params, locals: { supabase } }) => {
		const { data: restaurant } = await supabase.from('restaurants').select('owner_id').eq('id', params.id).single();
		if (!restaurant) return fail(404, { error: 'Restaurant not found.', section: 'password' as const });

		const tempPassword = generateTempPassword();
		const { error: updateError } = await getSupabaseAdmin().auth.admin.updateUserById(restaurant.owner_id, { password: tempPassword });
		if (updateError) return fail(400, { error: updateError.message, section: 'password' as const });
		return { success: true, section: 'password' as const, tempPassword };
	},

	generateContract: async ({ request, params, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile) return fail(401, { error: 'Not signed in.', section: 'contract' as const });

		const formData = await request.formData();
		const effectiveDate = String(formData.get('effectiveDate') ?? '');
		const employeeLimitRaw = String(formData.get('employeeLimit') ?? '').trim();
		const employeeLimit = employeeLimitRaw ? Number(employeeLimitRaw) : null;
		const note = String(formData.get('note') ?? '').trim() || null;

		if (!effectiveDate) return fail(400, { error: 'Choose an effective date.', section: 'contract' as const });

		const [{ data: restaurant }, { data: company }, { data: existing }] = await Promise.all([
			supabase.from('restaurants').select('*').eq('id', params.id).single(),
			supabase.from('company_settings').select('*').limit(1).single(),
			supabase.from('contracts').select('version').eq('restaurant_id', params.id).order('version', { ascending: false }).limit(1).maybeSingle()
		]);

		if (!restaurant) return fail(404, { error: 'Restaurant not found.', section: 'contract' as const });
		if (!company) return fail(400, { error: 'Company settings not found.', section: 'contract' as const });
		if (!restaurant.plan_price_amount || !restaurant.plan_price_period) {
			return fail(400, { error: 'Set a billing plan before generating a contract.', section: 'contract' as const });
		}

		const annualFee = computeAnnualFee(restaurant);
		const termEndDate = new Date(`${effectiveDate}T00:00:00`);
		termEndDate.setDate(termEndDate.getDate() - 1);
		termEndDate.setFullYear(termEndDate.getFullYear() + 1);
		const nextVersion = (existing?.version ?? 0) + 1;

		if (existing) {
			await supabase.from('contracts').update({ status: 'superseded' }).eq('restaurant_id', params.id).eq('status', 'active');
		}

		if (employeeLimit !== null) {
			await supabase.from('restaurants').update({ employee_limit: employeeLimit }).eq('id', params.id);
		}

		const { error: insertError } = await supabase.from('contracts').insert({
			restaurant_id: params.id,
			version: nextVersion,
			status: 'active',
			effective_date: effectiveDate,
			term_end_date: termEndDate.toISOString().slice(0, 10),
			currency: restaurant.currency,
			annual_fee: annualFee,
			employee_limit: employeeLimit ?? restaurant.employee_limit,
			licensee_snapshot: snapshotLicensee({ ...restaurant, employee_limit: employeeLimit ?? restaurant.employee_limit }),
			licensor_snapshot: snapshotLicensor(company),
			note,
			created_by: profile.id
		});
		if (insertError) return fail(400, { error: insertError.message, section: 'contract' as const });

		return { success: true, section: 'contract' as const };
	},

	markPaid: async ({ request, params, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile) return fail(401, { error: 'Not signed in.', section: 'invoices' as const });

		const formData = await request.formData();
		const invoiceId = String(formData.get('invoiceId') ?? '');

		const { error: updateError } = await supabase
			.from('invoices')
			.update({ status: 'paid', paid_at: new Date().toISOString(), paid_by: profile.id })
			.eq('id', invoiceId)
			.eq('restaurant_id', params.id);
		if (updateError) return fail(400, { error: updateError.message, section: 'invoices' as const });
		return { success: true, section: 'invoices' as const };
	}
};
