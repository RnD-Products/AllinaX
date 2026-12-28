// Creates or updates the tables. Safe to run again: it only adds what is missing.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getMigrations } from 'better-auth/db/migration';
import { getAuth } from './auth.mjs';
import { getPool, closePool } from './db.mjs';
import { loadSecret } from './secret.mjs';

export async function migrate() {
  await loadSecret();
  const { runMigrations } = await getMigrations(getAuth().options);
  await runMigrations();
  await getPool().query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await migrate(); await closePool(); console.log('Database is up to date');
}
