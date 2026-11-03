import { EventEmitter2 } from '@nestjs/event-emitter';
import { Category, Role } from '@prisma/client';
import request from 'supertest';
import { SHOP_EVENTS } from '../src/events/shop-events';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { createCategory, createProduct } from './utils/factories';
import { resetDatabase } from './utils/reset-database';

describe('Inventory (e2e)', () => {
  let context: TestContext;
  let seller: LoggedInUser;
  let otherSeller: LoggedInUser;
  let category: Category;
  let emitSpy: jest.SpyInstance;

  const stockLowEmissions = () =>
    emitSpy.mock.calls.filter(
      ([eventName]) => eventName === SHOP_EVENTS.stockLow,
    );

  beforeAll(async () => {
    context = await createTestApp();
    emitSpy = jest.spyOn(context.app.get(EventEmitter2), 'emit');
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    emitSpy.mockClear();
    seller = await createUserAndLogin(context, Role.SELLER);
    otherSeller = await createUserAndLogin(context, Role.SELLER);
    category = await createCategory(context.prisma);
  });

  afterAll(async () => {
    emitSpy.mockRestore();
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());

  describe('PATCH /api/products/:id/stock', () => {
    it('updates the stock of the owner product', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        category.id,
        { stockQuantity: 50 },
      );

      const response = await http()
        .patch(`/api/products/${product.id}/stock`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ stockQuantity: 20 })
        .expect(200);

      expect(response.body).toMatchObject({
        stockQuantity: 20,
        isLowStock: false,
      });
      expect(stockLowEmissions()).toHaveLength(0);
    });

    it('returns 403 for another seller', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        category.id,
      );

      await http()
        .patch(`/api/products/${product.id}/stock`)
        .set('Authorization', bearer(otherSeller.accessToken))
        .send({ stockQuantity: 20 })
        .expect(403);
    });

    it('returns 400 for a negative stock', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        category.id,
      );

      await http()
        .patch(`/api/products/${product.id}/stock`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ stockQuantity: -1 })
        .expect(400);
    });

    it('emits stock.low only once while the stock stays low, then again after a restock', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        category.id,
        { stockQuantity: 50 },
      );
      const setStock = (stockQuantity: number) =>
        http()
          .patch(`/api/products/${product.id}/stock`)
          .set('Authorization', bearer(seller.accessToken))
          .send({ stockQuantity })
          .expect(200);

      await setStock(8);
      await setStock(3);
      expect(stockLowEmissions()).toHaveLength(1);
      expect(stockLowEmissions()[0][1]).toMatchObject({
        productId: product.id,
        stockQuantity: 8,
      });

      await setStock(40);
      const storedProduct = await context.prisma.product.findUniqueOrThrow({
        where: { id: product.id },
      });
      expect(storedProduct.lowStockAlertSentAt).toBeNull();

      await setStock(2);
      expect(stockLowEmissions()).toHaveLength(2);
    });
  });

  describe('PATCH /api/products/:id/out-of-stock', () => {
    it('sets the stock to zero and raises the low stock alert', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        category.id,
        { stockQuantity: 50 },
      );

      const response = await http()
        .patch(`/api/products/${product.id}/out-of-stock`)
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body).toMatchObject({
        stockQuantity: 0,
        isLowStock: true,
      });
      expect(stockLowEmissions()).toHaveLength(1);
    });
  });

  describe('POST /api/products (low stock at creation)', () => {
    it('emits stock.low when a product is created with a low stock', async () => {
      await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send({
          name: 'Rare item',
          description: 'Only a few left',
          priceInCents: 1000,
          stockQuantity: 5,
          categoryId: category.id,
        })
        .expect(201);

      expect(stockLowEmissions()).toHaveLength(1);
    });
  });

  describe('GET /api/seller/inventory', () => {
    beforeEach(async () => {
      await createProduct(context.prisma, seller.user.id, category.id, {
        name: 'Plenty',
        stockQuantity: 80,
      });
      await createProduct(context.prisma, seller.user.id, category.id, {
        name: 'Almost gone',
        stockQuantity: 2,
      });
      await createProduct(context.prisma, seller.user.id, category.id, {
        name: 'Old archived',
        stockQuantity: 1,
        isArchived: true,
      });
      await createProduct(context.prisma, otherSeller.user.id, category.id, {
        name: 'Not mine',
        stockQuantity: 1,
      });
    });

    it('lists only the seller active products, lowest stock first', async () => {
      const response = await http()
        .get('/api/seller/inventory')
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(
        response.body.data.map((product: { name: string }) => product.name),
      ).toEqual(['Almost gone', 'Plenty']);
      expect(response.body.data[0].isLowStock).toBe(true);
    });

    it('filters low stock products with lowStockOnly=true', async () => {
      const response = await http()
        .get('/api/seller/inventory')
        .query({ lowStockOnly: 'true' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body.meta.totalItems).toBe(1);
      expect(response.body.data[0].name).toBe('Almost gone');
    });

    it('searches by name', async () => {
      const response = await http()
        .get('/api/seller/inventory')
        .query({ search: 'plen' })
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body.data).toHaveLength(1);
    });

    it('returns 403 for a customer', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);

      await http()
        .get('/api/seller/inventory')
        .set('Authorization', bearer(customer.accessToken))
        .expect(403);
    });
  });
});
