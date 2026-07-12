import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { CONTRACT_TYPES, getContractType, allFields } from '$lib/contractTypes';

function canonicalizeContractData(raw: Record<string, unknown> | null | undefined, fields: ReturnType<typeof allFields>) {
	const out: Record<string, unknown> = {};
	for (const f of fields) {
		out[f.key] = raw?.[f.key] ?? null;
	}
	return out;
}

const DOC_TYPES = [
	'contract',
	'offer_letter',
	'food_safety_certificate',
	'work_permit',
	'passport',
	'id_document',
	'other'
];

export const load: PageServerLoad = async ({ params, locals: { supabase }, parent }) => {
	const { profile: viewer, featureFlags } = await parent();

	const { data: employee } = await supabase.from('profiles').select('*, branches(name)').eq('id', params.id).single();
	if (!employee) {
		error(404, 'Employee not found.');
	}

	const { data: documents } = await supabase
		.from('employee_documents')
		.select('*')
		.eq('profile_id', params.id)
		.order('uploaded_at', { ascending: false });

	const documentsWithUrls = await Promise.all(
		(documents ?? []).map(async (doc) => {
			const { data: signed } = await supabase.storage.from('employee-documents').createSignedUrl(doc.file_path, 3600);
			return { ...doc, url: signed?.signedUrl ?? null };
		})
	);

	const canManage = viewer && ['owner', 'ops_manager', 'manager'].includes(viewer.role);

	const [jobRolesRes, allJobRolesRes] = await Promise.all([
		supabase.from('employee_job_roles').select('job_role_id, job_roles(id, name)').eq('profile_id', params.id),
		supabase.from('job_roles').select('id, name').eq('restaurant_id', employee.restaurant_id ?? '').order('name')
	]);

	const employeeJobRoles = (jobRolesRes.data ?? []).map((link) => {
		const jobRole = Array.isArray(link.job_roles) ? link.job_roles[0] : link.job_roles;
		return { job_role_id: link.job_role_id, name: jobRole?.name ?? 'Unknown role' };
	});

	let contractProfile = null;
	let contracts: Array<Record<string, unknown>> = [];
	let driftDetected = false;
	let businessInfo: { name: string | null; phone: string | null; address: string | null; org_number: string | null } | null = null;
	let businessInfoComplete = false;
	if (featureFlags?.contract_maker) {
		const [contractProfileRes, contractsRes, restaurantRes] = await Promise.all([
			supabase.from('employee_contract_profiles').select('*').eq('profile_id', params.id).maybeSingle(),
			supabase.from('employee_contracts').select('*').eq('profile_id', params.id).order('version', { ascending: false }),
			supabase.from('restaurants').select('name, phone, address, org_number, kvk_number, country').eq('id', employee.restaurant_id ?? '').maybeSingle()
		]);
		contractProfile = contractProfileRes.data ?? null;
		contracts = contractsRes.data ?? [];

		const restaurant = restaurantRes.data;
		const orgNumber = restaurant?.country === 'NL' ? restaurant?.kvk_number : restaurant?.org_number;
		businessInfo = {
			name: restaurant?.name ?? null,
			phone: restaurant?.phone ?? null,
			address: restaurant?.address ?? null,
			org_number: orgNumber ?? null
		};
		businessInfoComplete = !!(businessInfo.name && businessInfo.phone && businessInfo.address && businessInfo.org_number);

		const activeContract = contracts.find((c) => c.status === 'active');
		if (contractProfile && activeContract) {
			const contractType = getContractType(contractProfile.agreement_type as string);
			if (contractType) {
				const fields = allFields(contractType);
				const live = canonicalizeContractData(contractProfile.data as Record<string, unknown>, fields);
				const snapshotData = activeContract.data_snapshot as Record<string, unknown>;
				const snapshot = canonicalizeContractData(snapshotData, fields);
				const liveBusinessSnapshot = { ...businessInfo, arbetsplats: employee.branches?.name ?? null };
				const snapshotBusiness = (snapshotData?._business as typeof liveBusinessSnapshot) ?? null;
				driftDetected =
					JSON.stringify(live) !== JSON.stringify(snapshot) || JSON.stringify(liveBusinessSnapshot) !== JSON.stringify(snapshotBusiness);
			}
		}
	}

	return {
		employee,
		documents: documentsWithUrls,
		canManage,
		docTypes: DOC_TYPES,
		contractMakerEnabled: !!featureFlags?.contract_maker,
		contractProfile,
		contracts,
		driftDetected,
		businessInfo,
		businessInfoComplete,
		isOwner: viewer?.role === 'owner',
		contractTypeOptions: CONTRACT_TYPES.map((t) => ({ value: t.key, label: t.label })),
		employeeJobRoles,
		allJobRoles: allJobRolesRes.data ?? []
	};
};

