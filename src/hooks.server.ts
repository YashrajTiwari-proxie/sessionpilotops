import { createServerClient } from '@supabase/ssr';
import { type Handle, redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$env/static/public';

const PUBLIC_PATH_PREFIXES = ['/login', '/signup', '/forgot-password', '/auth', '/kiosk'];

const SETUP_NEEDED_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><title>Setup needed - SessionPilot OPS</title>
<style>body{font-family:-apple-system,sans-serif;max-width:520px;margin:80px auto;padding:0 20px;color:#111318}
code{background:#f0f1f3;padding:2px 6px;border-radius:4px}</style></head>
<body>
<h1>Configuration needed</h1>
<p>SessionPilot OPS can't start until Supabase credentials are set.</p>
<p>Open the <code>.env</code> file in the project root and fill in:</p>
<ul><li><code>PUBLIC_SUPABASE_URL</code></li><li><code>PUBLIC_SUPABASE_ANON_KEY</code></li><li><code>SUPABASE_SERVICE_ROLE_KEY</code></li><li><code>GEMINI_API_KEY</code></li></ul>
<p>See <code>.env.example</code> and the README for where to find each value, then restart the dev server.</p>
</body></html>`;

const checkConfig: Handle = async ({ event, resolve }) => {
	if (!PUBLIC_SUPABASE_URL || !PUBLIC_SUPABASE_ANON_KEY) {
		return new Response(SETUP_NEEDED_HTML, { status: 503, headers: { 'content-type': 'text/html' } });
	}
	return resolve(event);
};

const attachSupabase: Handle = async ({ event, resolve }) => {
	event.locals.supabase = createServerClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
		cookies: {
			getAll: () => event.cookies.getAll(),
			setAll: (cookiesToSet) => {
				cookiesToSet.forEach(({ name, value, options }) => {
					event.cookies.set(name, value, { ...options, path: '/' });
				});
			}
		}
	});

	event.locals.safeGetSession = async () => {
		const {
			data: { session }
		} = await event.locals.supabase.auth.getSession();
		if (!session) {
			return { session: null, user: null };
		}

		const {
			data: { user },
			error
		} = await event.locals.supabase.auth.getUser();
		if (error) {
			return { session: null, user: null };
		}

		return { session, user };
	};

	return resolve(event, {
		filterSerializedResponseHeaders: (name) => name === 'content-range' || name === 'x-supabase-api-version'
	});
};

const authGuard: Handle = async ({ event, resolve }) => {
	const { session, user } = await event.locals.safeGetSession();
	event.locals.session = session;
	event.locals.user = user;

	const isPublicPath = PUBLIC_PATH_PREFIXES.some((prefix) => event.url.pathname.startsWith(prefix));

	if (!session && !isPublicPath) {
		redirect(303, '/login');
	}

	if (session && (event.url.pathname === '/login' || event.url.pathname === '/signup')) {
		redirect(303, '/dashboard');
	}

	return resolve(event);
};

export const handle: Handle = sequence(checkConfig, attachSupabase, authGuard);
