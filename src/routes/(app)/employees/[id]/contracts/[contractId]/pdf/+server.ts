import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { loadOwnProfile } from '$lib/server/profile';
import { getContractType } from '$lib/contractTypes';
import { renderEmployeeContractPdf } from '$lib/server/employeeContractPdf';

export const GET: RequestHandler = async ({ params, locals: { supabase, user } }) => {
	const viewer = await loadOwnProfile(supabase, user);
	if (!viewer) error(401, 'Not signed in.');

	const admin = getSupabaseAdmin();
	const { data: contract } = await admin
		.from('employee_contracts')
		.select('*, profiles!employee_contracts_profile_id_fkey(full_name), restaurants(name)')
		.eq('id', params.contractId)
		.eq('profile_id', params.id)
		.single();
	if (!contract) error(404, 'Contract not found.');

	const isManager = viewer.restaurant_id === contract.restaurant_id && ['owner', 'ops_manager', 'manager'].includes(viewer.role);
	const isOwnContract = viewer.id === contract.profile_id;
	if (!isManager && !isOwnContract) {
		error(403, 'Not authorized to view this contract.');
	}

	const contractType = getContractType(contract.agreement_type);
	if (!contractType) error(400, 'Unknown agreement type.');

	const employeeName = Array.isArray(contract.profiles) ? contract.profiles[0]?.full_name : contract.profiles?.full_name;
	const companyName = Array.isArray(contract.restaurants) ? contract.restaurants[0]?.name : contract.restaurants?.name;

	const pdf = await renderEmployeeContractPdf(contract.data_snapshot ?? {}, contractType, {
		employeeName: employeeName ?? 'Employee',
		companyName: companyName ?? '',
		version: contract.version,
		generatedAt: new Date(contract.generated_at).toLocaleDateString()
	});

	return new Response(new Uint8Array(pdf), {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': `attachment; filename="contract-v${contract.version}.pdf"`
		}
	});
};
