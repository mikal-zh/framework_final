import { config } from 'dotenv';
import { execSync } from 'node:child_process';

/** Loads .env.test and applies the migrations to the test database. */
export default function globalSetup() {
  config({ path: '.env.test', override: true, quiet: true });
  execSync('pnpm prisma migrate deploy', { stdio: 'ignore', env: process.env });
}
