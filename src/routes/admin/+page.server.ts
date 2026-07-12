import type { PageServerLoad } from './$types';

function currentMonthStart(): string {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const monthStart = currentMonthStart();

	const [restaurantsRes, invoicesRes] = await Promise.all([
		supabase.from('restaurants').select('id, name, is_locked, archived_at, plan_price_amount, billing_frequency').order('created_at'),
		supabase.from('invoices').select('id, restaurant_id, amount, currency, status, period_start')
	]);

	const restaurants = (restaurantsRes.data ?? []).filter((r) => !r.archived_at);
	const archivedCount = (restaurantsRes.data ?? []).length - restaurants.length;
	const invoices = invoicesRes.data ?? [];

	const unpaid = invoices.filter((i) => i.status === 'unpaid');
	const unpaidByCurrency = new Map<string, number>();
	for (const inv of unpaid) {
		unpaidByCurrency.set(inv.currency, (unpaidByCurrency.get(inv.currency) ?? 0) + Number(inv.amount));
	}

	const invoicedThisMonthRestaurantIds = new Set(invoices.filter((i) => i.period_start === monthStart).map((i) => i.restaurant_id));

	const restaurantsWithPlan = restaurants.filter((r) => r.plan_price_amount !== null);
	const notYetInvoicedThisMonth = restaurantsWithPlan.filter((r) => !invoicedThisMonthRestaurantIds.has(r.id) && !r.is_locked);

	return {
		totals: {
			restaurants: restaurants.length,
			active: restaurants.filter((r) => !r.is_locked).length,
			locked: restaurants.filter((r) => r.is_locked).length,
			archived: archivedCount,
			unpaidCount: unpaid.length,
			unpaidByCurrency: Object.fromEntries(unpaidByCurrency)
		},
		notYetInvoicedThisMonth: notYetInvoicedThisMonth.map((r) => ({ id: r.id, name: r.name })),
		monthStart
	};
};
