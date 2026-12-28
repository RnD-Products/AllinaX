// The key that signs sign-ins. BETTER_AUTH_SECRET is used when it is set. Otherwise the server makes one the first
// time, keeps it in the database, and every copy of the server uses that same one. It is never logged or sent out.
import { randomBytes } from 'node:crypto';
import { getPool } from './db.mjs';

let made;
export const secret = () => process.env.BETTER_AUTH_SECRET || made;
export async function loadSecret() {
  if (secret()) return;
  const db = getPool();
  await db.query('create table if not exists server_secret (name text primary key, value text not null, created_at timestamptz not null default now())');
  await db.query("insert into server_secret (name, value) values ('sign-in', $1) on conflict do nothing", [randomBytes(48).toString('base64')]);
  made = (await db.query("select value from server_secret where name = 'sign-in'")).rows[0].value;
}
export function forgetSecret() { made = undefined; }
