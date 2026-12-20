import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, registerAndLogin, resetDatabase } from './utils';

describe('Categories', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let aliceToken: string;
  let aliceId: string;
  let bobToken: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    const alice = await registerAndLogin(app, 'Alice');
    const bob = await registerAndLogin(app, 'Bob');
    aliceToken = alice.accessToken;
    aliceId = alice.user.id;
    bobToken = bob.accessToken;
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  function createCategory(token: string, name: string) {
    return request(app.getHttpServer())
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name });
  }

  describe('POST /api/categories', () => {
    it('creates a category', async () => {
      const response = await createCategory(aliceToken, ' Work ').expect(201);

      expect(response.body).toMatchObject({ name: 'Work', userId: aliceId });
    });

    it('rejects an empty name with 400', async () => {
      await createCategory(aliceToken, '').expect(400);
    });

    it('rejects a duplicate name with 409', async () => {
      await createCategory(aliceToken, 'Work').expect(201);

      await createCategory(aliceToken, 'Work').expect(409);
    });

    it('lets two users use the same name', async () => {
      await createCategory(aliceToken, 'Work').expect(201);

      await createCategory(bobToken, 'Work').expect(201);
    });

    it('returns 401 without a token', async () => {
      await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Work' })
        .expect(401);
    });
  });

  describe('GET /api/categories', () => {
    it('lists only my categories, sorted by name, with a task count', async () => {
      await createCategory(aliceToken, 'Work');
      await createCategory(aliceToken, 'Home');
      await createCategory(bobToken, 'Bob category');

      const response = await request(app.getHttpServer())
        .get('/api/categories')
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      expect(response.body.map((category) => category.name)).toEqual([
        'Home',
        'Work',
      ]);
      expect(response.body[0]._count.tasks).toBe(0);
    });
  });

  describe('PATCH /api/categories/:id', () => {
    it('renames my category', async () => {
      const created = await createCategory(aliceToken, 'Work');

      const response = await request(app.getHttpServer())
        .patch(`/api/categories/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'Office' })
        .expect(200);

      expect(response.body.name).toBe('Office');
    });

    it("returns 404 for another user's category", async () => {
      const created = await createCategory(bobToken, 'Work');

      await request(app.getHttpServer())
        .patch(`/api/categories/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'Mine now' })
        .expect(404);
    });

    it('returns 404 for a category that does not exist', async () => {
      await request(app.getHttpServer())
        .patch(`/api/categories/${randomUUID()}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'Office' })
        .expect(404);
    });
  });

  describe('DELETE /api/categories/:id', () => {
    it('deletes my category and keeps its tasks without a category', async () => {
      const created = await createCategory(aliceToken, 'Work');
      const task = await prisma.task.create({
        data: {
          title: 'Linked task',
          userId: aliceId,
          categoryId: created.body.id,
        },
      });

      await request(app.getHttpServer())
        .delete(`/api/categories/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      const taskAfter = await prisma.task.findUnique({
        where: { id: task.id },
      });
      expect(taskAfter?.categoryId).toBeNull();
    });

    it("returns 404 for another user's category", async () => {
      const created = await createCategory(bobToken, 'Work');

      await request(app.getHttpServer())
        .delete(`/api/categories/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(404);
    });
  });
});
