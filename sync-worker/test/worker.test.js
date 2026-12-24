import { test } from 'node:test';
import assert from 'node:assert';
import worker from '../src/index.js';
const store = new Map();
const env = { SYNC_KV: { get: async (k) => store.get(k) ?? null, put: async (k, v) => store.set(k, v) } };
function mockAuth(email, verified = true) {
	globalThis.fetch = async () => Response.json({ id: email, email, email_verified: verified, provider: 'google' });
}
test('unauthenticated rejected, verified email round-trips, stale base 409', async () => {
	globalThis.fetch = async () => new Response('{}', { status: 401 });
	let res = await worker.fetch(new Request('https://sync.reold.top/svara'), env);
	assert.equal(res.status, 401);
	mockAuth('A@B.c');
	const h = { Cookie: 'reold_session=x', 'Content-Type': 'application/json', Origin: 'https://svara.reold.top' };
	res = await worker.fetch(new Request('https://sync.reold.top/svara', { headers: h }), env);
	assert.equal(res.status, 404);
	res = await worker.fetch(new Request('https://sync.reold.top/svara', { method: 'PUT', headers: h, body: JSON.stringify({ baseUpdatedAt: 0, data: { likedIds: ['1'] } }) }), env);
	assert.equal(res.status, 200);
	const { updatedAt } = await res.json();
	res = await worker.fetch(new Request('https://sync.reold.top/svara', { headers: h }), env);
	assert.deepEqual((await res.json()).data.likedIds, ['1']);
	assert.ok(store.has('svara:a@b.c'));
	res = await worker.fetch(new Request('https://sync.reold.top/svara', { method: 'PUT', headers: h, body: JSON.stringify({ baseUpdatedAt: 0, data: {} }) }), env);
	assert.equal(res.status, 409);
	mockAuth('a@b.c', false);
	res = await worker.fetch(new Request('https://sync.reold.top/svara', { headers: h }), env);
	assert.equal(res.status, 401);
});
