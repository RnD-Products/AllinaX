// The whole API: /api/health, /api/auth/* (accounts) and /api/data (the signed-in business's saved data).
import { getAuth } from './auth.mjs';
import { getPool } from './db.mjs';
import { mailReady, passwordOnly } from './mail.mjs';
import { loadSecret } from './secret.mjs';

export const KEYS = new Set(['availability', 'booking-draft', 'booking-page', 'bookings', 'brand', 'business', 'classes', 'customers', 'growth', 'home', 'message-drafts', 'messages', 'money', 'notifications', 'packages', 'policies', 'service-categories', 'services', 'settings', 'staff', 'store', 'support'].map((k) => 'ax-' + k));
const MAX = 3 * 1024 * 1024;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (status, code, message) => json({ code, message }, status);

// Every user belongs to one business. The first visit creates it, so a half-finished sign-up can never leave an account without one.
async function workspaceOf(user) {
  const db = getPool(), find = 'select workspace_id id, role from workspace_member where user_id = $1';
  const had = (await db.query(find, [user.id])).rows[0]; if (had) return had;
  const c = await db.connect();
  try {
    await c.query('begin');
    await c.query('select pg_advisory_xact_lock(hashtext($1))', [user.id]);
    let row = (await c.query(find, [user.id])).rows[0];
    if (!row) {
      const id = (await c.query('insert into workspace (name) values ($1) returning id', [`${user.name}’s business`])).rows[0].id;
      await c.query("insert into workspace_member (workspace_id, user_id, role) values ($1, $2, 'owner')", [id, user.id]);
      const [first, ...rest] = user.name.split(/\s+/);
      await c.query("insert into workspace_doc (workspace_id, key, data, updated_by) values ($1, 'ax-settings', $2, $3)", [id, JSON.stringify({ v: 1, fields: { 'first-name': first, 'last-name': rest.join(' '), email: user.email } }), user.id]);
      row = { id, role: 'owner' };
    }
    await c.query('commit'); return row;
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}

async function readBody(request) {
  if (Number(request.headers.get('content-length')) > MAX) return null;
  const text = await request.text();
  return Buffer.byteLength(text) > MAX ? null : text;
}

async function data(request, url, path) {
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session) return fail(401, 'SIGNED_OUT', 'Sign in to continue.');
  const { user } = session;
  if (user.accountType === 'customer') return fail(403, 'CUSTOMER', 'This is a customer account, so it has no business dashboard.');
  const ws = await workspaceOf(user), db = getPool();

  if (path === '/api/data' && request.method === 'GET') {
    const have = new Map((url.searchParams.get('have') || '').split(',').filter(Boolean).map((s) => { const i = s.lastIndexOf(':'); return [s.slice(0, i), Number(s.slice(i + 1))]; }));
    const { rows } = await db.query('select key, version from workspace_doc where workspace_id = $1', [ws.id]);
    const want = rows.filter((r) => have.get(r.key) !== r.version).map((r) => r.key);
    const docs = {};
    if (want.length) for (const r of (await db.query('select key, version, data from workspace_doc where workspace_id = $1 and key = any($2)', [ws.id, want])).rows) docs[r.key] = { v: r.version, d: r.data };
    return json({ user: { id: user.id, name: user.name, email: user.email }, role: ws.role, twoStep: !!user.twoFactorEnabled, docs });
  }

  const key = path.startsWith('/api/data/') ? decodeURIComponent(path.slice(10)) : '';
  if (!KEYS.has(key)) return fail(404, 'NOT_FOUND', 'There is nothing here.');
  if (request.method !== 'PUT') return fail(405, 'METHOD', 'Not allowed.');
  // Only this site's own pages may save: a form on another site cannot send JSON with a matching origin.
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== (request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host)) return fail(403, 'ORIGIN', 'Not allowed.');
  if (!/^application\/json\b/.test(request.headers.get('content-type') || '')) return fail(415, 'TYPE', 'Send JSON.');
  const text = await readBody(request); if (text == null) return fail(413, 'TOO_LARGE', 'That is too large to save.');
  let body; try { body = JSON.parse(text); } catch { return fail(400, 'JSON', 'That could not be read.'); }
  const { base, data: doc } = body || {};
  if (!Number.isInteger(base) || base < 0 || base > 2147483000 || !(doc === null || (typeof doc === 'object' && !Array.isArray(doc)))) return fail(400, 'SHAPE', 'That could not be read.');
  if (text.includes('\\u0000')) return fail(400, 'SHAPE', 'That could not be read.');

  const args = [ws.id, key, doc === null ? null : JSON.stringify(doc), user.id];
  const saved = base === 0
    ? await db.query('insert into workspace_doc (workspace_id, key, data, updated_by) values ($1, $2, $3, $4) on conflict do nothing returning version', args)
    : await db.query('update workspace_doc set data = $3, updated_by = $4, version = version + 1, updated_at = now() where workspace_id = $1 and key = $2 and version = $5 returning version', [...args, base]);
  if (saved.rows[0]) return json({ v: saved.rows[0].version });
  // Someone saved first (another device or teammate): hand back their version so the page can combine the two.
  const cur = (await db.query('select version, data from workspace_doc where workspace_id = $1 and key = $2', [ws.id, key])).rows[0];
  return json({ code: 'CONFLICT', v: cur ? cur.version : 0, d: cur ? cur.data : null }, 409);
}

export async function handle(request) {
  const url = new URL(request.url);
  let path = url.pathname;
  if (url.searchParams.has('__path')) { path = '/api/' + url.searchParams.get('__path'); url.pathname = path; url.searchParams.delete('__path'); }
  path = path.replace(/\/+$/, '');
  // Accounts need a database and email (or SIGN_IN_CODES=off, see mail.mjs). Until then the website says accounts open soon and the
  // dashboard stays an open sample, so nobody is asked for a sign-in that cannot be completed.
  const hasDb = !!(process.env.DATABASE_URL || process.env.DATABASE_URL_POOLED);
  if (!hasDb || (path !== '/api/health' && !(mailReady() || passwordOnly()))) return fail(404, 'NOT_SET_UP', 'Accounts are not switched on yet.');
  try {
    if (path === '/api/health') { await getPool().query('select 1'); return json({ ok: true, email: mailReady() }); }
    await loadSecret();
    if (path.startsWith('/api/auth/')) {
      return await getAuth().handler(url.href === request.url ? request : new Request(url, request));
    }
    if (path === '/api/data' || path.startsWith('/api/data/')) return await data(request, url, path);
    return fail(404, 'NOT_FOUND', 'There is nothing here.');
  } catch (e) {
    console.error('api error', path, e);
    return fail(500, 'SERVER', 'Something went wrong on our side. Try again in a moment.');
  }
}
