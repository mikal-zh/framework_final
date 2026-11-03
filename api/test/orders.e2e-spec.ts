import { OrderStatus, Product, Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import {
  addToCart,
  createCategory,
  createOrder,
  createProduct,
} from './utils/factories';
import { resetDatabase } from './utils/reset-database';

const ORDER_NUMBER_PATTERN = /^ORD-\d{8}-\d{6}$/;

const SHIPPING_ADDRESS = {
  recipientName: 'Alice Customer',
  street: 'Jl. Teknik Kimia',
  city: 'Surabaya',
  postalCode: '60111',
  phone: '+62 812 3456 7890',
};

describe('Orders - customer side (e2e)', () => {
  let context: TestContext;
  let customer: LoggedInUser;
  let seller: LoggedInUser;
  let otherSeller: LoggedInUser;
  let keyboard: Product;
  let mouse: Product;
  let book: Product;

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    customer = await createUserAndLogin(context, Role.CUSTOMER);
    seller = await createUserAndLogin(context, Role.SELLER);
    otherSeller = await createUserAndLogin(context, Role.SELLER);
    const category = await createCategory(context.prisma);
    keyboard = await createProduct(
      context.prisma,
      seller.user.id,
      category.id,
      {
        name: 'Keyboard',
        priceInCents: 5000,
        stockQuantity: 20,
      },
    );
    mouse = await createProduct(context.prisma, seller.user.id, category.id, {
      name: 'Mouse',
      priceInCents: 1500,
      stockQuantity: 20,
    });
    book = await createProduct(
      context.prisma,
      otherSeller.user.id,
      category.id,
      { name: 'Book', priceInCents: 3000, stockQuantity: 20 },
    );
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());
  const checkoutAs = (user: LoggedInUser) =>
    http()
      .post('/api/orders/checkout')
      .set('Authorization', bearer(user.accessToken))
      .send({ shippingAddress: SHIPPING_ADDRESS });
  const stockOf = async (product: Product) =>
    (
      await context.prisma.product.findUniqueOrThrow({
        where: { id: product.id },
      })
    ).stockQuantity;

  describe('POST /api/orders/checkout', () => {
    it('creates the order, reserves the stock and empties the cart', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 2);
      await addToCart(context.prisma, customer.user.id, mouse.id, 1);

      const response = await checkoutAs(customer).expect(201);

      expect(response.body.orders).toHaveLength(1);
      expect(response.body.orders[0]).toMatchObject({
        totalInCents: 2 * 5000 + 1500,
        sellerStoreName: seller.user.storeName,
      });
      expect(response.body.orders[0].orderNumber).toMatch(ORDER_NUMBER_PATTERN);
      expect(await stockOf(keyboard)).toBe(18);
      expect(await stockOf(mouse)).toBe(19);
      expect(await context.prisma.cartItem.count()).toBe(0);
      const storedOrder = await context.prisma.order.findUniqueOrThrow({
        where: { id: response.body.orders[0].id },
        include: { items: true, statusHistory: true },
      });
      expect(storedOrder.status).toBe(OrderStatus.PENDING);
      expect(storedOrder.shippingCity).toBe('Surabaya');
      expect(storedOrder.items).toHaveLength(2);
      expect(storedOrder.statusHistory).toEqual([
        expect.objectContaining({ fromStatus: null, toStatus: 'PENDING' }),
      ]);
    });

    it('splits a multi-seller cart into one order per seller', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);
      await addToCart(context.prisma, customer.user.id, book.id, 1);

      const response = await checkoutAs(customer).expect(201);

      expect(response.body.orders).toHaveLength(2);
      const storedOrders = await context.prisma.order.findMany();
      expect(
        new Set(storedOrders.map((order) => order.checkoutReference)),
      ).toEqual(new Set([response.body.checkoutReference]));
      expect(new Set(storedOrders.map((order) => order.sellerId))).toEqual(
        new Set([seller.user.id, otherSeller.user.id]),
      );
    });

    it('gives consecutive order numbers within a day', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);
      await addToCart(context.prisma, customer.user.id, book.id, 1);

      const response = await checkoutAs(customer).expect(201);

      const sequences = response.body.orders
        .map((order: { orderNumber: string }) =>
          Number(order.orderNumber.slice(-6)),
        )
        .sort();
      expect(sequences).toEqual([1, 2]);
    });

    it('returns 400 when the cart is empty', async () => {
      await checkoutAs(customer).expect(400);
    });

    it('returns 400 when the shipping address is incomplete', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);

      await http()
        .post('/api/orders/checkout')
        .set('Authorization', bearer(customer.accessToken))
        .send({ shippingAddress: { ...SHIPPING_ADDRESS, city: '' } })
        .expect(400);
    });

    it('returns 409 and changes nothing when one product lacks stock', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 2);
      await addToCart(context.prisma, customer.user.id, mouse.id, 1);
      await context.prisma.product.update({
        where: { id: mouse.id },
        data: { stockQuantity: 0 },
      });

      await checkoutAs(customer).expect(409);

      expect(await stockOf(keyboard)).toBe(20);
      expect(await context.prisma.order.count()).toBe(0);
      expect(await context.prisma.cartItem.count()).toBe(2);
    });

    it('returns 409 when a product was archived after being added to the cart', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);
      await context.prisma.product.update({
        where: { id: keyboard.id },
        data: { isArchived: true },
      });

      await checkoutAs(customer).expect(409);
    });

    it('sells the last unit to only one of two simultaneous customers', async () => {
      await context.prisma.product.update({
        where: { id: keyboard.id },
        data: { stockQuantity: 1 },
      });
      const secondCustomer = await createUserAndLogin(context, Role.CUSTOMER);
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);
      await addToCart(context.prisma, secondCustomer.user.id, keyboard.id, 1);

      const responses = await Promise.all([
        checkoutAs(customer),
        checkoutAs(secondCustomer),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        201, 409,
      ]);
      expect(await stockOf(keyboard)).toBe(0);
      expect(await context.prisma.order.count()).toBe(1);
    });

    it('does not deadlock when two carts lock the same products in opposite order', async () => {
      const secondCustomer = await createUserAndLogin(context, Role.CUSTOMER);
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);
      await addToCart(context.prisma, customer.user.id, mouse.id, 1);
      await addToCart(context.prisma, secondCustomer.user.id, mouse.id, 1);
      await addToCart(context.prisma, secondCustomer.user.id, keyboard.id, 1);

      const responses = await Promise.all([
        checkoutAs(customer),
        checkoutAs(secondCustomer),
      ]);

      expect(responses.map((response) => response.status)).toEqual([201, 201]);
      expect(await stockOf(keyboard)).toBe(18);
      expect(await stockOf(mouse)).toBe(18);
    });

    it('returns 403 for a seller', async () => {
      await checkoutAs(seller).expect(403);
    });
  });

  describe('Price snapshot', () => {
    it('keeps the price paid even if the seller changes the product price later', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);
      const checkoutResponse = await checkoutAs(customer).expect(201);
      const orderId = checkoutResponse.body.orders[0].id;

      await http()
        .patch(`/api/products/${keyboard.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ priceInCents: 99999, name: 'Renamed keyboard' })
        .expect(200);

      const response = await http()
        .get(`/api/orders/${orderId}`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);
      expect(response.body.totalInCents).toBe(5000);
      expect(response.body.items[0]).toMatchObject({
        productNameSnapshot: 'Keyboard',
        unitPriceInCents: 5000,
      });
    });
  });

  describe('GET /api/orders', () => {
    beforeEach(async () => {
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 1 }],
        {
          status: OrderStatus.DELIVERED,
          createdAt: new Date('2026-10-05T10:00:00Z'),
        },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: mouse, quantity: 2 }],
        {
          status: OrderStatus.PENDING,
          createdAt: new Date('2026-11-02T23:30:00Z'),
        },
      );
      const strangerCustomer = await createUserAndLogin(context, Role.CUSTOMER);
      await createOrder(context.prisma, strangerCustomer.user.id, [
        { product: book, quantity: 1 },
      ]);
    });

    it('lists only the customer orders, newest first, with pagination', async () => {
      const response = await http()
        .get('/api/orders')
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body.meta.totalItems).toBe(2);
      expect(response.body.data[0]).toMatchObject({
        status: 'PENDING',
        itemCount: 2,
      });
    });

    it('filters by status', async () => {
      const response = await http()
        .get('/api/orders')
        .query({ status: 'DELIVERED' })
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe('DELIVERED');
    });

    it('filters by an inclusive date range', async () => {
      const response = await http()
        .get('/api/orders')
        .query({ from: '2026-11-01', to: '2026-11-02' })
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe('PENDING');
    });

    it('returns 400 when from is after to', async () => {
      await http()
        .get('/api/orders')
        .query({ from: '2026-11-10', to: '2026-11-01' })
        .set('Authorization', bearer(customer.accessToken))
        .expect(400);
    });

    it('returns 400 for a malformed date', async () => {
      await http()
        .get('/api/orders')
        .query({ from: '01/11/2026' })
        .set('Authorization', bearer(customer.accessToken))
        .expect(400);
    });
  });

  describe('GET /api/orders/:id', () => {
    it('returns the detail of an own order', async () => {
      const order = await createOrder(context.prisma, customer.user.id, [
        { product: keyboard, quantity: 3 },
      ]);

      const response = await http()
        .get(`/api/orders/${order.id}`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body).toMatchObject({
        id: order.id,
        itemCount: 3,
        shippingAddress: { city: 'Surabaya' },
        seller: { id: seller.user.id },
      });
      expect(response.body.statusHistory).toHaveLength(1);
    });

    it("returns 404 for another customer's order", async () => {
      const strangerCustomer = await createUserAndLogin(context, Role.CUSTOMER);
      const order = await createOrder(
        context.prisma,
        strangerCustomer.user.id,
        [{ product: keyboard, quantity: 1 }],
      );

      await http()
        .get(`/api/orders/${order.id}`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(404);
    });

    it('returns 404 for an unknown order', async () => {
      await http()
        .get(`/api/orders/${randomUUID()}`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(404);
    });
  });

  describe('PATCH /api/orders/:id/cancel', () => {
    it('cancels a pending order and restores the stock', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 3);
      const checkoutResponse = await checkoutAs(customer).expect(201);
      expect(await stockOf(keyboard)).toBe(17);

      const response = await http()
        .patch(`/api/orders/${checkoutResponse.body.orders[0].id}/cancel`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body.status).toBe('CANCELLED');
      expect(response.body.statusHistory.at(-1)).toMatchObject({
        fromStatus: 'PENDING',
        toStatus: 'CANCELLED',
        changedBy: { id: customer.user.id, role: 'CUSTOMER' },
      });
      const storedKeyboard = await context.prisma.product.findUniqueOrThrow({
        where: { id: keyboard.id },
      });
      expect(storedKeyboard.stockQuantity).toBe(20);
      expect(storedKeyboard.soldCount).toBe(0);
    });

    it('returns 409 for a shipped order', async () => {
      const order = await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 1 }],
        { status: OrderStatus.SHIPPED },
      );

      await http()
        .patch(`/api/orders/${order.id}/cancel`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(409);
    });

    it("returns 404 when cancelling another customer's order", async () => {
      const strangerCustomer = await createUserAndLogin(context, Role.CUSTOMER);
      const order = await createOrder(
        context.prisma,
        strangerCustomer.user.id,
        [{ product: keyboard, quantity: 1 }],
      );

      await http()
        .patch(`/api/orders/${order.id}/cancel`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(404);
    });
  });
});
