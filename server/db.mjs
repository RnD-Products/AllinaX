// One Postgres pool per server instance. DATABASE_URL_POOLED is preferred for requests, DATABASE_URL for migrations.
import pg from 'pg';

let pool;
export function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set');
    pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 5000 });
    pool.on('error', (e) => console.error('database connection lost:', e.message));
    if (process.env.VERCEL) import('@vercel/functions').then((m) => m.attachDatabasePool(pool)).catch(() => {});
  }
  return pool;
}
export async function closePool() { if (pool) { const p = pool; pool = null; await p.end(); } }
