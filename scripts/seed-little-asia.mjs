// Creates a second, fully independent demo restaurant - "Little Asia" - to
// show off multi-tenant isolation alongside "Rooh". Mirrors scripts/seed.mjs's
// depth (staff, job roles, routines, tasks+subtasks, announcements, shift
// roster, team chat) but is self-contained. Safe to re-run.
//
// Requires migrations 0001-0013 to already be applied.
// Usage: node scripts/seed-little-asia.mjs

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function loadEnv() {
	const env = {};
	const raw = readFileSync(path.join(ROOT, '.env'), 'utf8');
	for (const line of raw.split('\n')) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;
		const i = trimmed.indexOf('=');
		if (i === -1) continue;
		env[trimmed.slice(0, i).trim()] = trimmed.slice(i + 1).trim();
	}
	return env;
}

const env = loadEnv();
const db = createClient(env.PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
	auth: { autoRefreshToken: false, persistSession: false }
});

const RESTAURANT_NAME = 'Little Asia';
const BRANCH_NAME = 'Downtown';
const DEMO_PASSWORD = 'LittleAsia123!';
const DAY_MS = 24 * 60 * 60 * 1000;

function iso(d) {
	return d.toISOString();
}
function atTime(date, hh, mm) {
	const d = new Date(date);
	d.setHours(hh, mm, 0, 0);
	return d;
}
function localDateStr(d) {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function rand(min, max) {
	return Math.random() * (max - min) + min;
}
function pick(arr) {
	return arr[Math.floor(Math.random() * arr.length)];
}

async function must(promise, label) {
	const { data, error } = await promise;
	if (error) {
		console.error(`✗ ${label}:`, error.message);
		throw error;
	}
	return data;
}

// ---------- 0. Restaurant + branch + owner ----------

async function ensureRestaurant() {
	const { data: existing } = await db.from('restaurants').select('id, owner_id').eq('name', RESTAURANT_NAME).maybeSingle();
	if (existing) {
		console.log(`"${RESTAURANT_NAME}" already exists, reusing it`);
		const { data: branches } = await db.from('branches').select('id, name').eq('restaurant_id', existing.id);
		let branch = branches?.[0];
		if (!branch) {
			branch = await must(db.from('branches').insert({ restaurant_id: existing.id, name: BRANCH_NAME }).select().single(), 'create branch');
		}
		const { data: owner } = await db.from('profiles').select('id, full_name, role, avatar_url').eq('id', existing.owner_id).single();
		return { restaurant: existing, branch, owner };
	}

	const { data: created, error } = await db.auth.admin.createUser({
		email: 'mei.chen@littleasia.demo',
		password: DEMO_PASSWORD,
		email_confirm: true,
		user_metadata: { signup_type: 'owner', restaurant_name: RESTAURANT_NAME, full_name: 'Mei Chen' }
	});
	if (error) throw error;
	console.log('✓ created owner auth user mei.chen@littleasia.demo');

	// The DB trigger that provisions the restaurant+profile runs synchronously on insert,
	// but give PostgREST's cache a beat before we query it back.
	await new Promise((r) => setTimeout(r, 500));

	const restaurant = await must(db.from('restaurants').select('id, owner_id').eq('owner_id', created.user.id).single(), 'load new restaurant');
	const branch = await must(db.from('branches').insert({ restaurant_id: restaurant.id, name: BRANCH_NAME }).select().single(), 'create branch');
	const owner = await must(db.from('profiles').select('id, full_name, role, avatar_url').eq('id', created.user.id).single(), 'load owner profile');

	return { restaurant, branch, owner };
}

async function ensureAvatarsBucket() {
	const { data: buckets } = await db.storage.listBuckets();
	if (!buckets?.some((b) => b.id === 'avatars')) {
		const { error } = await db.storage.createBucket('avatars', { public: true });
		if (error && !/already exists/i.test(error.message)) throw error;
	}
}

async function uploadAvatar(restaurantId, profileId, imageIndex) {
	const filePath = path.join(ROOT, 'Images', 'Users', `U${imageIndex}.jpg`);
	const bytes = readFileSync(filePath);
	const storagePath = `${restaurantId}/${profileId}.jpg`;
	const { error } = await db.storage.from('avatars').upload(storagePath, bytes, { contentType: 'image/jpeg', upsert: true });
	if (error) throw error;
	const { data } = db.storage.from('avatars').getPublicUrl(storagePath);
	await must(db.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', profileId), `set avatar for ${profileId}`);
}

// ---------- 1. Staff ----------

const STAFF = [
	{ fullName: 'David Park', email: 'david.park@littleasia.demo', role: 'manager', position: 'Manager', station: null, hourlyRate: 210, pin: '2002', code: 'LA-102', phone: '+1 (555) 020-0202', image: 2 },
	{ fullName: 'Amara Osei', email: 'amara.osei@littleasia.demo', role: 'supervisor', position: 'Shift Supervisor', station: null, hourlyRate: 190, pin: '2003', code: 'LA-103', phone: '+1 (555) 020-0203', image: 3 },
	{ fullName: 'Kenji Watanabe', email: 'kenji.watanabe@littleasia.demo', role: 'employee', position: 'Wok Chef', station: 'Kitchen', hourlyRate: 175, pin: '2004', code: 'LA-104', phone: '+1 (555) 020-0204', image: 4 },
	{ fullName: 'Priya Sharma', email: 'priya.sharma@littleasia.demo', role: 'employee', position: 'Sushi Chef', station: 'Kitchen', hourlyRate: 185, pin: '2005', code: 'LA-105', phone: '+1 (555) 020-0205', image: 5 },
	{ fullName: 'Carlos Rivera', email: 'carlos.rivera@littleasia.demo', role: 'employee', position: 'Server', station: 'Dining', hourlyRate: 145, pin: '2006', code: 'LA-106', phone: '+1 (555) 020-0206', image: 6 },
	{ fullName: 'Zoe Nguyen', email: 'zoe.nguyen@littleasia.demo', role: 'employee', position: 'Server', station: 'Dining', hourlyRate: 140, pin: '2007', code: 'LA-107', phone: '+1 (555) 020-0207', image: 7 },
	{ fullName: 'Tom Becker', email: 'tom.becker@littleasia.demo', role: 'employee', position: 'Delivery Rider', station: null, hourlyRate: 130, pin: '2008', code: 'LA-108', phone: '+1 (555) 020-0208', image: 8 }
];

async function seedStaff(restaurant, branch) {
	const { data: existingUsers } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
	const byEmail = new Map((existingUsers?.users ?? []).map((u) => [u.email, u]));

	const profiles = [];
	for (const person of STAFF) {
		let userId = byEmail.get(person.email)?.id;
		if (!userId) {
			const { data, error } = await db.auth.admin.createUser({
				email: person.email,
				password: DEMO_PASSWORD,
				email_confirm: true,
				user_metadata: { full_name: person.fullName, restaurant_id: restaurant.id, branch_id: branch.id, role: person.role }
			});
			if (error) throw error;
			userId = data.user.id;
			console.log(`✓ created auth user ${person.email}`);
		}

		await must(
			db
				.from('profiles')
				.update({
					full_name: person.fullName,
					role: person.role,
					branch_id: branch.id,
					restaurant_id: restaurant.id,
					phone: person.phone,
					hourly_rate: person.hourlyRate,
					pin_code: person.pin,
					employee_code: person.code,
					employment_status: 'active'
				})
				.eq('id', userId),
			`update profile ${person.fullName}`
		);
		await uploadAvatar(restaurant.id, userId, person.image);
		profiles.push({ id: userId, ...person });
	}
	console.log(`✓ staff ready (${profiles.length} employees, password: ${DEMO_PASSWORD})`);
	return profiles;
}

// ---------- 2. Chat team conversation ----------

async function ensureTeamConversation(restaurant) {
	const { data: existing } = await db.from('chat_conversations').select('id').eq('restaurant_id', restaurant.id).eq('type', 'team').maybeSingle();
	if (existing) return;
	await must(db.from('chat_conversations').insert({ restaurant_id: restaurant.id, type: 'team' }), 'create team chat conversation');
	console.log('✓ created team chat conversation');
}

// ---------- 3. Routines ----------

const OPENING_ITEMS = [
	{ label: 'Unlock doors & disarm alarm', item_type: 'yes_no' },
	{ label: 'Turn on POS & delivery app tablets', item_type: 'yes_no' },
	{ label: 'Check sushi case temperature', item_type: 'temperature' },
	{ label: 'Check walk-in fridge temperature', item_type: 'temperature' },
	{ label: 'Wok station gas & burners check', item_type: 'pass_fail' }
];

const CLOSING_ITEMS = [
	{ label: 'Deep wipe wok station & hood filters', item_type: 'yes_no' },
	{ label: 'Sanitize sushi prep counters & case', item_type: 'yes_no' },
	{ label: 'Restock delivery bags & chopsticks', item_type: 'yes_no' },
	{ label: 'Count register & drop cash', item_type: 'number' },
	{ label: 'Set alarm & lock doors', item_type: 'yes_no' }
];

function dummyResponseValue(itemType) {
	switch (itemType) {
		case 'yes_no':
			return 'yes';
		case 'pass_fail':
			return 'pass';
		case 'temperature':
			return String(Math.round(rand(1, 4) * 10) / 10);
		case 'number':
			return String(Math.round(rand(300, 1200)));
		default:
			return 'ok';
	}
}

async function seedRoutines(branch, creatorId, staff) {
	const existing = await must(db.from('checklists').select('id').eq('branch_id', branch.id).limit(1), 'check existing routines');
	if (existing.length > 0) {
		console.log('· routines already seeded, skipping');
		return;
	}

	const opening = await must(
		db.from('checklists').insert({ branch_id: branch.id, title: 'Opening Checklist', type: 'opening', is_recurring: true, default_due_time: '10:00', created_by: creatorId }).select().single(),
		'create Opening Checklist'
	);
	const closing = await must(
		db.from('checklists').insert({ branch_id: branch.id, title: 'Closing Checklist', type: 'closing', is_recurring: true, default_due_time: '23:00', created_by: creatorId }).select().single(),
		'create Closing Checklist'
	);

	const openingItems = await must(
		db.from('checklist_items').insert(OPENING_ITEMS.map((it, i) => ({ checklist_id: opening.id, label: it.label, item_type: it.item_type, sort_order: i }))).select(),
		'create opening items'
	);
	const closingItems = await must(
		db.from('checklist_items').insert(CLOSING_ITEMS.map((it, i) => ({ checklist_id: closing.id, label: it.label, item_type: it.item_type, sort_order: i }))).select(),
		'create closing items'
	);

	const openers = staff.filter((s) => s.position === 'Wok Chef' || s.position === 'Manager');
	const closers = staff.filter((s) => s.position === 'Sushi Chef' || s.position === 'Shift Supervisor');

	const runsToInsert = [];
	const runItemsList = [];
	for (let dayOffset = -9; dayOffset <= 0; dayOffset++) {
		const day = new Date(Date.now() + dayOffset * DAY_MS);
		const dateStr = localDateStr(day);
		let status = 'completed';
		if (dayOffset === 0) status = 'pending';
		if (dayOffset === -1) status = 'overdue';

		const opener = pick(openers);
		const closer = pick(closers);

		runsToInsert.push({ checklist_id: opening.id, branch_id: branch.id, assigned_to: opener.id, status, due_at: iso(atTime(day, 10, 0)), run_date: dateStr, completed_at: status === 'completed' ? iso(atTime(day, 9, 50)) : null });
		runItemsList.push(openingItems);

		runsToInsert.push({ checklist_id: closing.id, branch_id: branch.id, assigned_to: closer.id, status, due_at: iso(atTime(day, 23, 0)), run_date: dateStr, completed_at: status === 'completed' ? iso(atTime(day, 22, 50)) : null });
		runItemsList.push(closingItems);
	}

	const insertedRuns = await must(db.from('checklist_runs').insert(runsToInsert).select(), 'create checklist runs');

	const responses = [];
	insertedRuns.forEach((run, i) => {
		if (run.status !== 'completed') return;
		for (const item of runItemsList[i]) {
			responses.push({ run_id: run.id, item_id: item.id, value_json: { value: dummyResponseValue(item.item_type) } });
		}
	});
	if (responses.length) await must(db.from('checklist_responses').insert(responses), 'create checklist responses');

	console.log(`✓ routines seeded: 2 checklists, ${insertedRuns.length} runs, ${responses.length} responses`);
}

// ---------- 4. Tasks + subtasks ----------

async function seedTasks(restaurant, branch, creatorId, staff) {
	const byName = (name) => staff.find((s) => s.fullName === name)?.id ?? creatorId;
	const now = Date.now();

	const PARENT_TASKS = [
		{
			title: 'Prepare for Friday night rush',
			priority: 'high',
			category: 'Operations',
			deadline: now + 2 * DAY_MS,
			assignedTo: byName('David Park'),
			subtasks: [
				{ title: 'Prep extra wok sauce batches', assignedTo: byName('Kenji Watanabe'), status: 'pending' },
				{ title: 'Confirm delivery rider coverage 6-10pm', assignedTo: byName('Tom Becker'), status: 'pending' },
				{ title: 'Stock sushi rice for the weekend', assignedTo: byName('Priya Sharma'), status: 'completed' }
			]
		},
		{
			title: 'Fix broken wok burner #2',
			priority: 'urgent',
			category: 'Maintenance',
			deadline: now - 1 * DAY_MS,
			assignedTo: byName('David Park'),
			subtasks: [
				{ title: 'Call gas technician', assignedTo: byName('David Park'), status: 'completed' },
				{ title: 'Move station 2 orders to station 1 temporarily', assignedTo: byName('Kenji Watanabe'), status: 'pending' }
			]
		},
		{
			title: 'Onboard new delivery rider',
			priority: 'medium',
			category: 'HR',
			deadline: now + 4 * DAY_MS,
			assignedTo: byName('Amara Osei'),
			subtasks: [
				{ title: "Verify driver's license & insurance", assignedTo: byName('Amara Osei'), status: 'completed' },
				{ title: 'Set up delivery app account', assignedTo: byName('David Park'), status: 'pending' },
				{ title: 'Ride-along training shift', assignedTo: byName('Tom Becker'), status: 'pending' }
			]
		},
		{
			title: 'Monthly deep clean - kitchen',
			priority: 'medium',
			category: 'Kitchen',
			deadline: now + 6 * DAY_MS,
			assignedTo: byName('Kenji Watanabe'),
			subtasks: [
				{ title: 'Degrease hood vents', assignedTo: byName('Kenji Watanabe'), status: 'pending' },
				{ title: 'Descale rice cookers', assignedTo: byName('Priya Sharma'), status: 'pending' },
				{ title: 'Deep clean walk-in fridge', assignedTo: byName('Kenji Watanabe'), status: 'pending' }
			]
		},
		{
			title: 'Update menu for spring specials',
			priority: 'low',
			category: 'Front of House',
			deadline: now + 8 * DAY_MS,
			assignedTo: byName('David Park'),
			subtasks: [
				{ title: 'Finalize new dish pricing', assignedTo: byName('David Park'), status: 'completed' },
				{ title: 'Photograph new dishes for the delivery app', assignedTo: byName('Zoe Nguyen'), status: 'pending' },
				{ title: 'Train staff on new items', assignedTo: byName('Amara Osei'), status: 'pending' }
			]
		}
	];

	// Check by subtask, not just parent title: a run that fails partway through
	// (e.g. missing migration) can leave a parent task with zero subtasks, which
	// would otherwise look "done" to a check that only looks at parent titles.
	const allSubtaskTitles = PARENT_TASKS.flatMap((p) => p.subtasks.map((s) => s.title));
	const existingSubtasks = await must(
		db.from('tasks').select('id').eq('restaurant_id', restaurant.id).in('title', allSubtaskTitles).not('parent_task_id', 'is', null),
		'check existing subtasks'
	);
	if (existingSubtasks.length >= allSubtaskTitles.length) {
		console.log('· tasks already seeded, skipping');
		return;
	}

	// Clean up any partially-created parent tasks from a previous incomplete run.
	await must(
		db.from('tasks').delete().eq('restaurant_id', restaurant.id).in('title', PARENT_TASKS.map((t) => t.title)),
		'clear partial parent tasks'
	);

	let taskCount = 0;
	let subtaskCount = 0;

	for (const parent of PARENT_TASKS) {
		const overallStatus = parent.deadline < now && parent.subtasks.some((s) => s.status !== 'completed') ? 'overdue' : 'pending';
		const created = await must(
			db
				.from('tasks')
				.insert({
					restaurant_id: restaurant.id,
					branch_id: branch.id,
					title: parent.title,
					assigned_to: parent.assignedTo,
					priority: parent.priority,
					category: parent.category,
					deadline: new Date(parent.deadline).toISOString(),
					status: overallStatus,
					created_by: creatorId
				})
				.select()
				.single(),
			`create task "${parent.title}"`
		);
		taskCount++;

		if (parent.subtasks.length) {
			await must(
				db.from('tasks').insert(
					parent.subtasks.map((sub) => ({
						restaurant_id: restaurant.id,
						branch_id: branch.id,
						title: sub.title,
						assigned_to: sub.assignedTo,
						priority: parent.priority,
						status: sub.status,
						parent_task_id: created.id,
						created_by: creatorId
					}))
				),
				`create subtasks for "${parent.title}"`
			);
			subtaskCount += parent.subtasks.length;
		}
	}

	console.log(`✓ ${taskCount} tasks + ${subtaskCount} subtasks seeded`);
}

// ---------- 5. Announcements ----------

async function seedAnnouncements(restaurant, owner, staff) {
	const { error: tableErr } = await db.from('announcements').select('id').limit(1);
	if (tableErr) {
		console.log('· skipping announcements - table not found');
		return;
	}

	const manager = staff.find((s) => s.role === 'manager');

	const existing = await must(db.from('announcements').select('id').eq('restaurant_id', restaurant.id).limit(1), 'check existing announcements');
	if (existing.length > 0) {
		console.log('· announcements already seeded, skipping');
		return;
	}

	const POSTS = [
		{
			author: owner,
			title: "Welcome to Little Asia's digital ops! 🎉",
			body: "We're running everything through SessionPilot OPS from now on - checklists, tasks, schedules, the works. Ping me with questions.",
			pinned: true,
			urgent: false,
			daysAgo: 5,
			likers: staff
		},
		{
			author: manager,
			title: 'Great numbers last week - delivery orders up 20%! 🥡',
			body: "Whatever we're doing with the new packaging is working. Keep it up team.",
			pinned: false,
			urgent: false,
			daysAgo: 3,
			likers: staff.slice(0, 4)
		},
		{
			author: owner,
			title: '🚨 Health inspector callback scheduled for tomorrow',
			body: 'Closing checklist must be 100% tonight - wok station, sushi case, and walk-in fridge especially.',
			pinned: true,
			urgent: true,
			daysAgo: 0,
			likers: staff
		},
		{
			author: manager,
			title: 'New POS training this Thursday 2pm',
			body: 'Short session on the updated delivery app integration. Attendance appreciated for anyone on the floor Thu/Fri.',
			pinned: false,
			urgent: false,
			daysAgo: 1,
			likers: staff.slice(0, 2)
		}
	];

	for (const post of POSTS) {
		const createdAt = iso(new Date(Date.now() - post.daysAgo * DAY_MS));
		const row = await must(
			db
				.from('announcements')
				.insert({ restaurant_id: restaurant.id, title: post.title, body: post.body, pinned: post.pinned, urgent: post.urgent, created_by: post.author.id, created_at: createdAt })
				.select()
				.single(),
			`create post "${post.title}"`
		);
		if (post.likers.length) {
			await must(db.from('announcement_reactions').insert(post.likers.map((p) => ({ announcement_id: row.id, profile_id: p.id }))), 'insert likes');
		}
	}
	console.log(`✓ ${POSTS.length} announcements seeded`);
}

// ---------- 6. Job roles ----------

const ROLE_ASSIGNMENTS = {
	Manager: ['David Park'],
	'Shift Supervisor': ['Amara Osei'],
	'Wok Chef': ['Kenji Watanabe'],
	'Sushi Chef': ['Priya Sharma'],
	Server: ['Carlos Rivera', 'Zoe Nguyen'],
	'Delivery Rider': ['Tom Becker']
};

async function seedJobRoles(restaurant, peopleByName) {
	const targetNames = Object.keys(ROLE_ASSIGNMENTS);
	const existing = await must(db.from('job_roles').select('id, name').eq('restaurant_id', restaurant.id), 'load job roles');
	const hasAllTargets = targetNames.every((n) => existing.some((r) => r.name === n));
	if (hasAllTargets) {
		console.log('· job roles already seeded, skipping');
		return new Map(existing.map((r) => [r.name, r.id]));
	}
	if (existing.length) await must(db.from('job_roles').delete().eq('restaurant_id', restaurant.id), 'clear old job roles');

	const inserted = await must(db.from('job_roles').insert(targetNames.map((name) => ({ restaurant_id: restaurant.id, name }))).select(), 'insert job roles');
	const idByName = new Map(inserted.map((r) => [r.name, r.id]));

	const links = [];
	for (const [roleName, employeeNames] of Object.entries(ROLE_ASSIGNMENTS)) {
		const jobRoleId = idByName.get(roleName);
		for (const empName of employeeNames) {
			const person = peopleByName.get(empName);
			if (person) links.push({ profile_id: person.id, job_role_id: jobRoleId });
		}
	}
	if (links.length) await must(db.from('employee_job_roles').insert(links), 'link employees to job roles');

	console.log(`✓ seeded ${targetNames.length} job roles, ${links.length} assignments`);
	return idByName;
}

// ---------- 7. Shift requirements + role-linked shifts for the coming week ----------

const DAILY_ROSTER = [
	{ role: 'Manager', start: 10, end: 22, station: null, people: ['David Park'] },
	{ role: 'Shift Supervisor', start: 11, end: 23, station: null, people: ['Amara Osei'] },
	{ role: 'Wok Chef', start: 10, end: 22, station: 'Kitchen', people: ['Kenji Watanabe'] },
	{ role: 'Sushi Chef', start: 10, end: 22, station: 'Kitchen', people: ['Priya Sharma'] },
	{ role: 'Server', start: 11, end: 23, station: 'Dining', people: ['Carlos Rivera', 'Zoe Nguyen'] },
	{ role: 'Delivery Rider', start: 17, end: 23, station: null, people: ['Tom Becker'] }
];

async function seedWeekRoster(branch, jobRoleIdByName, peopleByName) {
	const todayStr = localDateStr(new Date());
	const existing = await must(db.from('shift_requirements').select('id').eq('branch_id', branch.id).eq('requirement_date', todayStr).limit(1), 'check existing role requirements for today');
	if (existing.length > 0) {
		console.log('· weekly role roster already seeded, skipping');
		return;
	}

	const rangeStart = new Date();
	rangeStart.setHours(0, 0, 0, 0);

	let requirementCount = 0;
	let shiftCount = 0;

	for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
		const day = new Date(rangeStart.getTime() + dayOffset * DAY_MS);
		const dateStr = localDateStr(day);

		for (const slot of DAILY_ROSTER) {
			const jobRoleId = jobRoleIdByName.get(slot.role);
			if (!jobRoleId) continue;

			const requirement = await must(
				db
					.from('shift_requirements')
					.insert({
						branch_id: branch.id,
						requirement_date: dateStr,
						job_role_id: jobRoleId,
						count_needed: slot.people.length,
						start_time: `${String(slot.start).padStart(2, '0')}:00`,
						end_time: `${String(slot.end).padStart(2, '0')}:00`,
						station: slot.station
					})
					.select()
					.single(),
				`create ${slot.role} requirement for ${dateStr}`
			);
			requirementCount++;

			const shiftsToInsert = slot.people
				.filter((name) => peopleByName.has(name))
				.map((name) => ({
					branch_id: branch.id,
					profile_id: peopleByName.get(name).id,
					job_role_id: jobRoleId,
					requirement_id: requirement.id,
					position: slot.role,
					station: slot.station,
					start_time: iso(atTime(day, slot.start, 0)),
					end_time: iso(atTime(day, slot.end, 0)),
					status: dayOffset === 0 ? 'completed' : 'scheduled'
				}));

			if (shiftsToInsert.length) {
				await must(db.from('shifts').insert(shiftsToInsert), `assign ${slot.role} shifts for ${dateStr}`);
				shiftCount += shiftsToInsert.length;
			}
		}
	}

	console.log(`✓ seeded ${requirementCount} shift requirements and ${shiftCount} role-linked shifts for the next 7 days`);
}

// ---------- 8. Historical shifts + attendance (outside the coming-week window) ----------

async function seedHistoricalShifts(branch, staff) {
	const staffIds = staff.map((s) => s.id);
	const existing = await must(db.from('shifts').select('id').in('profile_id', staffIds).lt('start_time', iso(new Date())).limit(1), 'check existing historical shifts');
	if (existing.length > 0) {
		console.log('· historical shifts already seeded, skipping');
		return;
	}

	const shiftsToInsert = [];
	for (let dayOffset = -14; dayOffset < 0; dayOffset++) {
		const day = new Date(Date.now() + dayOffset * DAY_MS);
		const workingToday = staff.filter(() => Math.random() < 0.7);
		for (const person of workingToday) {
			const startHour = pick([9, 10, 11, 16]);
			const shiftLenHours = pick([6, 7, 8]);
			shiftsToInsert.push({
				branch_id: branch.id,
				profile_id: person.id,
				position: person.position,
				station: person.station,
				start_time: iso(atTime(day, startHour, 0)),
				end_time: iso(atTime(day, startHour + shiftLenHours, 0)),
				status: 'completed'
			});
		}
	}

	const insertedShifts = await must(db.from('shifts').insert(shiftsToInsert).select(), 'insert historical shifts');

	const attendanceToInsert = [];
	for (const shift of insertedShifts) {
		const start = new Date(shift.start_time).getTime();
		const end = new Date(shift.end_time).getTime();
		const lateMinutes = Math.random() < 0.15 ? Math.round(rand(6, 20)) : 0;
		attendanceToInsert.push({
			profile_id: shift.profile_id,
			branch_id: branch.id,
			clock_in: iso(new Date(start + lateMinutes * 60000)),
			clock_out: iso(new Date(end + Math.round(rand(-10, 10)) * 60000)),
			method: 'pin',
			status: lateMinutes > 10 ? 'late' : 'normal'
		});
	}
	if (attendanceToInsert.length) await must(db.from('attendance').insert(attendanceToInsert), 'insert attendance');

	console.log(`✓ ${insertedShifts.length} historical shifts, ${attendanceToInsert.length} attendance records seeded`);
}

// ---------- Run ----------

async function main() {
	const { restaurant, branch, owner } = await ensureRestaurant();
	console.log(`Seeding into "${RESTAURANT_NAME}" (branch: ${branch.name})`);

	await ensureAvatarsBucket();
	if (!owner.avatar_url) await uploadAvatar(restaurant.id, owner.id, 1);

	const staff = await seedStaff(restaurant, branch);
	await ensureTeamConversation(restaurant);
	await seedRoutines(branch, owner.id, staff);
	await seedAnnouncements(restaurant, owner, staff);

	const peopleByName = new Map([owner, ...staff].map((p) => [p.full_name ?? p.fullName, p]));
	const jobRoleIdByName = await seedJobRoles(restaurant, peopleByName);
	await seedWeekRoster(branch, jobRoleIdByName, peopleByName);
	await seedHistoricalShifts(branch, staff);

	// Requires migration 0013 (tasks.parent_task_id) - run last so everything
	// else still seeds even if that migration hasn't been applied yet.
	await seedTasks(restaurant, branch, owner.id, staff);

	console.log(`\nDone. "${RESTAURANT_NAME}" owner: mei.chen@littleasia.demo / ${DEMO_PASSWORD}`);
	console.log('Staff emails:', STAFF.map((s) => s.email).join(', '));
	console.log('Staff password:', DEMO_PASSWORD);
}

main().catch((err) => {
	console.error('\nSeed failed:', err.message);
	process.exit(1);
});
