import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadMyShifts, clockIn as clockInShared, clockOut as clockOutShared, requestShift as requestShiftShared, withdrawRequest as withdrawRequestShared } from '$lib/server/myShifts';

export const load: PageServerLoad = async ({ url, locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	return loadMyShifts(supabase, user, profile, {
		selectedDate: url.searchParams.get('date'),
		monthAnchor: url.searchParams.get('month')
	});
};

export const actions: Actions = {
	clockIn: async ({ locals: { supabase, user } }) => {
		const result = await clockInShared(supabase, user);
		if ('error' in result) return fail(result.status, { error: result.error, section: 'clock' as const });
		return { success: true, section: 'clock' as const };
	},

	clockOut: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const result = await clockOutShared(supabase, user, id);
		if ('error' in result) return fail(result.status, { error: result.error, section: 'clock' as const });
		return { success: true, section: 'clock' as const };
	},

	requestShift: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const requirementId = String(formData.get('requirementId') ?? '');
		const result = await requestShiftShared(supabase, user, requirementId);
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	withdrawRequest: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const result = await withdrawRequestShared(supabase, user, id);
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	}
};
