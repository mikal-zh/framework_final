import { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { createCategory, createProduct } from './utils/factories';
import { resetDatabase } from './utils/reset-database';

describe('Categories (e2e)', () => {
  let context: TestContext;
  let admin: LoggedInUser;
  let seller: LoggedInUser;

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    admin = await createUserAndLogin(context, Role.ADMIN);
    seller = await createUserAndLogin(context, Role.SELLER);
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());

  describe('GET /api/categories', () => {
    it('is public and sorted by name', async () => {
      await createCategory(context.prisma, 'Toys');
      await createCategory(context.prisma, 'Books');

      const response = await http().get('/api/categories').expect(200);

      expect(
        response.body.map((category: { name: string }) => category.name),
      ).toEqual(['Books', 'Toys']);
    });
  });

  describe('POST /api/categories', () => {
    it('lets an admin create a category with a generated slug', async () => {
      const response = await http()
        .post('/api/categories')
        .set('Authorization', bearer(admin.accessToken))
        .send({ name: '  Home & Garden ' })
        .expect(201);

      expect(response.body).toMatchObject({
        name: 'Home & Garden',
        slug: 'home-garden',
      });
    });

    it('returns 401 without token', async () => {
      await http().post('/api/categories').send({ name: 'Sports' }).expect(401);
    });

    it('returns 403 for a seller', async () => {
      await http()
        .post('/api/categories')
        .set('Authorization', bearer(seller.accessToken))
        .send({ name: 'Sports' })
        .expect(403);
    });

    it('returns 409 for a duplicate name', async () => {
      await createCategory(context.prisma, 'Sports');

      await http()
        .post('/api/categories')
        .set('Authorization', bearer(admin.accessToken))
        .send({ name: 'Sports' })
        .expect(409);
    });

    it('returns 400 for an empty name', async () => {
      await http()
        .post('/api/categories')
        .set('Authorization', bearer(admin.accessToken))
        .send({ name: '   ' })
        .expect(400);
    });
  });

  describe('PATCH /api/categories/:id', () => {
    it('renames a category', async () => {
      const category = await createCategory(context.prisma, 'Sport');

      const response = await http()
        .patch(`/api/categories/${category.id}`)
        .set('Authorization', bearer(admin.accessToken))
        .send({ name: 'Sports' })
        .expect(200);

      expect(response.body.slug).toBe('sports');
    });

    it('returns 404 for an unknown category', async () => {
      await http()
        .patch(`/api/categories/${randomUUID()}`)
        .set('Authorization', bearer(admin.accessToken))
        .send({ name: 'Sports' })
        .expect(404);
    });

    it('returns 400 for a malformed id', async () => {
      await http()
        .patch('/api/categories/not-a-uuid')
        .set('Authorization', bearer(admin.accessToken))
        .send({ name: 'Sports' })
        .expect(400);
    });
  });

  describe('DELETE /api/categories/:id', () => {
    it('deletes an unused category', async () => {
      const category = await createCategory(context.prisma);

      await http()
        .delete(`/api/categories/${category.id}`)
        .set('Authorization', bearer(admin.accessToken))
        .expect(200);

      expect(
        await context.prisma.category.findUnique({
          where: { id: category.id },
        }),
      ).toBeNull();
    });

    it('returns 409 when products (even archived) use the category', async () => {
      const category = await createCategory(context.prisma);
      await createProduct(context.prisma, seller.user.id, category.id, {
        isArchived: true,
      });

      await http()
        .delete(`/api/categories/${category.id}`)
        .set('Authorization', bearer(admin.accessToken))
        .expect(409);
    });

    it('returns 404 for an unknown category', async () => {
      await http()
        .delete(`/api/categories/${randomUUID()}`)
        .set('Authorization', bearer(admin.accessToken))
        .expect(404);
    });
  });
});
