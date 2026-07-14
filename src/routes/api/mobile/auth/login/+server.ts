import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { signInWithIdentifier } from '$lib/server/mobileAuth';

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const identifier = typeof body?.identifier === 'string' ? body.identifier.trim() : '';
	const password = typeof body?.password === 'string' ? body.password : '';

	if (!identifier || !password) {
		return json({ error: 'Enter your email or employee ID and password.' }, { status: 400 });
	}

	const result = await signInWithIdentifier(identifier, password);
	if ('error' in result) {
		return json({ error: result.error }, { status: 400 });
	}

	return json({ session: result.session });
};
