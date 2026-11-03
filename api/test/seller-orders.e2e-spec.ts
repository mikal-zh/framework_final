import { Order, OrderStatus, Product, Role } from '@prisma/client';
import request from 'supertest';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { createCategory, createOrder, createProduct } from './utils/factories';
import { resetDatabase } from './utils/reset-database';

describe('Orders - seller side (e2e)', () => {
  let context: TestContext;
  let customer: LoggedInUser;
  let seller: LoggedInUser;
  let otherSeller: LoggedInUser;
  let keyboard: Product;
  let order: Order;

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    customer = await createUserAndLogin(context, Role.CUSTOMER, {
      fullName: 'Charlie Buyer',
    });
    seller = await createUserAndLogin(context, Role.SELLER);
    otherSeller = await createUserAndLogin(context, Role.SELLER);
    const category = await createCategory(context.prisma);
    keyboard = await createProduct(
      context.prisma,
      seller.user.id,
      category.id,
      {
        stockQuantity: 10,
        soldCount: 2,
      },
    );
    order = await createOrder(context.prisma, customer.user.id, [
      { product: keyboard, quantity: 2 },
    ]);
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());
  const setStatus = (user: LoggedInUser, status: OrderStatus) =>
    http()
      .patch(`/api/seller/orders/${order.id}/status`)
      .set('Authorization', bearer(user.accessToken))
      .send({ status });

  describe('GET /api/seller/orders', () => {
    it('lists the orders received by the seller only', async () => {
      const response = await http()
        .get('/api/seller/orders')
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body.meta.totalItems).toBe(1);
      expect(response.body.data[0]).toMatchObject({
        id: order.id,
        customer: { fullName: 'Charlie Buyer' },
      });

      const otherResponse = await http()
        .get('/api/seller/orders')
        .set('Authorization', bearer(otherSeller.accessToken))
        .expect(200);
      expect(otherResponse.body.data).toHaveLength(0);
    });

    it('searches by customer name and by order number', async () => {
      const byName = await http()
        .get('/api/seller/orders')
        .query({ search: 'charlie' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);
      const byNumber = await http()
        .get('/api/seller/orders')
        .query({ search: order.orderNumber })
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);
      const noMatch = await http()
        .get('/api/seller/orders')
        .query({ search: 'nobody' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(byName.body.data).toHaveLength(1);
      expect(byNumber.body.data).toHaveLength(1);
      expect(noMatch.body.data).toHaveLength(0);
    });

    it('filters by status', async () => {
      const response = await http()
        .get('/api/seller/orders')
        .query({ status: 'SHIPPED' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body.data).toHaveLength(0);
    });

    it('returns 403 for a customer', async () => {
      await http()
        .get('/api/seller/orders')
        .set('Authorization', bearer(customer.accessToken))
        .expect(403);
    });
  });

  describe('GET /api/seller/orders/:id', () => {
    it('returns the customer, items and address', async () => {
      const response = await http()
        .get(`/api/seller/orders/${order.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body).toMatchObject({
        customer: { id: customer.user.id, email: customer.user.email },
        items: [{ quantity: 2 }],
        shippingAddress: { recipientName: 'Test Recipient' },
      });
    });

    it("returns 404 for another seller's order", async () => {
      await http()
        .get(`/api/seller/orders/${order.id}`)
        .set('Authorization', bearer(otherSeller.accessToken))
        .expect(404);
    });
  });

  describe('PATCH /api/seller/orders/:id/status', () => {
    it('moves an order through PROCESSING, SHIPPED and DELIVERED', async () => {
      await setStatus(seller, OrderStatus.PROCESSING).expect(200);
      await setStatus(seller, OrderStatus.SHIPPED).expect(200);
      const response = await setStatus(seller, OrderStatus.DELIVERED).expect(
        200,
      );

      expect(response.body.status).toBe('DELIVERED');
      expect(
        response.body.statusHistory.map(
          (statusChange: { toStatus: string }) => statusChange.toStatus,
        ),
      ).toEqual(['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
    });

    it('returns 409 when skipping a step', async () => {
      await setStatus(seller, OrderStatus.DELIVERED).expect(409);
    });

    it('returns 409 when going back from DELIVERED to PENDING', async () => {
      await context.prisma.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.DELIVERED },
      });

      await setStatus(seller, OrderStatus.PENDING).expect(409);
    });

    it('lets the seller cancel a processing order and restores the stock', async () => {
      await setStatus(seller, OrderStatus.PROCESSING).expect(200);

      await setStatus(seller, OrderStatus.CANCELLED).expect(200);

      const storedKeyboard = await context.prisma.product.findUniqueOrThrow({
        where: { id: keyboard.id },
      });
      expect(storedKeyboard.stockQuantity).toBe(12);
      expect(storedKeyboard.soldCount).toBe(0);
    });

    it('returns 409 when cancelling a shipped order', async () => {
      await setStatus(seller, OrderStatus.PROCESSING).expect(200);
      await setStatus(seller, OrderStatus.SHIPPED).expect(200);

      await setStatus(seller, OrderStatus.CANCELLED).expect(409);
    });

    it("returns 404 for another seller's order", async () => {
      await setStatus(otherSeller, OrderStatus.PROCESSING).expect(404);
    });

    it('returns 403 for a customer', async () => {
      await setStatus(customer, OrderStatus.PROCESSING).expect(403);
    });

    it('returns 400 for an unknown status', async () => {
      await http()
        .patch(`/api/seller/orders/${order.id}/status`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ status: 'TELEPORTED' })
        .expect(400);
    });
  });
});
