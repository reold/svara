// Svara cloud sync — app-held data, keyed by canonical account email.
// Identity comes from the auth worker: the .reold.top session cookie is
// forwarded to auth.reold.top/me; only a verified email may sync, and
// the KV key is that email, so Google/Discord same-email = same library.
//
//   GET /svara  -> { updatedAt, data } | 404 { error: "empty" }
//   PUT /svara  { baseUpdatedAt, data } -> { updatedAt }
//               409 { updatedAt, data } when stored copy is newer than
//               the client's base (client re-merges and retries once)
// Client merges (union liked/playlists); server is a dumb per-email blob.
const ALLOWED = ['https://svara.reold.top', 'http://localhost:5173'];
const MAX_BYTES = 2 * 1024 * 1024;

function cors(request) {
	const origin = request.headers.get('Origin') || '';
	return ALLOWED.includes(origin)
		? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true',
		    'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type',
		    Vary: 'Origin' }
		: {};
}
function json(request, body, status = 200) {
	return Response.json(body, { status, headers: cors(request) });
}

async function accountEmail(request) {
	const cookie = request.headers.get('Cookie') || '';
	const auth = request.headers.get('Authorization') || '';
	if (!cookie && !auth) return null;
	const res = await fetch('https://auth.reold.top/me', { headers: { Cookie: cookie, Authorization: auth } });
	if (!res.ok) return null;
	const user = await res.json();
	if (!user.email || !user.email_verified) return null;
	return String(user.email).trim().toLowerCase();
}

export default {
	async fetch(request, env) {
		const { pathname } = new URL(request.url);
		if (request.method === 'OPTIONS') return new Response(null, { headers: cors(request) });
		if (pathname !== '/svara') return json(request, { error: 'not found' }, 404);
		const email = await accountEmail(request);
		if (!email) return json(request, { error: 'unauthorized' }, 401);
		const key = `svara:${email}`;
		if (request.method === 'GET') {
			const raw = await env.SYNC_KV.get(key);
			if (!raw) return json(request, { error: 'empty' }, 404);
			return json(request, JSON.parse(raw));
		}
		if (request.method === 'PUT') {
			const text = await request.text();
			if (text.length > MAX_BYTES) return json(request, { error: 'too large' }, 413);
			let body;
			try { body = JSON.parse(text); } catch { return json(request, { error: 'bad json' }, 400); }
			if (!body || typeof body.data !== 'object' || !body.data)
				return json(request, { error: 'bad data' }, 400);
			const existingRaw = await env.SYNC_KV.get(key);
			if (existingRaw) {
				const existing = JSON.parse(existingRaw);
				if (existing.updatedAt > (body.baseUpdatedAt || 0))
					return json(request, existing, 409);
			}
			const record = { updatedAt: Date.now(), data: body.data };
			await env.SYNC_KV.put(key, JSON.stringify(record));
			return json(request, { updatedAt: record.updatedAt });
		}
		return json(request, { error: 'method not allowed' }, 405);
	}
};
