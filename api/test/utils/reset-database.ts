import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaService } from '../../src/prisma/prisma.service';

const MIGRATIONS_TABLE = '_prisma_migrations';

/**
 * Empties every table of the test database and deletes the uploaded test files,
 * so each test starts from a clean and isolated state.
 *
 * @param prisma - Prisma client connected to the test database.
 */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> ${MIGRATIONS_TABLE}
  `;
  const quotedTableNames = tables
    .map((table) => `"public"."${table.tablename}"`)
    .join(', ');
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${quotedTableNames} RESTART IDENTITY CASCADE`,
  );
  await rm(resolve(process.env.UPLOAD_DIR ?? 'uploads-test'), {
    recursive: true,
    force: true,
  });
}
