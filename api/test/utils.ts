import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

export const TEST_PASSWORD = 'Password123!';

/** Builds the real application with the same setup as main.ts. */
export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  return { app, prisma: app.get(PrismaService) };
}

/** Deletes every row, children first, so each test starts from an empty database. */
export async function resetDatabase(prisma: PrismaService) {
  await prisma.attachment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

/** Registers `<name>@test.local`, logs in and returns the user with its tokens. */
export async function registerAndLogin(
  app: INestApplication<App>,
  name: string,
) {
  const email = `${name.toLowerCase()}@test.local`;
  await request(app.getHttpServer())
    .post('/api/auth/register')
    .send({ email, password: TEST_PASSWORD, name })
    .expect(201);

  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password: TEST_PASSWORD })
    .expect(200);

  return response.body as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string; name: string };
  };
}
