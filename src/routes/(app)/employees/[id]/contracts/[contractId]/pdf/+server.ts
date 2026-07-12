import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { loadOwnProfile } from '$lib/server/profile';
import { renderEmployeeContractPdf, type EmployeeContractBusinessInfo } from '$lib/server/employeeContractPdf';

export const GET: RequestHandler = async ({ params, locals: { supabase, user } }) => {
	const viewer = await loadOwnProfile(supabase, user);
	if (!viewer) error(401, 'Not signed in.');

	const admin = getSupabaseAdmin();
	const { data: contract } = await admin
		.from('employee_contracts')
		.select('*')
		.eq('id', params.contractId)
		.eq('profile_id', params.id)
		.single();
	if (!contract) error(404, 'Contract not found.');

	const isManager = viewer.restaurant_id === contract.restaurant_id && ['owner', 'ops_manager', 'manager'].includes(viewer.role);
	const isOwnContract = viewer.id === contract.profile_id;
	if (!isManager && !isOwnContract) {
		error(403, 'Not authorized to view this contract.');
	}

	const snapshot = { ...(contract.data_snapshot as Record<string, unknown>) };
	const business = (snapshot._business as EmployeeContractBusinessInfo) ?? {
		namn: '',
		telefon: '',
		adress: '',
		orgnr: '',
		arbetsplats: ''
	};
	delete snapshot._business;

	const pdf = await renderEmployeeContractPdf(contract.agreement_type, snapshot, business);

	return new Response(new Uint8Array(pdf), {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': `attachment; filename="contract-v${contract.version}.pdf"`
		}
	});
};