export const actions: Actions = {
	updatePay: async ({ request, params, locals: { supabase, user } }) => {
		const viewer = await loadOwnProfile(supabase, user);
		if (!viewer || !['owner', 'ops_manager', 'manager'].includes(viewer.role)) {
			return fail(403, { error: 'Only managers can change pay and kiosk codes.' });
		}

		const formData = await request.formData();
		const rateRaw = String(formData.get('hourlyRate') ?? '').trim();
		const pinRaw = String(formData.get('pinCode') ?? '').trim();

		const hourlyRate = rateRaw === '' ? null : Number(rateRaw);
		if (hourlyRate !== null && (!Number.isFinite(hourlyRate) || hourlyRate < 0)) {
			return fail(400, { error: 'Hourly rate must be a positive number.' });
		}
		if (pinRaw !== '' && !/^\d{4,8}$/.test(pinRaw)) {
			return fail(400, { error: 'Kiosk code must be 4-8 digits.' });
		}

		const { error: updateError } = await supabase
			.from('profiles')
			.update({ hourly_rate: hourlyRate, pin_code: pinRaw === '' ? null : pinRaw })
			.eq('id', params.id);

		if (updateError) {
			if (updateError.code === '23505') {
				return fail(400, { error: 'That kiosk code is already taken by another employee. Pick a different one.' });
			}
			return fail(400, { error: updateError.message });
		}
		return { success: true };
	},

	uploadDocument: async ({ request, params, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const docType = String(formData.get('docType') ?? 'other');
		const file = formData.get('file') as File | null;

		if (!file || file.size === 0) {
			return fail(400, { error: 'Choose a file to upload.' });
		}
		if (!profile?.restaurant_id) {
			return fail(400, { error: 'No restaurant found.' });
		}

		const path = `${profile.restaurant_id}/${params.id}/${Date.now()}-${file.name}`;
		const { error: uploadError } = await supabase.storage.from('employee-documents').upload(path, file);
		if (uploadError) {
			return fail(400, { error: uploadError.message });
		}

		const { error: insertError } = await supabase
			.from('employee_documents')
			.insert({ profile_id: params.id, doc_type: docType, file_path: path });
		if (insertError) {
			return fail(400, { error: insertError.message });
		}

		return { success: true };
	},

	deleteDocument: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const filePath = String(formData.get('filePath') ?? '');

		await supabase.storage.from('employee-documents').remove([filePath]);
		const { error: deleteError } = await supabase.from('employee_documents').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	assignJobRole: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const jobRoleId = String(formData.get('jobRoleId') ?? '');
		if (!jobRoleId) return fail(400, { error: 'Choose a job role.' });

		const { error: insertError } = await supabase.from('employee_job_roles').insert({ profile_id: params.id, job_role_id: jobRoleId });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	removeJobRole: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const jobRoleId = String(formData.get('jobRoleId') ?? '');

		const { error: deleteError } = await supabase
			.from('employee_job_roles')
			.delete()
			.eq('profile_id', params.id)
			.eq('job_role_id', jobRoleId);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	saveContractDetails: async ({ request, params, locals: { supabase, user } }) => {
		const viewer = await loadOwnProfile(supabase, user);
		if (!viewer || !['owner', 'ops_manager', 'manager'].includes(viewer.role)) {
			return fail(403, { error: 'Only managers can edit contract details.' });
		}

		const { data: employee } = await supabase.from('profiles').select('restaurant_id').eq('id', params.id).single();
		if (!employee?.restaurant_id) {
			return fail(400, { error: 'No restaurant found for this employee.' });
		}

		const formData = await request.formData();
		const agreementType = String(formData.get('agreementType') ?? '');
		const contractType = getContractType(agreementType);
		if (!contractType) {
			return fail(400, { error: 'Choose a valid agreement type.' });
		}

		const data: Record<string, unknown> = {};
		for (const field of allFields(contractType)) {
			const raw = formData.get(field.key);
			data[field.key] = raw === null || raw === '' ? null : String(raw);
		}

		const { error: upsertError } = await supabase.from('employee_contract_profiles').upsert(
			{
				profile_id: params.id,
				restaurant_id: employee.restaurant_id,
				agreement_type: agreementType,
				data,
				updated_at: new Date().toISOString(),
				updated_by: viewer.id
			},
			{ onConflict: 'profile_id' }
		);
		if (upsertError) return fail(400, { error: upsertError.message });
		return { success: true, contractSaved: true };
	},

	generateEmployeeContract: async ({ params, locals: { supabase, user } }) => {
		const viewer = await loadOwnProfile(supabase, user);
		if (!viewer || !['owner', 'ops_manager', 'manager'].includes(viewer.role)) {
			return fail(403, { error: 'Only managers can generate contracts.' });
		}

		const { data: employee } = await supabase.from('profiles').select('restaurant_id, branches(name)').eq('id', params.id).single();
		if (!employee?.restaurant_id) {
			return fail(400, { error: 'No restaurant found for this employee.' });
		}

		const { data: contractProfile } = await supabase
			.from('employee_contract_profiles')
			.select('*')
			.eq('profile_id', params.id)
			.maybeSingle();
		if (!contractProfile) {
			return fail(400, { error: 'Save contract details before generating a document.' });
		}

		const { data: restaurant } = await supabase
			.from('restaurants')
			.select('name, phone, address, org_number, kvk_number, country')
			.eq('id', employee.restaurant_id)
			.single();
		const orgNumber = restaurant?.country === 'NL' ? restaurant?.kvk_number : restaurant?.org_number;
		if (!restaurant?.name || !restaurant?.phone || !restaurant?.address || !orgNumber) {
			return fail(400, { error: 'Fill in business info (name, phone, address, org number) before generating a contract.' });
		}

		const branch = Array.isArray(employee.branches) ? employee.branches[0] : employee.branches;
		const business = {
			namn: restaurant.name,
			telefon: restaurant.phone,
			adress: restaurant.address,
			orgnr: orgNumber,
			arbetsplats: branch?.name ?? restaurant.name
		};

		const { data: existing } = await supabase
			.from('employee_contracts')
			.select('version')
			.eq('profile_id', params.id)
			.order('version', { ascending: false })
			.limit(1)
			.maybeSingle();
		const nextVersion = (existing?.version ?? 0) + 1;

		await supabase.from('employee_contracts').update({ status: 'superseded' }).eq('profile_id', params.id).eq('status', 'active');

		const { error: insertError } = await supabase.from('employee_contracts').insert({
			profile_id: params.id,
			restaurant_id: employee.restaurant_id,
			agreement_type: contractProfile.agreement_type,
			version: nextVersion,
			status: 'active',
			data_snapshot: { ...(contractProfile.data as Record<string, unknown>), _business: business },
			generated_by: viewer.id
		});
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true, contractGenerated: true };
	},

	saveBusinessInfo: async ({ request, params, locals: { supabase, user } }) => {
		const viewer = await loadOwnProfile(supabase, user);
		if (!viewer || viewer.role !== 'owner') {
			return fail(403, { error: 'Only the restaurant owner can edit business info.' });
		}

		const { data: employee } = await supabase.from('profiles').select('restaurant_id').eq('id', params.id).single();
		if (!employee?.restaurant_id) {
			return fail(400, { error: 'No restaurant found for this employee.' });
		}

		const { data: restaurant } = await supabase.from('restaurants').select('country').eq('id', employee.restaurant_id).single();

		const formData = await request.formData();
		const name = String(formData.get('businessName') ?? '').trim();
		const phone = String(formData.get('businessPhone') ?? '').trim();
		const address = String(formData.get('businessAddress') ?? '').trim();
		const orgNumber = String(formData.get('businessOrgNumber') ?? '').trim();

		const update: Record<string, string> = { name, phone, address };
		if (restaurant?.country === 'NL') {
			update.kvk_number = orgNumber;
		} else {
			update.org_number = orgNumber;
		}

		const { error: updateError } = await supabase.from('restaurants').update(update).eq('id', employee.restaurant_id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true, businessInfoSaved: true };
	}
};
