export interface FeatureDef {
	key: string;
	label: string;
}

export const FEATURE_KEYS: FeatureDef[] = [
	{ key: 'checklists', label: 'Checklists & Routines' },
	{ key: 'tasks', label: 'Tasks' },
	{ key: 'sops', label: 'SOPs' },
	{ key: 'food_safety', label: 'Food Safety' },
	{ key: 'inventory', label: 'Inventory & Waste' },
	{ key: 'incidents', label: 'Incidents' },
	{ key: 'attendance', label: 'Attendance & Time Clocking' },
	{ key: 'payroll', label: 'Payroll & Hours' },
	{ key: 'schedule', label: 'Shift Planner' },
	{ key: 'my_shifts', label: 'Shift Requests (employee)' },
	{ key: 'employees', label: 'Employees' },
	{ key: 'roles', label: 'Roles & Responsibilities' },
	{ key: 'training', label: 'Training' },
	{ key: 'chat', label: 'Team Chat' },
	{ key: 'announcements', label: 'Announcements' }
];

/** path prefix -> feature key, used to hard-block a route when its feature is disabled. */
export const FEATURE_ROUTE_PREFIXES: Record<string, string> = {
	'/checklists': 'checklists',
	'/tasks': 'tasks',
	'/sops': 'sops',
	'/food-safety': 'food_safety',
	'/inventory': 'inventory',
	'/incidents': 'incidents',
	'/attendance': 'attendance',
	'/payroll': 'payroll',
	'/schedule': 'schedule',
	'/employees': 'employees',
	'/roles': 'roles',
	'/my-shifts': 'my_shifts',
	'/training': 'training',
	'/chat': 'chat',
	'/announcements': 'announcements'
};

export function featureKeyForPath(pathname: string): string | null {
	for (const [prefix, key] of Object.entries(FEATURE_ROUTE_PREFIXES)) {
		if (pathname === prefix || pathname.startsWith(prefix + '/')) return key;
	}
	return null;
}
