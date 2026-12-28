// The whole product on this computer: website at /, dashboard at /app/, API at /api/, emails at /dev/mail.
//   npm run dev   then open http://localhost:5175      (data is kept in .data/, which is never uploaded)
import http from 'node:http';
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

export async function start({ port = 5175, dbPort = 5433, dir = path.join(ROOT, '.data') } = {}) {
  await mkdir(dir, { recursive: true });
  const cfg = path.join(dir, 'local.json');
  if (!existsSync(cfg)) await writeFile(cfg, JSON.stringify({ password: randomBytes(18).toString('hex'), secret: randomBytes(32).toString('hex') }), { mode: 0o600 });
  const { password, secret } = JSON.parse(await readFile(cfg, 'utf8'));
  const db = new EmbeddedPostgres({ databaseDir: path.join(dir, 'db'), user: 'allinax', password, port: dbPort, persistent: true, onLog: () => {}, onError: (e) => e && console.error(String(e)), postgresFlags: ['-c', 'listen_addresses=127.0.0.1'], initdbFlags: ['--encoding=UTF8', '--locale=C'] });
  const fresh = !existsSync(path.join(dir, 'db', 'PG_VERSION'));
  if (fresh) await db.initialise();
  await db.start();
  if (fresh) await db.createDatabase('allinax');
  process.env.DATABASE_URL = `postgres://allinax:${password}@127.0.0.1:${dbPort}/allinax`;
  process.env.BETTER_AUTH_SECRET ||= secret;
  const { migrate } = await import('./migrate.mjs'); await migrate();
  const { handle } = await import('./handler.mjs');
  const { outbox } = await import('./mail.mjs');
  const { closePool } = await import('./db.mjs');
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);
      if (url.pathname.startsWith('/api/')) {
        const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (k !== 'x-forwarded-for') headers.set(k, Array.isArray(v) ? v.join(', ') : v);
        headers.set('x-forwarded-for', '127.0.0.1');
        const chunks = []; for await (const c of req) chunks.push(c);
        const out = await handle(new Request(url, { method: req.method, headers, body: /^(GET|HEAD)$/.test(req.method) ? undefined : Buffer.concat(chunks) }));
        res.statusCode = out.status; out.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
        const cookies = out.headers.getSetCookie(); if (cookies.length) res.setHeader('set-cookie', cookies);
        return res.end(Buffer.from(await out.arrayBuffer()));
      }
      if (url.pathname === '/dev/mail') {
        res.setHeader('content-type', TYPES['.html']); res.setHeader('cache-control', 'no-store');
        return res.end(`<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="4"><title>Local emails</title><body style="font:16px/1.5 system-ui;max-width:640px;margin:40px auto;padding:0 20px"><h1>Local emails</h1><p>Emails the app would send. Nothing leaves this computer.</p>${outbox.map((m) => `<section style="border-top:1px solid #ddd;padding:16px 0"><small>${esc(m.at.slice(11, 19))} · to ${esc(m.to)}</small><h2 style="margin:4px 0">${esc(m.heading)}</h2><p>${esc(m.text)}</p>${m.code ? `<p style="font-size:32px;letter-spacing:6px"><b>${esc(m.code)}</b></p>` : ''}</section>`).join('') || '<p>No emails yet.</p>'}`);
      }
      if (url.pathname === '/app') { res.writeHead(302, { location: '/app/' }); return res.end(); }
      const p = decodeURIComponent(url.pathname), inApp = p.startsWith('/app/'), base = path.join(ROOT, inApp ? 'app' : 'site');
      let file = path.join(base, inApp ? p.slice(5) : p); if (p.endsWith('/')) file = path.join(file, 'index.html');
      let ok = file.startsWith(base + path.sep) && await stat(file).then((s) => s.isFile(), () => false);
      if (!ok) { file = path.join(ROOT, 'site', '404.html'); res.statusCode = 404; }
      res.setHeader('content-type', TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'); res.setHeader('cache-control', 'no-cache');
      res.end(await readFile(file));
    } catch (e) { console.error(e); res.statusCode = 500; res.end('Server error'); }
  });
  await new Promise((r, j) => { server.once('error', j); server.listen(port, 'localhost', r); });
  return { url: `http://localhost:${port}`, outbox, stop: async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); await closePool(); await db.stop(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = await start();
  console.log(`AllinaX is running at ${app.url}  (dashboard ${app.url}/app/, emails ${app.url}/dev/mail)`);
  let ending = false; const end = async () => { if (ending) return; ending = true; await app.stop().catch(() => {}); process.exit(0); };
  process.on('SIGINT', end); process.on('SIGTERM', end); process.on('SIGHUP', end);
}
