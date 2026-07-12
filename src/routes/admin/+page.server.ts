import type { PageServerLoad } from './$types';

function currentMonthStart(): string {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const monthStart = currentMonthStart();
	const activeSince = new Date(Date.now() - 2 * 60 * 1000).toISOString();
	const kioskActiveCutoff = Date.now() - 45 * 1000;

	// Core branch/location data - required columns that have existed since the very first schema,
	// kept in its own query so it can never be taken down by an unapplied later migration.
	const [restaurantsRes, invoicesRes, branchesRes, attendanceRes] = await Promise.all([
		supabase.from('restaurants').select('id, name, is_locked, archived_at, plan_price_amount, billing_frequency').order('created_at'),
		supabase.from('invoices').select('id, restaurant_id, amount, currency, status, period_start'),
		supabase.from('branches').select('id, name, restaurant_id, gps_lat, gps_lng, restaurants(name, is_locked)'),
		supabase.from('attendance').select('branch_id').is('clock_out', null)
	]);

	if (branchesRes.error) console.error('[admin dashboard] branches query failed:', branchesRes.error.message);

	// Live-activity signals depend on migration 0038 (profiles.last_seen_at, branches.kiosk_last_seen_at) -
	// queried separately and tolerant of failure so a not-yet-applied migration only loses the "active now"
	// blink, not the map/pins themselves.
	const [activeProfilesRes, kioskRes] = await Promise.all([
		supabase.from('profiles').select('branch_id').gte('last_seen_at', activeSince),
		supabase.from('branches').select('id, kiosk_last_seen_at')
	]);
	if (activeProfilesRes.error) console.error('[admin dashboard] presence query failed (has migration 0038 been applied?):', activeProfilesRes.error.message);
	if (kioskRes.error) console.error('[admin dashboard] kiosk heartbeat query failed (has migration 0038 been applied?):', kioskRes.error.message);

	const allBranches = branchesRes.data ?? [];
	const activeAttendanceBranchIds = new Set((attendanceRes.data ?? []).map((a) => a.branch_id));
	const activeAppBranchIds = new Set((activeProfilesRes.data ?? []).map((p) => p.branch_id).filter(Boolean));
	const kioskLastSeenByBranch = new Map((kioskRes.data ?? []).map((b) => [b.id, b.kiosk_last_seen_at]));

	const mapBranches = allBranches
		.filter((b): b is typeof b & { gps_lat: number; gps_lng: number } => b.gps_lat != null && b.gps_lng != null)
		.map((b) => {
			const restaurant = Array.isArray(b.restaurants) ? b.restaurants[0] : b.restaurants;
			const kioskLastSeenAt = kioskLastSeenByBranch.get(b.id);
			const kioskActive = kioskLastSeenAt ? new Date(kioskLastSeenAt).getTime() > kioskActiveCutoff : false;
			return {
				id: b.id,
				name: b.name,
				restaurantId: b.restaurant_id,
				restaurantName: restaurant?.name ?? 'Unknown',
				lat: b.gps_lat,
				lng: b.gps_lng,
				isLocked: restaurant?.is_locked ?? false,
				isActive: activeAttendanceBranchIds.has(b.id) || activeAppBranchIds.has(b.id) || kioskActive
			};
		});

	const branchesWithoutLocation = allBranches.length - mapBranches.length;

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
		monthStart,
		mapBranches,
		branchesWithoutLocation,
		activeBranchCount: mapBranches.filter((b) => b.isActive).length,
		mapDebug: {
			totalBranchesFound: allBranches.length,
			branchesQueryError: branchesRes.error?.message ?? null
		}
	};
};
