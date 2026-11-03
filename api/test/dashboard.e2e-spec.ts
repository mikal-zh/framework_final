import { OrderStatus, Product, Role } from '@prisma/client';
import request from 'supertest';
import { addDays, startOfUtcDay } from '../src/common/utils/date-range';
import {
  getPeriodBounds,
  startOfUtcWeek,
} from '../src/dashboard/period-bounds';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { createCategory, createOrder, createProduct } from './utils/factories';
import { resetDatabase } from './utils/reset-database';

const ONE_HOUR_MS = 60 * 60 * 1000;

describe('Seller dashboard (e2e)', () => {
  let context: TestContext;
  let seller: LoggedInUser;
  let otherSeller: LoggedInUser;
  let customer: LoggedInUser;
  let keyboard: Product;
  let mouse: Product;
  let otherSellerProduct: Product;

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    seller = await createUserAndLogin(context, Role.SELLER);
    otherSeller = await createUserAndLogin(context, Role.SELLER);
    customer = await createUserAndLogin(context, Role.CUSTOMER);
    const category = await createCategory(context.prisma);
    keyboard = await createProduct(
      context.prisma,
      seller.user.id,
      category.id,
      {
        name: 'Keyboard',
        priceInCents: 5000,
        stockQuantity: 3,
      },
    );
    mouse = await createProduct(context.prisma, seller.user.id, category.id, {
      name: 'Mouse',
      priceInCents: 1000,
      stockQuantity: 50,
    });
    otherSellerProduct = await createProduct(
      context.prisma,
      otherSeller.user.id,
      category.id,
      { priceInCents: 99900 },
    );
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const getAsSeller = (endpoint: string, query: object = {}) =>
    request(context.app.getHttpServer())
      .get(`/api/seller/dashboard/${endpoint}`)
      .query(query)
      .set('Authorization', bearer(seller.accessToken))
      .expect(200);

  describe('Period bounds (pure function)', () => {
    it('computes calendar periods in UTC', () => {
      const wednesday = new Date('2026-11-04T15:30:00Z');

      expect(getPeriodBounds('day', wednesday)).toEqual({
        current: {
          start: new Date('2026-11-04T00:00:00Z'),
          end: new Date('2026-11-05T00:00:00Z'),
        },
        previous: {
          start: new Date('2026-11-03T00:00:00Z'),
          end: new Date('2026-11-04T00:00:00Z'),
        },
      });
      expect(getPeriodBounds('week', wednesday).current.start).toEqual(
        new Date('2026-11-02T00:00:00Z'),
      );
      expect(getPeriodBounds('month', wednesday).previous).toEqual({
        start: new Date('2026-10-01T00:00:00Z'),
        end: new Date('2026-11-01T00:00:00Z'),
      });
    });

    it('treats Sunday as the last day of the ISO week', () => {
      expect(startOfUtcWeek(new Date('2026-11-08T23:00:00Z'))).toEqual(
        new Date('2026-11-02T00:00:00Z'),
      );
    });
  });

  describe('GET /api/seller/dashboard/summary', () => {
    it('compares today with yesterday and ignores cancelled orders and other sellers', async () => {
      const today = startOfUtcDay(new Date());
      const yesterday = addDays(today, -1);
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 2 }],
        { createdAt: new Date(today.getTime() + ONE_HOUR_MS) },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: mouse, quantity: 1 }],
        {
          status: OrderStatus.CANCELLED,
          createdAt: new Date(today.getTime() + ONE_HOUR_MS),
        },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: mouse, quantity: 3 }],
        {
          status: OrderStatus.DELIVERED,
          createdAt: new Date(yesterday.getTime() + ONE_HOUR_MS),
        },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: otherSellerProduct, quantity: 1 }],
        { createdAt: new Date(today.getTime() + ONE_HOUR_MS) },
      );

      const response = await getAsSeller('summary', { period: 'day' });

      expect(response.body).toMatchObject({
        period: 'day',
        totalRevenueInCents: 10000,
        orderCount: 1,
        previousRevenueInCents: 3000,
        previousOrderCount: 1,
      });
    });

    it('returns 400 for an unknown period', async () => {
      await request(context.app.getHttpServer())
        .get('/api/seller/dashboard/summary')
        .query({ period: 'year' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(400);
    });
  });

  describe('GET /api/seller/dashboard/sales-trend', () => {
    beforeEach(async () => {
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 1 }],
        { createdAt: new Date('2026-10-01T09:00:00Z') },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: mouse, quantity: 2 }],
        { createdAt: new Date('2026-10-01T18:00:00Z') },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: mouse, quantity: 1 }],
        { createdAt: new Date('2026-10-03T23:59:00Z') },
      );
    });

    it('returns one point per day, including days without sales', async () => {
      const response = await getAsSeller('sales-trend', {
        from: '2026-10-01',
        to: '2026-10-03',
        granularity: 'day',
      });

      expect(response.body).toEqual([
        {
          periodStart: '2026-10-01T00:00:00.000Z',
          revenueInCents: 7000,
          orderCount: 2,
        },
        {
          periodStart: '2026-10-02T00:00:00.000Z',
          revenueInCents: 0,
          orderCount: 0,
        },
        {
          periodStart: '2026-10-03T00:00:00.000Z',
          revenueInCents: 1000,
          orderCount: 1,
        },
      ]);
    });

    it('groups by month', async () => {
      const response = await getAsSeller('sales-trend', {
        from: '2026-09-15',
        to: '2026-10-31',
        granularity: 'month',
      });

      expect(response.body).toEqual([
        expect.objectContaining({ revenueInCents: 0 }),
        expect.objectContaining({ revenueInCents: 8000, orderCount: 3 }),
      ]);
    });

    it('defaults to the last 30 days', async () => {
      const response = await getAsSeller('sales-trend');

      expect(response.body).toHaveLength(30);
    });

    it('returns 400 for an inverted range', async () => {
      await request(context.app.getHttpServer())
        .get('/api/seller/dashboard/sales-trend')
        .query({ from: '2026-10-10', to: '2026-10-01' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(400);
    });

    it('returns 400 for a range longer than two years', async () => {
      await request(context.app.getHttpServer())
        .get('/api/seller/dashboard/sales-trend')
        .query({ from: '2020-01-01', to: '2026-10-01' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(400);
    });

    it('rejects a granularity outside the whitelist', async () => {
      await request(context.app.getHttpServer())
        .get('/api/seller/dashboard/sales-trend')
        .query({ granularity: 'day\'; DROP TABLE "Order"; --' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(400);
    });
  });

  describe('GET /api/seller/dashboard/top-products', () => {
    it('ranks products by quantity sold, ignoring cancelled orders', async () => {
      await createOrder(context.prisma, customer.user.id, [
        { product: mouse, quantity: 4 },
        { product: keyboard, quantity: 1 },
      ]);
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 10 }],
        { status: OrderStatus.CANCELLED },
      );

      const response = await getAsSeller('top-products', { limit: 5 });

      expect(response.body).toEqual([
        expect.objectContaining({
          name: 'Mouse',
          quantitySold: 4,
          revenueInCents: 4000,
        }),
        expect.objectContaining({ name: 'Keyboard', quantitySold: 1 }),
      ]);
    });
  });

  describe('GET /api/seller/dashboard/status-breakdown', () => {
    it('counts the orders of every status, zeros included', async () => {
      await createOrder(context.prisma, customer.user.id, [
        { product: mouse, quantity: 1 },
      ]);
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: mouse, quantity: 1 }],
        { status: OrderStatus.SHIPPED },
      );

      const response = await getAsSeller('status-breakdown');

      expect(response.body).toEqual([
        { status: 'PENDING', count: 1 },
        { status: 'PROCESSING', count: 0 },
        { status: 'SHIPPED', count: 1 },
        { status: 'DELIVERED', count: 0 },
        { status: 'CANCELLED', count: 0 },
      ]);
    });
  });

  describe('GET /api/seller/dashboard/low-stock', () => {
    it('lists only the seller products below the threshold', async () => {
      const response = await getAsSeller('low-stock');

      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toMatchObject({
        name: 'Keyboard',
        isLowStock: true,
      });
    });
  });

  describe('Access control', () => {
    it('returns 403 for a customer', async () => {
      await request(context.app.getHttpServer())
        .get('/api/seller/dashboard/summary')
        .set('Authorization', bearer(customer.accessToken))
        .expect(403);
    });

    it('returns 401 without token', async () => {
      await request(context.app.getHttpServer())
        .get('/api/seller/dashboard/summary')
        .expect(401);
    });
  });
});
