import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

export interface TestContext {
  app: INestApplication<App>;
  prisma: PrismaService;
}

/**
 * Builds the real application (same modules, same `configureApp`) on top of the test database.
 *
 * @returns The started Nest application and its Prisma client.
 */
export async function createTestApp(): Promise<TestContext> {
  const testingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = testingModule.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();

  return { app, prisma: app.get(PrismaService) };
}
