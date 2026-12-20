import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, registerAndLogin, resetDatabase } from './utils';

describe('Tasks', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let aliceToken: string;
  let aliceId: string;
  let bobToken: string;
  let bobId: string;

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
    bobId = bob.user.id;
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  function createTask(token: string, body: object) {
    return request(app.getHttpServer())
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  }

  function listTasks(token: string, query: Record<string, string | number>) {
    return request(app.getHttpServer())
      .get('/api/tasks')
      .query(query)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  }

  describe('POST /api/tasks', () => {
    it('creates a task with all fields', async () => {
      const category = await prisma.category.create({
        data: { name: 'Work', userId: aliceId },
      });

      const response = await createTask(aliceToken, {
        title: 'Write report',
        description: 'Quarterly numbers',
        priority: 'HIGH',
        dueDate: '2030-01-15',
        categoryId: category.id,
        isPublic: true,
      }).expect(201);

      expect(response.body).toMatchObject({
        title: 'Write report',
        priority: 'HIGH',
        isCompleted: false,
        isPublic: true,
        dueDate: '2030-01-15T00:00:00.000Z',
        category: { id: category.id, name: 'Work' },
        attachments: [],
      });
    });

    it('uses MEDIUM priority and private by default', async () => {
      const response = await createTask(aliceToken, { title: 'Simple' }).expect(
        201,
      );

      expect(response.body).toMatchObject({
        priority: 'MEDIUM',
        isPublic: false,
        dueDate: null,
      });
    });

    it('rejects a missing title with 400', async () => {
      await createTask(aliceToken, { priority: 'LOW' }).expect(400);
    });

    it('rejects an invalid priority with 400', async () => {
      await createTask(aliceToken, {
        title: 'Task',
        priority: 'URGENT',
      }).expect(400);
    });

    it("rejects another user's category with 404", async () => {
      const bobCategory = await prisma.category.create({
        data: { name: 'Bob', userId: bobId },
      });

      await createTask(aliceToken, {
        title: 'Task',
        categoryId: bobCategory.id,
      }).expect(404);
    });

    it('returns 401 without a token', async () => {
      await request(app.getHttpServer())
        .post('/api/tasks')
        .send({ title: 'Task' })
        .expect(401);
    });
  });

  describe('GET /api/tasks/:id', () => {
    it('returns my task', async () => {
      const created = await createTask(aliceToken, { title: 'Mine' });

      const response = await request(app.getHttpServer())
        .get(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      expect(response.body).toMatchObject({
        title: 'Mine',
        user: { id: aliceId, name: 'Alice' },
      });
    });

    it('returns 404 for a task that does not exist', async () => {
      await request(app.getHttpServer())
        .get(`/api/tasks/${randomUUID()}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(404);
    });

    it('returns 400 for an id that is not a UUID', async () => {
      await request(app.getHttpServer())
        .get('/api/tasks/123')
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(400);
    });

    it("returns 403 for another user's private task", async () => {
      const bobTask = await createTask(bobToken, { title: 'Secret' });

      await request(app.getHttpServer())
        .get(`/api/tasks/${bobTask.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(403);
    });

    it("returns another user's public task", async () => {
      const bobTask = await createTask(bobToken, {
        title: 'Shared',
        isPublic: true,
      });

      const response = await request(app.getHttpServer())
        .get(`/api/tasks/${bobTask.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      expect(response.body.user.name).toBe('Bob');
    });
  });

  describe('GET /api/tasks', () => {
    beforeEach(async () => {
      const work = await prisma.category.create({
        data: { name: 'Work', userId: aliceId },
      });
      await prisma.task.createMany({
        data: [
          {
            title: 'Write REPORT',
            priority: 'HIGH',
            categoryId: work.id,
            dueDate: new Date('2030-01-10'),
            userId: aliceId,
          },
          {
            title: 'Read report',
            priority: 'LOW',
            isCompleted: true,
            dueDate: new Date('2030-01-20'),
            userId: aliceId,
          },
          {
            title: 'Buy milk',
            priority: 'MEDIUM',
            dueDate: new Date('2030-02-01'),
            userId: aliceId,
          },
          { title: 'No due date', priority: 'LOW', userId: aliceId },
          { title: 'Bob report', priority: 'HIGH', userId: bobId },
        ],
      });
    });

    it('returns only my tasks, sorted by due date, with pagination metadata', async () => {
      const response = await listTasks(aliceToken, {});

      expect(response.body.data.map((task) => task.title)).toEqual([
        'Write REPORT',
        'Read report',
        'Buy milk',
        'No due date',
      ]);
      expect(response.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 4,
        totalPages: 1,
      });
    });

    it('paginates', async () => {
      const response = await listTasks(aliceToken, { page: 2, limit: 3 });

      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta).toMatchObject({ page: 2, totalPages: 2 });
    });

    it('rejects a page size above the maximum with 400', async () => {
      await request(app.getHttpServer())
        .get('/api/tasks')
        .query({ limit: 500 })
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(400);
    });

    it('searches the title without caring about case', async () => {
      const response = await listTasks(aliceToken, { search: 'report' });

      expect(response.body.data.map((task) => task.title)).toEqual([
        'Write REPORT',
        'Read report',
      ]);
    });

    it('filters by priority', async () => {
      const response = await listTasks(aliceToken, { priority: 'LOW' });

      expect(response.body.meta.total).toBe(2);
    });

    it('filters by category', async () => {
      const work = await prisma.category.findFirstOrThrow({
        where: { userId: aliceId },
      });

      const response = await listTasks(aliceToken, { categoryId: work.id });

      expect(response.body.data[0].title).toBe('Write REPORT');
      expect(response.body.meta.total).toBe(1);
    });

    it('filters by status', async () => {
      const done = await listTasks(aliceToken, { status: 'done' });
      const todo = await listTasks(aliceToken, { status: 'todo' });

      expect(done.body.meta.total).toBe(1);
      expect(todo.body.meta.total).toBe(3);
    });

    it('filters by due date range, both ends included', async () => {
      const response = await listTasks(aliceToken, {
        dueFrom: '2030-01-10',
        dueTo: '2030-01-20',
      });

      expect(response.body.data.map((task) => task.title)).toEqual([
        'Write REPORT',
        'Read report',
      ]);
    });
  });

  describe('PATCH /api/tasks/:id', () => {
    it('updates my task', async () => {
      const created = await createTask(aliceToken, {
        title: 'Old',
        dueDate: '2030-01-01',
      });

      const response = await request(app.getHttpServer())
        .patch(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ title: 'New', priority: 'HIGH', dueDate: null })
        .expect(200);

      expect(response.body).toMatchObject({
        title: 'New',
        priority: 'HIGH',
        dueDate: null,
      });
    });

    it('moves my task to one of my categories', async () => {
      const created = await createTask(aliceToken, { title: 'Task' });
      const category = await prisma.category.create({
        data: { name: 'Home', userId: aliceId },
      });

      const response = await request(app.getHttpServer())
        .patch(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ categoryId: category.id })
        .expect(200);

      expect(response.body.category.name).toBe('Home');
    });

    it('returns 403 when updating as non-owner', async () => {
      const created = await createTask(aliceToken, { title: 'Mine' });

      await request(app.getHttpServer())
        .patch(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ title: 'Hacked' })
        .expect(403);
    });

    it("returns 403 when updating another user's public task", async () => {
      const created = await createTask(aliceToken, {
        title: 'Public',
        isPublic: true,
      });

      await request(app.getHttpServer())
        .patch(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ title: 'Hacked' })
        .expect(403);
    });
  });

  describe('PATCH /api/tasks/:id/toggle', () => {
    it('marks the task as done, then as not done', async () => {
      const created = await createTask(aliceToken, { title: 'Task' });
      const url = `/api/tasks/${created.body.id}/toggle`;

      const first = await request(app.getHttpServer())
        .patch(url)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);
      const second = await request(app.getHttpServer())
        .patch(url)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      expect(first.body.isCompleted).toBe(true);
      expect(second.body.isCompleted).toBe(false);
    });

    it('returns 403 for a non-owner', async () => {
      const created = await createTask(aliceToken, { title: 'Task' });

      await request(app.getHttpServer())
        .patch(`/api/tasks/${created.body.id}/toggle`)
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(403);
    });
  });

  describe('DELETE /api/tasks/:id', () => {
    it('deletes my task', async () => {
      const created = await createTask(aliceToken, { title: 'Task' });

      await request(app.getHttpServer())
        .delete(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200, { deleted: true });

      await request(app.getHttpServer())
        .get(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(404);
    });

    it('returns 403 for a non-owner', async () => {
      const created = await createTask(aliceToken, { title: 'Task' });

      await request(app.getHttpServer())
        .delete(`/api/tasks/${created.body.id}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(403);
    });
  });
});
