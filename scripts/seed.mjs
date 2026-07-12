// Seeds realistic demo data into the restaurant that already exists in this
// Supabase project (found automatically - the first restaurant row). Safe to
// re-run: every section checks for its own marker data before inserting.
//
// Requires migrations 0001-0008 to already be applied (see supabase/migrations/).
// Usage: node scripts/seed.mjs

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
if (!env.PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
	console.error('Missing PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env');
	process.exit(1);
}

const db = createClient(env.PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
	auth: { autoRefreshToken: false, persistSession: false }
});

const DEMO_PASSWORD = 'RoohDemo123!';
const DAY_MS = 24 * 60 * 60 * 1000;

function iso(d) {
	return d.toISOString();
}

function atTime(date, hh, mm) {
	const d = new Date(date);
	d.setHours(hh, mm, 0, 0);
	return d;
}

/**
 * Local Y-M-D, not UTC. `date.toISOString().slice(0, 10)` silently rolls back
 * a day whenever the local timezone is ahead of UTC (e.g. local midnight July 9
 * in UTC+2 is 22:00 UTC July 8) - exactly the kind of bug that makes shift
 * requirements land on the wrong calendar day relative to their shifts.
 */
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

// ---------- 0. Find the restaurant to seed into ----------

async function findRestaurant() {
	const restaurants = await must(db.from('restaurants').select('id, name, owner_id').order('created_at').limit(1), 'load restaurant');
	if (!restaurants?.length) {
		throw new Error('No restaurant found. Sign up in the app first, then re-run this script.');
	}
	const restaurant = restaurants[0];
	const branches = await must(db.from('branches').select('id, name').eq('restaurant_id', restaurant.id).order('created_at'), 'load branches');
	if (!branches?.length) {
		throw new Error('Restaurant has no branches yet. Add one on the Restaurants page, then re-run.');
	}
	console.log(`Seeding into restaurant "${restaurant.name}" (${branches.length} branch${branches.length === 1 ? '' : 'es'})`);
	return { restaurant, branch: branches[0] };
}

// ---------- 1. Avatars ----------

