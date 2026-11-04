import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config } from 'dotenv';

const API_ROOT = resolve(__dirname, '../..');
const TEST_DATABASE_NAME = 'shopdesk_test';

/**
 * Runs once before the whole E2E suite: loads `.env.test` and applies the migrations to the test database.
 * Tables are emptied before each test by `resetDatabase`, so no destructive reset is needed here.
 * It loads the env file itself because Jest runs `globalSetup` before `setupFiles`.
 * The database name check guarantees the tests never touch the development database.
 */
export default function globalSetup(): void {
  config({ path: resolve(API_ROOT, '.env.test'), override: true, quiet: true });
  const databaseUrl = process.env.DATABASE_URL ?? '';
  if (!databaseUrl.includes(TEST_DATABASE_NAME)) {
    throw new Error(
      `Refusing to run E2E tests against a non-test database: ${databaseUrl || '(empty)'}`,
    );
  }
  try {
    execSync('pnpm prisma migrate deploy', {
      cwd: API_ROOT,
      env: process.env,
      stdio: 'pipe',
    });
  } catch {
    throw new Error(
      'Cannot prepare the test database on localhost:5433. Is `docker compose up -d` running at the repository root?',
    );
  }
}
