// Before email is set up: SIGN_IN_CODES=off lets people in with a password alone.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
process.env.RATE_LIMIT = 'off'; process.env.SIGN_IN_CODES = 'off';
const { start } = await import('../dev.mjs'); const { resetAuth } = await import('../auth.mjs'); const { secret, loadSecret, forgetSecret } = await import('../secret.mjs'); const { passwordOnly, mailReady } = await import('../mail.mjs');
let app, dir; const PW = 'Sample-pass-1', email = 'rosa@example.com';
before(async () => { dir = await mkdtemp(path.join(tmpdir(), 'allinax-pw-')); app = await start({ port: 5186, dbPort: 5444, dir }); });
after(async () => { await app?.stop(); await rm(dir, { recursive: true, force: true }); });
const call = async (p, body, cookie = '') => {
  const r = await fetch(app.url + p, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), origin: app.url, cookie }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null), cookie: r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
};

test('sign up goes straight in, and the password signs in again', async () => {
  assert.equal((await call('/api/auth/sign-up/email', { name: 'R', email, password: 'password' })).body.code, 'WEAK_PASSWORD');
  const up = await call('/api/auth/sign-up/email', { name: 'Rosa Vale', email, password: PW });
  assert.equal(up.status, 200); assert.ok(up.body.token); assert.equal((await call('/api/data', null, up.cookie)).body.user.email, email);
  const back = await call('/api/auth/sign-in/email', { email, password: PW });
  assert.equal(back.status, 200); assert.ok(!back.body.twoFactorRedirect); assert.equal((await call('/api/data', null, back.cookie)).status, 200);
});
test('wrong passwords, used emails and signed-out visitors are refused', async () => {
  assert.equal((await call('/api/auth/sign-in/email', { email, password: 'Wrong-pass-1' })).status, 401);
  const again = await call('/api/auth/sign-up/email', { name: 'X', email, password: 'Other-pass-1' }); assert.notEqual(again.status, 200); assert.match(again.body.code, /^USER_ALREADY_EXISTS/);
  assert.equal((await call('/api/data')).status, 401);
});
test('anything that needs an emailed code says so', async () => {
  for (const [p, b] of [['email-otp/request-password-reset', { email }], ['email-otp/send-verification-otp', { email, type: 'email-verification' }], ['two-factor/send-otp', {}]]) assert.equal((await call('/api/auth/' + p, b)).body.code, 'EMAIL_NOT_SET_UP', p);
});
test('without a key in the settings the server makes one, once, and keeps it', async () => {
  delete process.env.BETTER_AUTH_SECRET; resetAuth(); forgetSecret(); await Promise.all([loadSecret(), loadSecret(), loadSecret()]); const one = secret();
  assert.ok(one.length >= 64); const r = await call('/api/auth/sign-in/email', { email, password: PW }); assert.equal(r.status, 200);
  forgetSecret(); resetAuth(); assert.equal((await call('/api/data', null, r.cookie)).status, 200, 'still signed in after a restart'); assert.equal(secret(), one);
  assert.ok(!JSON.stringify((await call('/api/data', null, r.cookie)).body).includes(one));
});
test('email switches codes back on, also for people who joined without one', async () => {
  process.env.RESEND_API_KEY = 'x'; process.env.EMAIL_FROM = 'x'; assert.equal(passwordOnly(), false); assert.equal(mailReady(), true); resetAuth();
  const r = await call('/api/auth/sign-in/email', { email, password: PW }); assert.equal(r.body.code, 'EMAIL_NOT_VERIFIED');
  await call('/api/auth/email-otp/send-verification-otp', { email, type: 'email-verification' });
  assert.equal((await call('/api/auth/email-otp/verify-email', { email, otp: app.outbox.find((m) => m.to === email && m.code).code })).status, 200);
  assert.equal((await call('/api/auth/sign-in/email', { email, password: PW })).body.twoFactorRedirect, true);
});
