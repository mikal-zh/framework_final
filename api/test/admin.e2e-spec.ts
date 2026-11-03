import { Product, Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  bearer,
  createUserAndLogin,
  LoggedInUser,
  TEST_PASSWORD,
} from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { addToCart, createCategory, createProduct } from './utils/factories';
import { resetDatabase } from './utils/reset-database';

describe('Admin (e2e)', () => {
  let context: TestContext;
  let admin: LoggedInUser;
  let seller: LoggedInUser;
  let customer: LoggedInUser;
  let product: Product;

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    admin = await createUserAndLogin(context, Role.ADMIN);
    seller = await createUserAndLogin(context, Role.SELLER, {
      storeName: 'Gadget Planet',
    });
    customer = await createUserAndLogin(context, Role.CUSTOMER, {
      fullName: 'Diana Prince',
    });
    const category = await createCategory(context.prisma);
    product = await createProduct(context.prisma, seller.user.id, category.id);
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());
  const suspend = (userId: string, isSuspended = true) =>
    http()
      .patch(`/api/admin/users/${userId}/suspend`)
      .set('Authorization', bearer(admin.accessToken))
      .send({ isSuspended });

  describe('GET /api/admin/users', () => {
    it('lists users without password hashes', async () => {
      const response = await http()
        .get('/api/admin/users')
        .set('Authorization', bearer(admin.accessToken))
        .expect(200);

      expect(response.body.meta.totalItems).toBe(3);
      expect(response.body.data[0]).not.toHaveProperty('passwordHash');
    });

    it('filters by role and searches by name or store', async () => {
      const bySeller = await http()
        .get('/api/admin/users')
        .query({ role: 'SELLER' })
        .set('Authorization', bearer(admin.accessToken))
        .expect(200);
      const byStore = await http()
        .get('/api/admin/users')
        .query({ search: 'gadget' })
        .set('Authorization', bearer(admin.accessToken))
        .expect(200);
      const byName = await http()
        .get('/api/admin/users')
        .query({ search: 'diana' })
        .set('Authorization', bearer(admin.accessToken))
        .expect(200);

      expect(bySeller.body.data).toHaveLength(1);
      expect(byStore.body.data[0].id).toBe(seller.user.id);
      expect(byName.body.data[0].id).toBe(customer.user.id);
    });

    it('returns 403 for a seller', async () => {
      await http()
        .get('/api/admin/users')
        .set('Authorization', bearer(seller.accessToken))
        .expect(403);
    });
  });

  describe('PATCH /api/admin/users/:id/suspend', () => {
    it('locks a suspended user out everywhere', async () => {
      const response = await suspend(customer.user.id).expect(200);
      expect(response.body.isSuspended).toBe(true);

      await http()
        .post('/api/auth/login')
        .send({ email: customer.user.email, password: TEST_PASSWORD })
        .expect(403);
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', customer.refreshCookie)
        .expect(401);
      await http()
        .get('/api/auth/me')
        .set('Authorization', bearer(customer.accessToken))
        .expect(403);
    });

    it('hides the products of a suspended seller', async () => {
      await addToCart(context.prisma, customer.user.id, product.id, 1);

      await suspend(seller.user.id).expect(200);

      const catalogue = await http().get('/api/products').expect(200);
      expect(catalogue.body.data).toHaveLength(0);
      await http().get(`/api/products/${product.id}`).expect(404);
      await http()
        .post('/api/cart/items')
        .set('Authorization', bearer(customer.accessToken))
        .send({ productId: product.id, quantity: 1 })
        .expect(404);
      await http()
        .post('/api/orders/checkout')
        .set('Authorization', bearer(customer.accessToken))
        .send({
          shippingAddress: {
            recipientName: 'Diana',
            street: '1 Main St',
            city: 'Surabaya',
            postalCode: '60111',
            phone: '+62 811 111 111',
          },
        })
        .expect(409);
    });

    it('reactivates a user', async () => {
      await suspend(customer.user.id).expect(200);

      const response = await suspend(customer.user.id, false).expect(200);

      expect(response.body.isSuspended).toBe(false);
      await http()
        .post('/api/auth/login')
        .send({ email: customer.user.email, password: TEST_PASSWORD })
        .expect(200);
    });

    it('refuses to let an admin suspend their own account', async () => {
      await suspend(admin.user.id).expect(400);
    });

    it('returns 404 for an unknown user', async () => {
      await suspend(randomUUID()).expect(404);
    });

    it('returns 403 for a customer', async () => {
      await http()
        .patch(`/api/admin/users/${seller.user.id}/suspend`)
        .set('Authorization', bearer(customer.accessToken))
        .send({ isSuspended: true })
        .expect(403);
    });
  });
});
