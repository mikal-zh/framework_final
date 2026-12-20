import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, registerAndLogin, resetDatabase } from './utils';

describe('Users', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let aliceToken: string;
  let bobId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    const alice = await registerAndLogin(app, 'Alice');
    const bob = await registerAndLogin(app, 'Bob');
    await registerAndLogin(app, 'Charlie');
    aliceToken = alice.accessToken;
    bobId = bob.user.id;
    await prisma.task.createMany({
      data: [
        { title: 'Bob public 1', isPublic: true, userId: bobId },
        { title: 'Bob public 2', isPublic: true, userId: bobId },
        { title: 'Bob private', isPublic: false, userId: bobId },
      ],
    });
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  function get(url: string, query: Record<string, string | number> = {}) {
    return request(app.getHttpServer())
      .get(url)
      .query(query)
      .set('Authorization', `Bearer ${aliceToken}`);
  }

  describe('GET /api/users', () => {
    it('lists the other users with their public task count, never their email', async () => {
      const response = await get('/api/users').expect(200);

      expect(response.body.data).toEqual([
        { id: bobId, name: 'Bob', _count: { tasks: 2 } },
        { id: expect.any(String), name: 'Charlie', _count: { tasks: 0 } },
      ]);
      expect(JSON.stringify(response.body)).not.toMatch(/email|passwordHash/);
    });

    it('searches by name', async () => {
      const response = await get('/api/users', { search: 'bo' }).expect(200);

      expect(response.body.data.map((user) => user.name)).toEqual(['Bob']);
    });

    it('searches by email', async () => {
      const response = await get('/api/users', {
        search: 'charlie@test',
      }).expect(200);

      expect(response.body.data.map((user) => user.name)).toEqual(['Charlie']);
    });

    it('paginates', async () => {
      const response = await get('/api/users', { limit: 1, page: 2 }).expect(
        200,
      );

      expect(response.body.data[0].name).toBe('Charlie');
      expect(response.body.meta).toEqual({
        page: 2,
        limit: 1,
        total: 2,
        totalPages: 2,
      });
    });

    it('returns 401 without a token', async () => {
      await request(app.getHttpServer()).get('/api/users').expect(401);
    });
  });

  describe('GET /api/users/:id', () => {
    it('returns the name of a user', async () => {
      await get(`/api/users/${bobId}`).expect(200, { id: bobId, name: 'Bob' });
    });

    it('returns 404 for a user that does not exist', async () => {
      await get(`/api/users/${randomUUID()}`).expect(404);
    });
  });

  describe('GET /api/users/:id/tasks', () => {
    it('lists only the public tasks', async () => {
      const response = await get(`/api/users/${bobId}/tasks`).expect(200);

      const titles = response.body.data.map((task) => task.title);
      expect(titles).toHaveLength(2);
      expect(titles).not.toContain('Bob private');
    });

    it('returns 404 for a user that does not exist', async () => {
      await get(`/api/users/${randomUUID()}/tasks`).expect(404);
    });
  });
});
