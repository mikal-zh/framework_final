import { Product, Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { createCategory, createProduct } from './utils/factories';
import { resetDatabase } from './utils/reset-database';

describe('Cart (e2e)', () => {
  let context: TestContext;
  let customer: LoggedInUser;
  let seller: LoggedInUser;
  let keyboard: Product;
  let mouse: Product;

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    customer = await createUserAndLogin(context, Role.CUSTOMER);
    seller = await createUserAndLogin(context, Role.SELLER);
    const category = await createCategory(context.prisma);
    keyboard = await createProduct(
      context.prisma,
      seller.user.id,
      category.id,
      {
        name: 'Keyboard',
        priceInCents: 5000,
        stockQuantity: 5,
      },
    );
    mouse = await createProduct(context.prisma, seller.user.id, category.id, {
      name: 'Mouse',
      priceInCents: 1500,
      stockQuantity: 10,
    });
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());
  const addItem = (productId: string, quantity: number) =>
    http()
      .post('/api/cart/items')
      .set('Authorization', bearer(customer.accessToken))
      .send({ productId, quantity });

  describe('GET /api/cart', () => {
    it('creates an empty cart on first access', async () => {
      const response = await http()
        .get('/api/cart')
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body).toMatchObject({
        items: [],
        itemCount: 0,
        totalInCents: 0,
      });
    });

    it('returns 403 for a seller', async () => {
      await http()
        .get('/api/cart')
        .set('Authorization', bearer(seller.accessToken))
        .expect(403);
    });

    it('returns 401 without token', async () => {
      await http().get('/api/cart').expect(401);
    });
  });

  describe('POST /api/cart/items', () => {
    it('adds a product and computes the totals', async () => {
      await addItem(keyboard.id, 2).expect(201);
      const response = await addItem(mouse.id, 1).expect(201);

      expect(response.body.itemCount).toBe(3);
      expect(response.body.totalInCents).toBe(2 * 5000 + 1500);
      expect(response.body.items[0]).toMatchObject({
        quantity: 2,
        lineTotalInCents: 10000,
        isAvailable: true,
        product: { id: keyboard.id },
      });
    });

    it('adds up the quantities when the product is already in the cart', async () => {
      await addItem(keyboard.id, 2).expect(201);
      const response = await addItem(keyboard.id, 3).expect(201);

      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].quantity).toBe(5);
    });

    it('returns 409 when the quantity exceeds the stock', async () => {
      await addItem(keyboard.id, 4).expect(201);

      await addItem(keyboard.id, 2).expect(409);
    });

    it('returns 400 for a quantity of 0', async () => {
      await addItem(keyboard.id, 0).expect(400);
    });

    it('returns 404 for an unknown product', async () => {
      await addItem(randomUUID(), 1).expect(404);
    });

    it('returns 404 for an archived product', async () => {
      await context.prisma.product.update({
        where: { id: keyboard.id },
        data: { isArchived: true },
      });

      await addItem(keyboard.id, 1).expect(404);
    });
  });

  describe('PATCH /api/cart/items/:id', () => {
    it('replaces the quantity of a line', async () => {
      const addResponse = await addItem(mouse.id, 1).expect(201);
      const cartItemId = addResponse.body.items[0].id;

      const response = await http()
        .patch(`/api/cart/items/${cartItemId}`)
        .set('Authorization', bearer(customer.accessToken))
        .send({ quantity: 4 })
        .expect(200);

      expect(response.body.items[0].quantity).toBe(4);
      expect(response.body.totalInCents).toBe(4 * 1500);
    });

    it('returns 409 when the new quantity exceeds the stock', async () => {
      const addResponse = await addItem(keyboard.id, 1).expect(201);

      await http()
        .patch(`/api/cart/items/${addResponse.body.items[0].id}`)
        .set('Authorization', bearer(customer.accessToken))
        .send({ quantity: 6 })
        .expect(409);
    });

    it("returns 404 for another customer's line", async () => {
      const addResponse = await addItem(keyboard.id, 1).expect(201);
      const otherCustomer = await createUserAndLogin(context, Role.CUSTOMER);

      await http()
        .patch(`/api/cart/items/${addResponse.body.items[0].id}`)
        .set('Authorization', bearer(otherCustomer.accessToken))
        .send({ quantity: 2 })
        .expect(404);
    });
  });

  describe('DELETE /api/cart/items/:id and DELETE /api/cart', () => {
    it('removes one line', async () => {
      await addItem(keyboard.id, 1).expect(201);
      const addResponse = await addItem(mouse.id, 1).expect(201);
      const mouseLine = addResponse.body.items.find(
        (item: { product: { id: string } }) => item.product.id === mouse.id,
      );

      const response = await http()
        .delete(`/api/cart/items/${mouseLine.id}`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].product.id).toBe(keyboard.id);
    });

    it("returns 404 when removing another customer's line", async () => {
      const addResponse = await addItem(keyboard.id, 1).expect(201);
      const otherCustomer = await createUserAndLogin(context, Role.CUSTOMER);

      await http()
        .delete(`/api/cart/items/${addResponse.body.items[0].id}`)
        .set('Authorization', bearer(otherCustomer.accessToken))
        .expect(404);
    });

    it('empties the cart', async () => {
      await addItem(keyboard.id, 1).expect(201);
      await addItem(mouse.id, 2).expect(201);

      const response = await http()
        .delete('/api/cart')
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body).toMatchObject({ items: [], totalInCents: 0 });
    });
  });

  describe('Availability flag', () => {
    it('marks a line unavailable when the stock dropped below its quantity', async () => {
      await addItem(keyboard.id, 3).expect(201);
      await context.prisma.product.update({
        where: { id: keyboard.id },
        data: { stockQuantity: 1 },
      });

      const response = await http()
        .get('/api/cart')
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body.items[0].isAvailable).toBe(false);
    });
  });
});
