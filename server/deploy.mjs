// Runs at the end of every live build: brings the database up to date before the new version goes out.
if (process.env.VERCEL_ENV === 'production' && process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET) {
  // Table changes need the direct connection (Neon calls it DATABASE_URL_UNPOOLED).
  delete process.env.DATABASE_URL_POOLED;
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  const { migrate } = await import('./migrate.mjs'); const { closePool } = await import('./db.mjs');
  await migrate(); await closePool(); console.log('Database is up to date');
} else console.log('No live database and secret yet: skipped table updates');
