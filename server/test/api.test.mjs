// Runs the real server on its own throwaway database:  npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
process.env.RATE_LIMIT = 'off';
const { start } = await import('../dev.mjs');
let app, dir; const PW = 'Sample-pass-1';
before(async () => { dir = await mkdtemp(path.join(tmpdir(), 'allinax-test-')); app = await start({ port: 5185, dbPort: 5443, dir }); });
after(async () => { await app?.stop(); await rm(dir, { recursive: true, force: true }); });

class Browser {
  jar = new Map();
  async call(method, p, body, headers = {}) {
    const r = await fetch(app.url + p, { method, redirect: 'manual', headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), origin: app.url, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'), i = kv.indexOf('='); if (/max-age=0/i.test(c)) this.jar.delete(kv.slice(0, i)); else this.jar.set(kv.slice(0, i), kv.slice(i + 1)); this.last = c; }
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* not json */ }
    return { status: r.status, body: j };
  }
  post(p, b, h) { return this.call('POST', p, b, h); }
  put(k, base, data, h) { return this.call('PUT', '/api/data/' + k, { base, data }, h); }
  get(p) { return this.call('GET', p); }
}
const code = (to) => app.outbox.find((m) => m.to === to && m.code).code;
async function join(email, name = 'Rosa Vale') {
  const b = new Browser();
  assert.equal((await b.post('/api/auth/sign-up/email', { name, email, password: PW })).status, 200);
  const v = await b.post('/api/auth/email-otp/verify-email', { email, otp: code(email) }); assert.equal(v.status, 200, JSON.stringify(v.body));
  return b;
}

