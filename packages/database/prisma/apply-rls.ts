import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

/**
 * Applies RLS policies using psql for reliable multi-statement SQL
 * (PL/pgSQL function bodies break naive statement splitting).
 */
function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }
  const sqlPath = join(__dirname, 'rls.sql');
  execFileSync('psql', [databaseUrl, '-v', 'ON_ERROR_STOP=1', '-f', sqlPath], {
    stdio: 'inherit',
  });
  console.log('RLS policies applied');
}

main();
