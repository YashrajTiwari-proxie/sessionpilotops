import { PUBLIC_API_BASE_URL } from '$env/static/public';
import { getSupabase } from './mobileSupabase';

export class ApiError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
	const url = `${PUBLIC_API_BASE_URL}${path}`;
	const method = init?.method ?? 'GET';

	const supabase = await getSupabase();
	const {
		data: { session }
	} = await supabase.auth.getSession();

	const headers = new Headers(init?.headers);
	headers.set('Content-Type', 'application/json');
	if (session?.access_token) {
		headers.set('Authorization', `Bearer ${session.access_token}`);
	}

	console.log(`[api] -> ${method} ${url}`);

	let res: Response;
	try {
		res = await fetch(url, { ...init, headers });
	} catch (err) {
		// The fetch itself failed before getting any HTTP response - wrong
		// host/port, server not running, not on the same network, or a
		// platform-level block (ATS on iOS, cleartext policy on Android).
		// Surface the exact URL and raw error so this is diagnosable from the
		// on-screen message alone, without needing a remote devtools session.
		const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
		console.error(`[api] xx ${method} ${url} - network error - ${detail}`);
		throw new ApiError(`No internet connection. Check your network and try again.`, 0);
	}

	const rawBody = await res.text();
	console.log(`[api] <- ${res.status} ${method} ${url} ${rawBody.slice(0, 500)}`);

	const body = rawBody ? JSON.parse(rawBody) : null;

	if (!res.ok) {
		throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status);
	}

	return body as T;
}

export const api = {
	get: <T>(path: string) => request<T>(path, { method: 'GET' }),
	post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined })
};
