import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { mkdir, rm } from 'node:fs/promises';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { MailService } from '../src/mail/mail.service';
import { PrismaService } from '../src/prisma/prisma.service';

export const TEST_PASSWORD = 'Password123!';

/** Builds the real application with the same setup as main.ts, with a fake MailService. */
export async function createTestApp() {
  const mailMock = { send: jest.fn() };
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(MailService)
    .useValue(mailMock)
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  return { app, prisma: app.get(PrismaService), mailMock };
}

/** Deletes every row (children first) and every uploaded file, so each test starts clean. */
export async function resetDatabase(prisma: PrismaService) {
  await prisma.attachment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const uploadDir = process.env.UPLOAD_DIR ?? 'uploads-test';
  await rm(uploadDir, { recursive: true, force: true });
  await mkdir(uploadDir, { recursive: true });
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
