import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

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
	const { profile: viewer } = await parent();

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

	return {
		employee,
		documents: documentsWithUrls,
		canManage,
		docTypes: DOC_TYPES,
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
	}
};
