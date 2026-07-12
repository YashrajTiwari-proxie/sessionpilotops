import type { Role } from './types';

export interface NavItem {
	href: string;
	label: string;
	icon: string;
	roles: Role[];
	group: string;
	featureKey?: string;
}

const ALL_ROLES: Role[] = ['owner', 'ops_manager', 'manager', 'supervisor', 'employee'];

export const NAV_ITEMS: NavItem[] = [
	{
		href: '/dashboard',
		label: 'Dashboard',
		icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
		roles: ALL_ROLES,
		group: 'Overview'
	},
	{
		href: '/announcements',
		label: 'Announcements',
		icon: '<path d="M3 11l18-7-7 18-2.5-7.5L3 11z"/>',
		roles: ALL_ROLES,
		group: 'Overview',
		featureKey: 'announcements'
	},
	{
		href: '/chat',
		label: 'Team Chat',
		icon: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
		roles: ALL_ROLES,
		group: 'Overview',
		featureKey: 'chat'
	},
	{
		href: '/checklists',
		label: 'Checklists & Routines',
		icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
		roles: ALL_ROLES,
		group: 'Operations',
		featureKey: 'checklists'
	},
	{
		href: '/tasks',
		label: 'Tasks',
		icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 12h8M12 8v8"/>',
		roles: ALL_ROLES,
		group: 'Operations',
		featureKey: 'tasks'
	},
	{
		href: '/sops',
		label: 'SOPs',
		icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
		roles: ALL_ROLES,
		group: 'Operations',
		featureKey: 'sops'
	},
	{
		href: '/food-safety',
		label: 'Food Safety',
		icon: '<path d="M12 2v6M12 8a4 4 0 0 0-4 4v8h8v-8a4 4 0 0 0-4-4z"/>',
		roles: ALL_ROLES,
		group: 'Operations',
		featureKey: 'food_safety'
	},
	{
		href: '/inventory',
		label: 'Inventory & Waste',
		icon: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3.3 8.6L12 13l8.7-4.4M12 22V13"/>',
		roles: ['owner', 'ops_manager', 'manager', 'supervisor'],
		group: 'Operations',
		featureKey: 'inventory'
	},
	{
		href: '/inventory/requests',
		label: 'Item Requests',
		icon: '<path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="10"/>',
		roles: ALL_ROLES,
		group: 'Operations',
		featureKey: 'inventory'
	},
	{
		href: '/incidents',
		label: 'Incidents',
		icon: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
		roles: ALL_ROLES,
		group: 'Operations',
		featureKey: 'incidents'
	},
	{
		href: '/attendance',
		label: 'Attendance',
		icon: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
		roles: ALL_ROLES,
		group: 'People',
		featureKey: 'attendance'
	},
	{
		href: '/payroll',
		label: 'Payroll & Hours',
		icon: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
		roles: ALL_ROLES,
		group: 'People',
		featureKey: 'payroll'
	},
	{
		href: '/schedule',
		label: 'Shift Plan',
		icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
		roles: ['owner', 'ops_manager', 'manager', 'supervisor'],
		group: 'People',
		featureKey: 'schedule'
	},
	{
		href: '/my-shifts',
		label: 'Shifts',
		icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
		roles: ALL_ROLES,
		group: 'People',
		featureKey: 'my_shifts'
	},
	{
		href: '/employees',
		label: 'Employees',
		icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
		roles: ['owner', 'ops_manager', 'manager'],
		group: 'People',
		featureKey: 'employees'
	},
	{
		href: '/roles',
		label: 'Roles & Responsibilities',
		icon: '<path d="M20.5 7.3 12 2 3.5 7.3v9.4L12 22l8.5-5.3z"/><path d="M12 22V12M20.5 7.3 12 12 3.5 7.3"/>',
		roles: ['owner', 'ops_manager', 'manager'],
		group: 'People',
		featureKey: 'roles'
	},
	{
		href: '/training',
		label: 'Training',
		icon: '<path d="M22 10v6M2 10l10-5 10 5-10 5-10-5z"/><path d="M6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
		roles: ALL_ROLES,
		group: 'Learning',
		featureKey: 'training'
	},
	{
		href: '/restaurants',
		label: 'Restaurant & Branches',
		icon: '<path d="M3 9l9-6 9 6v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z"/><path d="M9 21V12h6v9"/>',
		roles: ['owner', 'ops_manager'],
		group: 'Settings'
	},
	{
		href: '/billing',
		label: 'Billing',
		icon: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
		roles: ['owner', 'ops_manager'],
		group: 'Settings'
	}
];

export function navForRole(role: Role | null | undefined): NavItem[] {
	if (!role) return [];
	return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function navGroupsForRole(role: Role | null | undefined): { group: string; items: NavItem[] }[] {
	const items = navForRole(role);
	const groups: { group: string; items: NavItem[] }[] = [];
	for (const item of items) {
		const existing = groups.find((g) => g.group === item.group);
		if (existing) existing.items.push(item);
		else groups.push({ group: item.group, items: [item] });
	}
	return groups;
}

/** Drops any nav item whose feature is explicitly disabled for the restaurant. */
export function filterByFeatures<T extends { featureKey?: string }>(items: T[], featureFlags: Record<string, boolean> | undefined): T[] {
	if (!featureFlags) return items;
	return items.filter((item) => !item.featureKey || featureFlags[item.featureKey] !== false);
}

// Employees live on their phone day-to-day: announcements, chat, and their own
// shifts matter far more there than the manager-oriented dashboard, so their
// bottom-nav quick-access order is deliberately different from other roles.
const EMPLOYEE_MOBILE_ORDER = ['/announcements', '/chat', '/my-shifts', '/checklists'];

export function mobileNavForRole(role: Role | null | undefined, featureFlags: Record<string, boolean> | undefined): NavItem[] {
	const items = filterByFeatures(navForRole(role), featureFlags);
	if (role === 'employee') {
		const byHref = new Map(items.map((item) => [item.href, item]));
		const ordered = EMPLOYEE_MOBILE_ORDER.map((href) => byHref.get(href)).filter((item): item is NavItem => Boolean(item));
		if (ordered.length > 0) return ordered.slice(0, 4);
	}
	return items.slice(0, 4);
}
