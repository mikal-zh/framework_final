import { INestApplication } from '@nestjs/common';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createTestApp,
  registerAndLogin,
  resetDatabase,
  TEST_PASSWORD,
} from './utils';

describe('Complete user flow', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  it('register → login → category → public task → upload → read → toggle → shared read-only', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/api/auth/register')
      .send({
        email: 'alice@test.local',
        password: TEST_PASSWORD,
        name: 'Alice',
      })
      .expect(201);
    const login = await request(server)
      .post('/api/auth/login')
      .send({ email: 'alice@test.local', password: TEST_PASSWORD })
      .expect(200);
    const auth = `Bearer ${login.body.accessToken}`;

    const category = await request(server)
      .post('/api/categories')
      .set('Authorization', auth)
      .send({ name: 'Work' })
      .expect(201);

    const task = await request(server)
      .post('/api/tasks')
      .set('Authorization', auth)
      .send({
        title: 'Prepare slides',
        categoryId: category.body.id,
        isPublic: true,
      })
      .expect(201);

    await request(server)
      .post(`/api/tasks/${task.body.id}/attachments`)
      .set('Authorization', auth)
      .attach('file', join(__dirname, 'fixtures', 'sample.png'))
      .expect(201);

    const details = await request(server)
      .get(`/api/tasks/${task.body.id}`)
      .set('Authorization', auth)
      .expect(200);
    expect(details.body.category.name).toBe('Work');
    expect(details.body.attachments).toHaveLength(1);

    const toggled = await request(server)
      .patch(`/api/tasks/${task.body.id}/toggle`)
      .set('Authorization', auth)
      .expect(200);
    expect(toggled.body.isCompleted).toBe(true);

    const bob = await registerAndLogin(app, 'Bob');
    const bobAuth = `Bearer ${bob.accessToken}`;
    const shared = await request(server)
      .get(`/api/users/${login.body.user.id}/tasks`)
      .set('Authorization', bobAuth)
      .expect(200);
    expect(shared.body.data[0].title).toBe('Prepare slides');

    await request(server)
      .patch(`/api/tasks/${task.body.id}`)
      .set('Authorization', bobAuth)
      .send({ title: 'Hacked' })
      .expect(403);
  });
});