test('signed-out visitors get nothing', async () => {
  const b = new Browser(); assert.equal((await b.get('/api/data')).status, 401); assert.equal((await b.put('ax-bookings', 0, { v: 1 })).status, 401);
});
test('sign up needs a strong password and the emailed code', async () => {
  const b = new Browser(), email = 'new@example.com';
  assert.equal((await b.post('/api/auth/sign-up/email', { name: 'A', email, password: 'password' })).body.code, 'WEAK_PASSWORD');
  await b.post('/api/auth/sign-up/email', { name: 'A B', email, password: PW });
  assert.equal((await b.get('/api/data')).status, 401);
  const real = code(email), wrong = real === '000000' ? '111111' : '000000';
  assert.notEqual((await b.post('/api/auth/email-otp/verify-email', { email, otp: wrong })).status, 200);
  assert.equal((await b.post('/api/auth/email-otp/verify-email', { email, otp: real })).status, 200);
  const d = await b.get('/api/data'); assert.equal(d.body.user.email, email); assert.equal(d.body.docs['ax-settings'].d.fields['first-name'], 'A');
});
test('a used email gives nothing away and sends a notice', async () => {
  await join('twice@example.com'); const b = new Browser(), n = app.outbox.length;
  const r = await b.post('/api/auth/sign-up/email', { name: 'X', email: 'twice@example.com', password: PW });
  assert.equal(r.status, 200); assert.ok(!b.jar.size || (await b.get('/api/data')).status === 401);
  assert.ok(app.outbox.slice(0, app.outbox.length - n).some((m) => /already have/.test(m.heading)));
});
test('sign in asks for a code, then trusts the device', async () => {
  const email = 'in@example.com'; const b = await join(email); await b.post('/api/auth/sign-out', {}); assert.equal((await b.get('/api/data')).status, 401);
  assert.equal((await b.post('/api/auth/sign-in/email', { email, password: 'Wrong-pass-1' })).status, 401);
  const r = await b.post('/api/auth/sign-in/email', { email, password: PW }); assert.equal(r.body.twoFactorRedirect, true);
  assert.equal((await b.get('/api/data')).status, 401, 'password alone is not enough');
  await b.post('/api/auth/two-factor/send-otp', {}); const c = code(email);
  assert.notEqual((await b.post('/api/auth/two-factor/verify-otp', { code: c === '000000' ? '111111' : '000000' })).status, 200);
  assert.equal((await b.post('/api/auth/two-factor/verify-otp', { code: c, trustDevice: true })).status, 200); assert.equal((await b.get('/api/data')).status, 200);
  await b.post('/api/auth/sign-out', {}); assert.ok(!(await b.post('/api/auth/sign-in/email', { email, password: PW })).body.twoFactorRedirect); assert.equal((await b.get('/api/data')).status, 200);
});
test('codes stop working after five wrong tries', async () => {
  const email = 'guess@example.com', b = new Browser(); await b.post('/api/auth/sign-up/email', { name: 'G', email, password: PW }); const real = code(email);
  for (let i = 0; i < 5; i++) await b.post('/api/auth/email-otp/verify-email', { email, otp: String((Number(real) + i + 1) % 1e6).padStart(6, '0') });
  assert.notEqual((await b.post('/api/auth/email-otp/verify-email', { email, otp: real })).status, 200);
});
test('password reset works and signs other devices out', async () => {
  const email = 'reset@example.com', old = await join(email), b = new Browser();
  await b.post('/api/auth/email-otp/request-password-reset', { email }); const otp = code(email);
  assert.equal((await b.post('/api/auth/email-otp/check-verification-otp', { email, type: 'forget-password', otp })).status, 200);
  assert.equal((await b.post('/api/auth/email-otp/reset-password', { email, otp, password: 'weakpass' })).body.code, 'WEAK_PASSWORD');
  assert.equal((await b.post('/api/auth/email-otp/reset-password', { email, otp, password: 'Brand-new-2' })).status, 200);
  assert.equal((await old.get('/api/data')).status, 401);
  assert.equal((await b.post('/api/auth/sign-in/email', { email, password: PW })).status, 401); assert.equal((await b.post('/api/auth/sign-in/email', { email, password: 'Brand-new-2' })).status, 200);
  assert.equal((await b.post('/api/auth/email-otp/reset-password', { email, otp, password: 'Brand-new-3' })).status !== 200, true, 'a reset code works once');
});
test('data is saved, versioned, and clashes are reported', async () => {
  const b = await join('data@example.com'); assert.deepEqual((await b.put('ax-bookings', 0, { v: 1, d: { a: 1 } })).body, { v: 1 });
  assert.deepEqual((await b.put('ax-bookings', 1, { v: 1, d: { a: 2 } })).body, { v: 2 });
  const c = await b.put('ax-bookings', 1, { v: 1, d: { a: 3 } }); assert.equal(c.status, 409); assert.equal(c.body.v, 2); assert.deepEqual(c.body.d, { v: 1, d: { a: 2 } });
  assert.equal((await b.put('ax-bookings', 0, { v: 1 })).status, 409);
  const only = await b.get('/api/data?have=ax-bookings:2'); assert.ok(!only.body.docs['ax-bookings']); assert.ok(only.body.docs['ax-settings']);
  const race = await Promise.all(Array.from({ length: 10 }, (_, i) => b.put('ax-bookings', 2, { i }))); assert.equal(race.filter((r) => r.status === 200).length, 1);
});
test('saved order is kept', async () => {
  const b = await join('order@example.com'), d = { zz: 1, b: 2, a: { y: 1, x: 2 } }; await b.put('ax-money', 0, d); assert.equal(JSON.stringify((await b.get('/api/data')).body.docs['ax-money'].d), JSON.stringify(d));
});
test('one business can never see or change another', async () => {
  const a = await join('a@example.com'), z = await join('z@example.com'); await a.put('ax-customers', 0, { v: 1, secret: 'a' });
  const d = await z.get('/api/data'); assert.ok(!JSON.stringify(d.body).includes('secret')); assert.equal((await z.put('ax-customers', 1, { v: 1 })).status, 409);
  assert.equal((await z.put('ax-customers', 0, { v: 1, z: 1 })).status, 200); assert.equal((await a.get('/api/data')).body.docs['ax-customers'].d.secret, 'a');
});
test('bad requests are refused', async () => {
  const b = await join('bad@example.com');
  assert.equal((await b.put('ax-nope', 0, {})).status, 404); assert.equal((await b.put('ax-money', 0, [1])).status, 400); assert.equal((await b.put('ax-money', -1, {})).status, 400);
  assert.equal((await b.put('ax-money', 0, {}, { origin: 'https://evil.example' })).status, 403); assert.equal((await b.put('ax-money', 0, {}, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await b.put('ax-money', 0, { x: 'y'.repeat(3.2e6) })).status, 413);
  assert.notEqual((await b.post('/api/auth/sign-out', {}, { origin: 'https://evil.example' })).status, 200);
});
test('ten first visits at once make one business', async () => {
  const b = await join('many@example.com'); const r = await Promise.all(Array.from({ length: 10 }, () => b.get('/api/data'))); assert.ok(r.every((x) => x.status === 200 && x.body.docs['ax-settings'].v === 1));
});
test('files outside the site are not served', async () => {
  for (const p of ['/..%2fpackage.json', '/app/..%2f..%2fpackage.json', '/%2e%2e/.data/local.json']) assert.equal((await fetch(app.url + p)).status, 404);
});
test('customer accounts have no dashboard, and nobody can choose or change to another type', async () => {
  const b = new Browser(), email = 'cust@example.com'; await b.post('/api/auth/sign-up/email', { name: 'Cy', email, password: PW, accountType: 'customer' });
  await b.post('/api/auth/email-otp/verify-email', { email, otp: code(email) });
  assert.equal((await b.get('/api/auth/get-session')).body.user.accountType, 'customer');
  assert.equal((await b.get('/api/data')).body.code, 'CUSTOMER'); assert.equal((await b.put('ax-bookings', 0, { v: 1 })).status, 403);
  assert.equal((await b.post('/api/auth/update-user', { accountType: 'owner' })).body.code, 'ACCOUNT_TYPE_FIXED'); assert.equal((await b.get('/api/data')).status, 403);
  const a = new Browser(), am = 'adm@example.com'; await a.post('/api/auth/sign-up/email', { name: 'Ad', email: am, password: PW, accountType: 'admin' });
  await a.post('/api/auth/email-otp/verify-email', { email: am, otp: code(am) }); assert.equal((await a.get('/api/auth/get-session')).body.user.accountType, 'owner');
});