async function ensureAvatarsBucket() {
	const { data: buckets } = await db.storage.listBuckets();
	if (!buckets?.some((b) => b.id === 'avatars')) {
		const { error } = await db.storage.createBucket('avatars', { public: true });
		if (error && !/already exists/i.test(error.message)) throw error;
		console.log('✓ created avatars bucket (run migration 0008 too, for the RLS policies)');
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

// ---------- 2. Staff ----------

const STAFF = [
	{ fullName: 'Jordan Blake', email: 'jordan.blake@rooh.demo', role: 'supervisor', position: 'Shift Supervisor', station: null, hourlyRate: 195, pin: '1002', code: 'STF-102', phone: '+1 (555) 010-0102', image: 3 },
	{ fullName: 'Sofia Martinez', email: 'sofia.martinez@rooh.demo', role: 'employee', position: 'Line Cook', station: 'Kitchen', hourlyRate: 165, pin: '1003', code: 'STF-103', phone: '+1 (555) 010-0103', image: 4 },
	{ fullName: "Liam O'Connor", email: 'liam.oconnor@rooh.demo', role: 'employee', position: 'Server', station: 'Dining', hourlyRate: 145, pin: '1004', code: 'STF-104', phone: '+1 (555) 010-0104', image: 5 },
	{ fullName: 'Noah Kim', email: 'noah.kim@rooh.demo', role: 'employee', position: 'Line Cook', station: 'Kitchen', hourlyRate: 160, pin: '1005', code: 'STF-105', phone: '+1 (555) 010-0105', image: 6 },
	{ fullName: 'Emma Wilson', email: 'emma.wilson@rooh.demo', role: 'employee', position: 'Server', station: 'Dining', hourlyRate: 140, pin: '1006', code: 'STF-106', phone: '+1 (555) 010-0106', image: 7 },
	{ fullName: 'Aisha Khan', email: 'aisha.khan@rooh.demo', role: 'employee', position: 'Prep Cook', station: 'Kitchen', hourlyRate: 135, pin: '1007', code: 'STF-107', phone: '+1 (555) 010-0107', image: 8 }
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
				user_metadata: {
					full_name: person.fullName,
					restaurant_id: restaurant.id,
					branch_id: branch.id,
					role: person.role
				}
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
	console.log(`✓ staff ready (${profiles.length} demo employees, password for all: ${DEMO_PASSWORD})`);
	return profiles;
}

async function seedOwnerAvatars(restaurant) {
	const owners = await must(db.from('profiles').select('id, full_name, role, avatar_url').eq('restaurant_id', restaurant.id).in('role', ['owner', 'manager']), 'load owner/manager profiles');
	const images = [1, 2];
	for (let i = 0; i < owners.length && i < images.length; i++) {
		if (owners[i].avatar_url) continue; // don't clobber a real photo they already set
		await uploadAvatar(restaurant.id, owners[i].id, images[i]);
		console.log(`✓ set avatar for ${owners[i].full_name}`);
	}
	return owners;
}

// ---------- 3. Routines (checklists) ----------

const OPENING_ITEMS = [
	{ label: 'Unlock doors & disarm alarm', item_type: 'yes_no' },
	{ label: 'Turn on POS & payment terminals', item_type: 'yes_no' },
	{ label: 'Check walk-in fridge temperature', item_type: 'temperature' },
	{ label: 'Restock napkins & condiments', item_type: 'yes_no' },
	{ label: 'Prep stations set up', item_type: 'pass_fail' }
];

const CLOSING_ITEMS = [
	{ label: 'Wipe down counters & prep tables', item_type: 'yes_no' },
	{ label: 'Empty trash & replace liners', item_type: 'yes_no' },
	{ label: 'Lock walk-in fridge & freezer', item_type: 'yes_no' },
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
			return String(Math.round(rand(200, 900)));
		default:
			return 'ok';
	}
}

async function seedRoutines(branch, creatorId, staff) {
	const existing = await must(db.from('checklists').select('id, title').eq('branch_id', branch.id).in('title', ['Opening Checklist', 'Closing Checklist']), 'check existing routines');
	if (existing.length > 0) {
		console.log('· routines already seeded, skipping');
		return;
	}

	const opening = await must(
		db
			.from('checklists')
			.insert({ branch_id: branch.id, title: 'Opening Checklist', type: 'opening', is_recurring: true, default_due_time: '09:00', created_by: creatorId })
			.select()
			.single(),
		'create Opening Checklist'
	);
	const closing = await must(
		db
			.from('checklists')
			.insert({ branch_id: branch.id, title: 'Closing Checklist', type: 'closing', is_recurring: true, default_due_time: '23:30', created_by: creatorId })
			.select()
			.single(),
		'create Closing Checklist'
	);

	const openingItems = await must(
		db
			.from('checklist_items')
			.insert(OPENING_ITEMS.map((it, i) => ({ checklist_id: opening.id, label: it.label, item_type: it.item_type, sort_order: i })))
			.select(),
		'create opening items'
	);
	const closingItems = await must(
		db
			.from('checklist_items')
			.insert(CLOSING_ITEMS.map((it, i) => ({ checklist_id: closing.id, label: it.label, item_type: it.item_type, sort_order: i })))
			.select(),
		'create closing items'
	);

	const openers = staff.filter((s) => s.position !== 'Server');
	const closers = staff.filter((s) => s.position === 'Server' || s.position === 'Shift Supervisor');

	const runsToInsert = [];
	const runMeta = [];
	for (let dayOffset = -9; dayOffset <= 0; dayOffset++) {
		const day = new Date(Date.now() + dayOffset * DAY_MS);
		const dateStr = localDateStr(day);
		const isToday = dayOffset === 0;
		const isYesterday = dayOffset === -1;

		let status = 'completed';
		if (isToday) status = 'pending';
		if (isYesterday) status = 'overdue';

		const opener = pick(openers);
		const closer = pick(closers);

		runsToInsert.push({ checklist_id: opening.id, branch_id: branch.id, assigned_to: opener.id, status, due_at: iso(atTime(day, 9, 0)), run_date: dateStr, completed_at: status === 'completed' ? iso(atTime(day, 8, 45)) : null });
		runMeta.push({ items: openingItems, assignee: opener });

		runsToInsert.push({ checklist_id: closing.id, branch_id: branch.id, assigned_to: closer.id, status, due_at: iso(atTime(day, 23, 30)), run_date: dateStr, completed_at: status === 'completed' ? iso(atTime(day, 23, 20)) : null });
		runMeta.push({ items: closingItems, assignee: closer });
	}

	const insertedRuns = await must(db.from('checklist_runs').insert(runsToInsert).select(), 'create checklist runs');

	const responses = [];
	insertedRuns.forEach((run, i) => {
		if (run.status !== 'completed') return;
		for (const item of runMeta[i].items) {
			responses.push({ run_id: run.id, item_id: item.id, value_json: { value: dummyResponseValue(item.item_type) } });
		}
	});
	if (responses.length) await must(db.from('checklist_responses').insert(responses), 'create checklist responses');

	console.log(`✓ routines seeded: 2 checklists, ${insertedRuns.length} runs, ${responses.length} responses`);
}

// ---------- 4. Tasks ----------

async function seedTasks(restaurant, branch, creatorId, staff) {
	const byName = (name) => staff.find((s) => s.fullName === name)?.id ?? creatorId;
	const now = Date.now();

	const TASKS = [
		{ title: 'Deep clean fryer', description: 'Full breakdown and boil-out, not just a wipe-down.', assignedTo: byName('Noah Kim'), priority: 'high', category: 'Kitchen', deadline: now + 2 * DAY_MS, status: 'pending' },
		{ title: 'Fix leaking faucet in restroom', description: 'Guest restroom, cold tap is dripping.', assignedTo: byName('Jordan Blake'), priority: 'medium', category: 'Maintenance', deadline: now - 3 * DAY_MS, status: 'completed' },
		{ title: 'Restock printer paper for POS', description: null, assignedTo: byName('Emma Wilson'), priority: 'low', category: 'Admin', deadline: now + 1 * DAY_MS, status: 'pending' },
		{ title: 'Repair walk-in freezer door seal', description: "Seal is torn, freezer isn't holding temperature well.", assignedTo: byName('Jordan Blake'), priority: 'urgent', category: 'Maintenance', deadline: now - 1 * DAY_MS, status: 'overdue' },
		{ title: 'Update allergen menu cards', description: 'New seasonal items need allergen info added.', assignedTo: byName('Sofia Martinez'), priority: 'medium', category: 'Front of House', deadline: now + 4 * DAY_MS, status: 'pending' },
		{ title: 'Sanitize ice machine', description: null, assignedTo: byName("Liam O'Connor"), priority: 'high', category: 'Kitchen', deadline: now - 2 * DAY_MS, status: 'completed' },
		{ title: 'Reorganize dry storage shelving', description: 'FIFO labeling, group by category.', assignedTo: byName('Aisha Khan'), priority: 'low', category: 'Storage', deadline: now + 5 * DAY_MS, status: 'pending' }
	];

	const existing = await must(db.from('tasks').select('id, title').eq('restaurant_id', restaurant.id).in('title', TASKS.map((t) => t.title)), 'check existing tasks');
	if (existing.length > 0) {
		console.log('· tasks already seeded, skipping');
		return;
	}

	await must(
		db.from('tasks').insert(
			TASKS.map((t) => ({
				restaurant_id: restaurant.id,
				branch_id: branch.id,
				title: t.title,
				description: t.description,
				assigned_to: t.assignedTo,
				priority: t.priority,
				deadline: new Date(t.deadline).toISOString(),
				category: t.category,
				status: t.status,
				created_by: creatorId
			}))
		),
		'insert tasks'
	);
	console.log(`✓ ${TASKS.length} tasks seeded`);
}

// ---------- 4b. Subtask examples ----------

async function seedSubtaskExamples(restaurant, branch, creatorId, staff) {
	const byName = (name) => staff.find((s) => s.fullName === name)?.id ?? creatorId;
	const now = Date.now();

	const PARENT_TASKS = [
		{
			title: 'Prep for Saturday private event (40 guests)',
			priority: 'high',
			category: 'Events',
			deadline: now + 3 * DAY_MS,
			assignedTo: byName('Jordan Blake'),
			subtasks: [
				{ title: 'Confirm final headcount with client', assignedTo: byName('Jordan Blake'), status: 'completed' },
				{ title: 'Order extra proteins & produce', assignedTo: byName('Sofia Martinez'), status: 'completed' },
				{ title: 'Set up private dining floor plan', assignedTo: byName("Liam O'Connor"), status: 'pending' },
				{ title: 'Print event menu cards', assignedTo: byName('Emma Wilson'), status: 'pending' }
			]
		},
		{
			title: 'Quarterly health & safety audit prep',
			priority: 'urgent',
			category: 'Compliance',
			deadline: now - 1 * DAY_MS,
			assignedTo: byName('Proxie'),
			subtasks: [
				{ title: 'Update food safety certificates on file', assignedTo: byName('Proxie'), status: 'completed' },
				{ title: 'Re-label all walk-in storage with dates', assignedTo: byName('Aisha Khan'), status: 'pending' },
				{ title: 'Fire extinguisher inspection sign-off', assignedTo: byName('Noah Kim'), status: 'pending' }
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
		console.log('· subtask examples already seeded, skipping');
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

	console.log(`✓ ${taskCount} tasks + ${subtaskCount} subtasks seeded`);
}

// ---------- 5. Announcements (posts, likes, comments) ----------

async function seedAnnouncements(restaurant, managers, staff) {
	const { data: hasTable, error: tableErr } = await db.from('announcements').select('id').limit(1);
	if (tableErr) {
		console.log('· skipping announcements - table not found (run migrations 0006 & 0007 first)');
		return;
	}

	const owner = managers.find((m) => m.role === 'owner') ?? managers[0];
	const manager = managers.find((m) => m.role === 'manager') ?? managers[0];

	const POSTS = [
		{
			author: owner,
			title: 'Welcome to SessionPilot OPS! 🎉',
			body: "We're moving off paper checklists starting this week. Everything - opening/closing routines, temps, tasks - now lives in the app. Ping me if anything is confusing.",
			pinned: true,
			urgent: false,
			daysAgo: 6,
			likers: staff,
			comments: [
				{ author: pick(staff), body: 'Excited to try this out!' },
				{ author: pick(staff), body: 'Finally, no more paper checklists 🙌', replies: [{ author: owner, body: 'Exactly the goal 😄' }] }
			]
		},
		{
			author: manager,
			title: "Great job team on last weekend's rush 👏",
			body: 'We hit our fastest table turnover yet on Saturday. Kitchen and front of house worked really well together.',
			pinned: false,
			urgent: false,
			daysAgo: 4,
			likers: staff,
			comments: [{ author: pick(staff), body: 'Team effort! 💪' }]
		},
		{
			author: manager,
			title: 'New supplier delivery schedule starts Monday',
			body: 'Deliveries now arrive at 7am instead of 9am. Whoever opens needs to be ready to receive and check them in.',
			pinned: false,
			urgent: false,
			daysAgo: 2,
			likers: staff.slice(0, 3),
			comments: []
		},
		{
			author: owner,
			title: '🚨 Health inspector visiting tomorrow morning',
			body: 'Surprise inspection confirmed for tomorrow AM. Closing checklist must be 100% done tonight - fridges, floors, and storage labeling especially.',
			pinned: true,
			urgent: true,
			daysAgo: 0,
			likers: staff,
			comments: [
				{ author: pick(staff), body: 'Got it, starting deep clean now.' },
				{ author: pick(staff), body: 'On it 👍' }
			]
		}
	];

	const existing = await must(db.from('announcements').select('id, title').eq('restaurant_id', restaurant.id).in('title', POSTS.map((p) => p.title)), 'check existing announcements');
	if (existing.length > 0) {
		console.log('· announcements already seeded, skipping');
		return;
	}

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
		for (const comment of post.comments) {
			const commentRow = await must(db.from('announcement_comments').insert({ announcement_id: row.id, profile_id: comment.author.id, body: comment.body }).select().single(), 'insert comment');
			for (const reply of comment.replies ?? []) {
				await must(db.from('announcement_comments').insert({ announcement_id: row.id, parent_comment_id: commentRow.id, profile_id: reply.author.id, body: reply.body }), 'insert reply');
			}
		}
	}
	console.log(`✓ ${POSTS.length} announcements seeded, with likes and comments`);
}

// ---------- 6. Shifts + attendance ----------

async function seedShifts(branch, staff, managers) {
	const manager = managers.find((m) => m.role === 'manager');
	const roster = [...staff, ...(manager ? [{ id: manager.id, position: 'Manager', station: null, fullName: manager.full_name }] : [])];

	const staffIds = staff.map((s) => s.id);
	const existing = await must(db.from('shifts').select('id').in('profile_id', staffIds).limit(1), 'check existing demo shifts');
	if (existing.length > 0) {
		console.log('· demo shifts already seeded, skipping');
		return;
	}

	const shiftsToInsert = [];
	for (let dayOffset = -14; dayOffset <= 7; dayOffset++) {
		const day = new Date(Date.now() + dayOffset * DAY_MS);
		const workingToday = roster.filter(() => Math.random() < 0.7);
		for (const person of workingToday) {
			const startHour = pick([8, 9, 11, 16]);
			const shiftLenHours = pick([6, 7, 8]);
			shiftsToInsert.push({
				branch_id: branch.id,
				profile_id: person.id,
				position: person.position,
				station: person.station,
				start_time: iso(atTime(day, startHour, 0)),
				end_time: iso(atTime(day, startHour + shiftLenHours, 0)),
				status: dayOffset > 0 ? 'scheduled' : 'completed'
			});
		}
	}

	const insertedShifts = await must(db.from('shifts').insert(shiftsToInsert).select(), 'insert shifts');

	const attendanceToInsert = [];
	const now = Date.now();
	for (const shift of insertedShifts) {
		const start = new Date(shift.start_time).getTime();
		const end = new Date(shift.end_time).getTime();
		if (start > now) continue; // future shift, nothing clocked yet

		const lateMinutes = Math.random() < 0.15 ? Math.round(rand(6, 20)) : 0;
		const clockIn = new Date(start + lateMinutes * 60000);
		const stillOngoing = end > now && now - start < 12 * 60 * 60 * 1000;

		attendanceToInsert.push({
			profile_id: shift.profile_id,
			branch_id: branch.id,
			clock_in: iso(clockIn),
			clock_out: stillOngoing ? null : iso(new Date(end + Math.round(rand(-10, 10)) * 60000)),
			method: 'pin',
			status: lateMinutes > 10 ? 'late' : 'normal'
		});
	}

	if (attendanceToInsert.length) await must(db.from('attendance').insert(attendanceToInsert), 'insert attendance');
	console.log(`✓ ${insertedShifts.length} shifts, ${attendanceToInsert.length} attendance records seeded`);
}

// ---------- 7. Job roles ----------

const ROLE_ASSIGNMENTS = {
	Manager: ['Proxie'],
	'Shift Supervisor': ['Jordan Blake'],
	'Line Cook': ['Sofia Martinez', 'Noah Kim'],
	Server: ["Liam O'Connor", 'Emma Wilson'],
	'Prep Cook': ['Aisha Khan']
};

async function seedJobRoles(restaurant, peopleByName) {
	const targetNames = Object.keys(ROLE_ASSIGNMENTS);
	const existing = await must(db.from('job_roles').select('id, name').eq('restaurant_id', restaurant.id), 'load job roles');
	const hasAllTargets = targetNames.every((n) => existing.some((r) => r.name === n));
	if (hasAllTargets) {
		console.log('· job roles already seeded, skipping');
		return new Map(existing.map((r) => [r.name, r.id]));
	}

	if (existing.length) {
		await must(db.from('job_roles').delete().eq('restaurant_id', restaurant.id), 'clear old job roles');
		console.log(`✓ cleared ${existing.length} old job role(s)`);
	}

	const inserted = await must(
		db
			.from('job_roles')
			.insert(targetNames.map((name) => ({ restaurant_id: restaurant.id, name })))
			.select(),
		'insert job roles'
	);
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

// ---------- 8. Shift requirements + role-linked shifts for the coming week ----------

const DAILY_ROSTER = [
	{ role: 'Manager', start: 9, end: 21, station: null, people: ['Proxie'] },
	{ role: 'Shift Supervisor', start: 11, end: 23, station: null, people: ['Jordan Blake'] },
	{ role: 'Line Cook', start: 10, end: 22, station: 'Kitchen', people: ['Sofia Martinez', 'Noah Kim'] },
	{ role: 'Server', start: 11, end: 23, station: 'Dining', people: ["Liam O'Connor", 'Emma Wilson'] },
	{ role: 'Prep Cook', start: 8, end: 16, station: 'Kitchen', people: ['Aisha Khan'] }
];

async function seedWeekRoster(branch, jobRoleIdByName, peopleByName) {
	const todayStr = localDateStr(new Date());
	const existing = await must(
		db.from('shift_requirements').select('id').eq('branch_id', branch.id).eq('requirement_date', todayStr).limit(1),
		'check existing role requirements for today'
	);
	if (existing.length > 0) {
		console.log('· weekly role roster already seeded, skipping');
		return;
	}

	const rangeStart = new Date();
	rangeStart.setHours(0, 0, 0, 0);
	const rangeEnd = new Date(rangeStart.getTime() + 7 * DAY_MS);

	// Clear the old unlinked random shifts in this window so they don't double up with the role-linked ones below.
	await must(
		db
			.from('shifts')
			.delete()
			.eq('branch_id', branch.id)
			.is('job_role_id', null)
			.gte('start_time', iso(rangeStart))
			.lt('start_time', iso(rangeEnd)),
		'clear unlinked shifts in the coming week'
	);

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

// ---------- Run ----------

async function checkMigrationsApplied() {
	const { error } = await db.from('profiles').select('hourly_rate, pin_code').limit(1);
	if (error) {
		console.error(
			'\nMigration 0006 has not been applied to this project yet (missing profiles.hourly_rate/pin_code).\n' +
				'Open the Supabase SQL Editor and run, in order:\n' +
				'  supabase/migrations/0006_payroll_kiosk_comms.sql\n' +
				'  supabase/migrations/0007_announcements_feed.sql\n' +
				'  supabase/migrations/0008_avatars_bucket.sql\n' +
				'then re-run this script.'
		);
		process.exit(1);
	}
}

async function main() {
	await checkMigrationsApplied();
	const { restaurant, branch } = await findRestaurant();
	await ensureAvatarsBucket();

	const managers = await seedOwnerAvatars(restaurant);
	const staff = await seedStaff(restaurant, branch);

	const creator = managers.find((m) => m.role === 'owner') ?? managers[0];
	await seedRoutines(branch, creator.id, staff);
	await seedTasks(restaurant, branch, creator.id, staff);
	await seedAnnouncements(restaurant, managers, staff);
	await seedShifts(branch, staff, managers);

	const peopleByName = new Map([...managers, ...staff].map((p) => [p.full_name ?? p.fullName, p]));
	const jobRoleIdByName = await seedJobRoles(restaurant, peopleByName);
	await seedWeekRoster(branch, jobRoleIdByName, peopleByName);

	// Requires migration 0013 (tasks.parent_task_id) - run last so everything
	// else still seeds even if that migration hasn't been applied yet.
	await seedSubtaskExamples(restaurant, branch, creator.id, staff);

	console.log('\nDone. Demo employee login password: ' + DEMO_PASSWORD);
	console.log('Demo employee emails:', STAFF.map((s) => s.email).join(', '));
}

main().catch((err) => {
	console.error('\nSeed failed:', err.message);
	process.exit(1);
});
