import type { CompanySettings, Contract, Restaurant } from '$lib/types';
import { formatCurrency } from '$lib/currency';

/** The contract always states a per-year figure, regardless of how it's actually invoiced. */
export function computeAnnualFee(restaurant: Pick<Restaurant, 'plan_price_amount' | 'plan_price_period'>): number {
	if (!restaurant.plan_price_amount) return 0;
	return restaurant.plan_price_period === 'monthly' ? Math.round(restaurant.plan_price_amount * 12 * 100) / 100 : restaurant.plan_price_amount;
}

export function snapshotLicensee(restaurant: Restaurant) {
	return {
		legal_name: restaurant.legal_name ?? restaurant.name,
		country: restaurant.country,
		kvk_number: restaurant.kvk_number,
		org_number: restaurant.org_number,
		branch_number: restaurant.branch_number,
		address: restaurant.address
	};
}

export function snapshotLicensor(company: CompanySettings) {
	return {
		legal_name: company.legal_name,
		country: company.country,
		kvk_number: company.kvk_number,
		branch_number: company.branch_number,
		address_line1: company.address_line1,
		address_line2: company.address_line2,
		postal_code: company.postal_code,
		city: company.city
	};
}

interface PartyBlock {
	name: string;
	idLines: string[];
	addressLines: string[];
}

export interface ContractContent {
	version: number;
	status: string;
	effectiveDate: string;
	termEndDate: string;
	generatedDate: string;
	licensor: PartyBlock;
	licensee: PartyBlock;
	annualFeeLabel: string;
	feeDescription: string;
	employeeLimit: number | null;
	note: string | null;
}

function longDate(value: string): string {
	return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Builds the fully-resolved content for a contract from its stored snapshots - never from live restaurant/company data, so a historical version never changes after the fact. */
export function buildContractContent(contract: Contract): ContractContent {
	const licensor = contract.licensor_snapshot as Record<string, string | null>;
	const licensee = contract.licensee_snapshot as Record<string, string | null>;

	const licensorAddress = [licensor.address_line1, licensor.address_line2, [licensor.postal_code, licensor.city].filter(Boolean).join(' '), licensor.country]
		.filter(Boolean) as string[];
	const licensorIdLines = [licensor.kvk_number ? `KVK Number: ${licensor.kvk_number}` : null, licensor.branch_number ? `Branch Number: ${licensor.branch_number}` : null].filter(
		Boolean
	) as string[];

	const licenseeIdLines = [
		licensee.country === 'SE' && licensee.org_number ? `Org Number: ${licensee.org_number}` : null,
		licensee.country !== 'SE' && licensee.kvk_number ? `KVK Number: ${licensee.kvk_number}` : null,
		licensee.branch_number ? `Branch Number: ${licensee.branch_number}` : null
	].filter(Boolean) as string[];
	const licenseeAddress = [licensee.address, licensee.country].filter(Boolean) as string[];

	return {
		version: contract.version,
		status: contract.status,
		effectiveDate: longDate(contract.effective_date),
		termEndDate: longDate(contract.term_end_date),
		generatedDate: longDate(contract.created_at.slice(0, 10)),
		licensor: {
			name: licensor.legal_name ?? 'SessionPilot B.V.',
			idLines: licensorIdLines,
			addressLines: licensorAddress
		},
		licensee: {
			name: licensee.legal_name ?? 'Customer',
			idLines: licenseeIdLines,
			addressLines: licenseeAddress
		},
		annualFeeLabel: formatCurrency(contract.annual_fee, contract.currency),
		feeDescription: `SessionPilot OPS Annual License${contract.employee_limit ? ` (up to ${contract.employee_limit} employees)` : ''}`,
		employeeLimit: contract.employee_limit,
		note: contract.note
	};
}
