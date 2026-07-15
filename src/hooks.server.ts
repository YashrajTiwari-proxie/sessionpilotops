import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { type Handle, json, redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$env/static/public';

// /api/internal is unauthenticated-by-session on purpose - it's called
// server-to-server by a Postgres trigger (see supabase/migrations/0042_chat_push_webhook.sql),
// which has no user session/cookie at all, and authenticates via its own
// shared-secret header instead (checked inside the route handler itself).
const PUBLIC_PATH_PREFIXES = ['/login', '/signup', '/forgot-password', '/auth', '/kiosk', '/api/mobile/auth', '/api/internal'];
const MOBILE_API_PREFIX = '/api/mobile';

// The Tauri mobile app has no cookie jar shared with this server, so its
// requests carry a bearer token instead - and its origin (tauri://localhost
// or similar) isn't the site's own, so its cross-origin requests need CORS.
const CORS_HEADERS = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
	'Access-Control-Allow-Headers': 'Authorization, Content-Type'
};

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
	const authHeader = event.request.headers.get('authorization');
	const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice('Bearer '.length) : null;

	// Mobile requests authenticate via a bearer token rather than cookies - use
	// a plain (non-cookie) client scoped to that token instead of the ssr
	// cookie client below, so RLS still evaluates auth.uid() from the JWT.
	if (bearerToken && event.url.pathname.startsWith(MOBILE_API_PREFIX)) {
		event.locals.supabase = createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
			global: { headers: { Authorization: `Bearer ${bearerToken}` } },
			auth: { persistSession: false, autoRefreshToken: false }
		});

		event.locals.safeGetSession = async () => {
			const {
				data: { user },
				error
			} = await event.locals.supabase.auth.getUser(bearerToken);
			if (error || !user) return { session: null, user: null };
			return { session: null, user };
		};

		return resolve(event);
	}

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

	const isMobileApi = event.url.pathname.startsWith(MOBILE_API_PREFIX);
	const isPublicPath = PUBLIC_PATH_PREFIXES.some((prefix) => event.url.pathname.startsWith(prefix));

	if (!user && !isPublicPath) {
		if (isMobileApi) {
			return json({ error: 'Not authenticated' }, { status: 401 });
		}
		redirect(303, '/login');
	}

	if (user && (event.url.pathname === '/login' || event.url.pathname === '/signup')) {
		redirect(303, '/dashboard');
	}

	return resolve(event);
};

const corsForMobileApi: Handle = async ({ event, resolve }) => {
	if (!event.url.pathname.startsWith(MOBILE_API_PREFIX)) {
		return resolve(event);
	}

	if (event.request.method === 'OPTIONS') {
		return new Response(null, { status: 204, headers: CORS_HEADERS });
	}

	const response = await resolve(event);
	for (const [key, value] of Object.entries(CORS_HEADERS)) {
		response.headers.set(key, value);
	}
	return response;
};

export const handle: Handle = sequence(checkConfig, corsForMobileApi, attachSupabase, authGuard);
