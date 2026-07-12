// Creates (or fixes up) the SessionPilot super admin account: admin@sessionpilot.com.
// Safe to re-run - if the auth user already exists, it just makes sure the profile
// has is_super_admin = true.
//
// Requires migration 0018_super_admin_and_billing.sql to already be applied.
// Usage: node scripts/seed-super-admin.mjs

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

const SUPER_ADMIN_EMAIL = 'admin@sessionpilot.com';
const SUPER_ADMIN_PASSWORD = 'admin@session';

async function main() {
	const { data: existingUsers, error: listError } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
	if (listError) throw listError;

	let userId = existingUsers?.users.find((u) => u.email === SUPER_ADMIN_EMAIL)?.id;

	if (!userId) {
		const { data, error } = await db.auth.admin.createUser({
			email: SUPER_ADMIN_EMAIL,
			password: SUPER_ADMIN_PASSWORD,
			email_confirm: true,
			user_metadata: { full_name: 'SessionPilot Admin' }
		});
		if (error) throw error;
		userId = data.user.id;
		console.log(`✓ created auth user ${SUPER_ADMIN_EMAIL}`);
	} else {
		console.log(`✓ auth user ${SUPER_ADMIN_EMAIL} already exists`);
	}

	const { error: updateError } = await db
		.from('profiles')
		.update({ is_super_admin: true, full_name: 'SessionPilot Admin' })
		.eq('id', userId);
	if (updateError) throw updateError;

	console.log(`✓ ${SUPER_ADMIN_EMAIL} is now a super admin`);
}

main().catch((err) => {
	console.error('✗', err.message);
	process.exit(1);
});
