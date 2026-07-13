import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { loadOwnProfile } from '$lib/server/profile';
import { generateTempPassword } from '$lib/server/password';
import { generateEmployeeCode, generateInternalLoginEmail } from '$lib/server/employeeCode';
import { getEffectiveLimits, countActiveEmployees, limitReachedMessage } from '$lib/server/planLimits';
import { loadEmployeeCardSettings } from '$lib/server/employeeCard';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (profile && !MANAGE_ROLES.includes(profile.role)) {
		redirect(303, '/dashboard');
	}

	const [employeesRes, branchesRes, cardSettings] = await Promise.all([
		supabase.from('profiles').select('*, branches(name)').order('created_at', { ascending: false }),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		loadEmployeeCardSettings(supabase, profile?.restaurant_id)
	]);

	return { employees: employeesRes.data ?? [], branches: branchesRes.data ?? [], cardSettings };
};

export const actions: Actions = {
	// No email collected at all: the manager sets the employee's name and
	// password directly, and the system assigns a login-friendly employee
	// code automatically. Since Supabase Auth still requires some email value
	// internally, an opaque one is generated that's never shown or used for
	// anything - the employee logs in with their employee code instead (see
	// the login action, which resolves a code back to the right account).
	inviteEmployee: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const fullName = String(formData.get('fullName') ?? '').trim();
		const password = String(formData.get('password') ?? '');
		const role = String(formData.get('role') ?? 'employee');
		const branchId = String(formData.get('branchId') ?? '');

		if (!fullName || !password) {
			return fail(400, { error: 'Name and password are required.' });
		}
		if (password.length < 6) {
			return fail(400, { error: 'Password must be at least 6 characters.' });
		}
		if (!profile?.restaurant_id) {
			return fail(400, { error: 'No restaurant found.' });
		}

		const limits = await getEffectiveLimits(supabase, profile.restaurant_id);
		if (limits.employeeLimit !== null) {
			const currentCount = await countActiveEmployees(supabase, profile.restaurant_id);
			if (currentCount >= limits.employeeLimit) {
				return fail(403, { error: limitReachedMessage(limits.tierName, limits.employeeLimit, 'employees'), limitReached: true });
			}
		}

		const employeeCode = await generateEmployeeCode(supabase, profile.restaurant_id);
		const { data: restaurant } = await supabase.from('restaurants').select('name').eq('id', profile.restaurant_id).single();
		const { data: created, error: createError } = await getSupabaseAdmin().auth.admin.createUser({
			email: generateInternalLoginEmail(fullName, restaurant?.name ?? 'restaurant'),
			password,
			email_confirm: true,
			user_metadata: {
				full_name: fullName,
				restaurant_id: profile.restaurant_id,
				branch_id: branchId || null,
				role
			}
		});

		if (createError || !created?.user) {
			return fail(400, { error: createError?.message ?? 'Could not create the account.' });
		}

		const { error: codeError } = await supabase.from('profiles').update({ employee_code: employeeCode }).eq('id', created.user.id);
		if (codeError) return fail(400, { error: codeError.message });

		return { success: true, invitedName: fullName, employeeCode };
	},

	updateEmployee: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const role = String(formData.get('role') ?? '');
		const branchId = String(formData.get('branchId') ?? '');
		const employmentStatus = String(formData.get('employmentStatus') ?? '');

		const { error: updateError } = await supabase
			.from('profiles')
			.update({ role, branch_id: branchId || null, employment_status: employmentStatus })
			.eq('id', id);

		if (updateError) return fail(400, { error: updateError.message });

		// Reactivating someone who was previously deleted/terminated should
		// actually restore their ability to log in, not just flip the label.
		if (employmentStatus === 'active') {
			await getSupabaseAdmin().auth.admin.updateUserById(id, { ban_duration: 'none' }).catch(() => {});
		}

		return { success: true };
	},

	// Deletion is deliberately a soft-delete: shifts, attendance, payroll, and
	// chat history all reference this profile (some with no cascade), so a
	// real row delete would either fail outright or silently wipe records a
	// restaurant needs for payroll/history. Revoking login + marking
	// terminated gets the practical result ("they're gone, can't log in
	// anymore") without losing anything or risking a broken delete.
	deleteEmployee: async ({ request, locals: { supabase, user } }) => {
		const viewer = await loadOwnProfile(supabase, user);
		if (!viewer || !MANAGE_ROLES.includes(viewer.role)) {
			return fail(403, { error: 'Not authorized to remove employees.' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing employee.' });
		if (id === viewer.id) return fail(400, { error: "You can't remove your own account." });

		const { error: banError } = await getSupabaseAdmin().auth.admin.updateUserById(id, { ban_duration: '876000h' });
		if (banError) return fail(400, { error: banError.message });

		const { error: updateError } = await supabase.from('profiles').update({ employment_status: 'terminated' }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });

		return { success: true, deletedId: id };
	},

	resetPassword: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile || !MANAGE_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Not authorized to reset passwords.' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');

		const tempPassword = generateTempPassword();
		const { error: updateError } = await getSupabaseAdmin().auth.admin.updateUserById(id, { password: tempPassword });
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true, resetPasswordFor: id, tempPassword };
	},

	generateEmployeeCode: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		if (!profile?.restaurant_id) return fail(400, { error: 'No restaurant found.' });

		const code = await generateEmployeeCode(supabase, profile.restaurant_id);

		const { error: updateError } = await supabase.from('profiles').update({ employee_code: code }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	// Employees normally have no real email (see inviteEmployee) and log in
	// with their employee code instead. This lets a manager set a real email
	// as an alternative login identifier - the login page already accepts
	// either, so no other change is needed once this is set.
	updateLoginEmail: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile || !MANAGE_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Not authorized to change login email.' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const email = String(formData.get('loginEmail') ?? '').trim();

		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return fail(400, { error: 'Enter a valid email address.' });
		}

		const { error: updateError } = await getSupabaseAdmin().auth.admin.updateUserById(id, { email, email_confirm: true });
		if (updateError) {
			if (updateError.message?.toLowerCase().includes('already been registered') || updateError.code === 'email_exists') {
				return fail(400, { error: 'That email is already used by another account.' });
			}
			return fail(400, { error: updateError.message });
		}
		return { success: true, loginEmailSetFor: id, loginEmail: email };
	},

	updateCardSettings: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile?.restaurant_id || !MANAGE_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Only managers can customize the employee card.' });
		}

		const formData = await request.formData();
		const color = String(formData.get('color') ?? '#f48d16');
		if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
			return fail(400, { error: 'Choose a valid color.' });
		}

		const { error: upsertError } = await supabase.from('employee_card_settings').upsert(
			{
				restaurant_id: profile.restaurant_id,
				color,
				show_role: formData.get('showRole') === 'on',
				show_branch: formData.get('showBranch') === 'on',
				show_phone: formData.get('showPhone') === 'on',
				show_email: formData.get('showEmail') === 'on',
				show_employee_code: formData.get('showEmployeeCode') === 'on',
				updated_at: new Date().toISOString(),
				updated_by: profile.id
			},
			{ onConflict: 'restaurant_id' }
		);
		if (upsertError) return fail(400, { error: upsertError.message });
		return { success: true, cardSettingsSaved: true };
	}
};
