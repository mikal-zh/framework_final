import { Category, Role } from '@prisma/client';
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

const SKU_PATTERN = /^[A-Z]{3}-[0-9A-F]{4}-\d{5}$/;

describe('Products (e2e)', () => {
  let context: TestContext;
  let seller: LoggedInUser;
  let otherSeller: LoggedInUser;
  let customer: LoggedInUser;
  let electronics: Category;

  const validProduct = () => ({
    name: 'Wireless Mouse',
    description: 'Silent clicks, 18 months battery.',
    priceInCents: 2599,
    stockQuantity: 30,
    categoryId: electronics.id,
  });

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    seller = await createUserAndLogin(context, Role.SELLER);
    otherSeller = await createUserAndLogin(context, Role.SELLER);
    customer = await createUserAndLogin(context, Role.CUSTOMER);
    electronics = await createCategory(context.prisma, 'Electronics');
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());

  describe('POST /api/products', () => {
    it('creates a product with a generated SKU', async () => {
      const response = await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send(validProduct())
        .expect(201);

      expect(response.body).toMatchObject({
        name: 'Wireless Mouse',
        priceInCents: 2599,
        stockQuantity: 30,
        soldCount: 0,
        isLowStock: false,
        category: { id: electronics.id, name: 'Electronics' },
        seller: { id: seller.user.id },
        images: [],
      });
      expect(response.body.sku).toMatch(SKU_PATTERN);
      expect(response.body.sku.startsWith('ELE-')).toBe(true);
      expect(response.body.sku.endsWith('-00001')).toBe(true);
    });

    it('never reuses a SKU after a product is deleted', async () => {
      const firstResponse = await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send(validProduct())
        .expect(201);
      await http()
        .delete(`/api/products/${firstResponse.body.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      const secondResponse = await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send(validProduct())
        .expect(201);

      expect(secondResponse.body.sku).not.toBe(firstResponse.body.sku);
      expect(secondResponse.body.sku.endsWith('-00002')).toBe(true);
    });

    it('rejects a client-provided SKU with 400', async () => {
      await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send({ ...validProduct(), sku: 'HACK-0001' })
        .expect(400);
    });

    it('returns 403 for a customer', async () => {
      await http()
        .post('/api/products')
        .set('Authorization', bearer(customer.accessToken))
        .send(validProduct())
        .expect(403);
    });

    it('returns 401 without token', async () => {
      await http().post('/api/products').send(validProduct()).expect(401);
    });

    it('returns 400 when a required field is missing', async () => {
      const productWithoutName: Partial<ReturnType<typeof validProduct>> =
        validProduct();
      delete productWithoutName.name;

      await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send(productWithoutName)
        .expect(400);
    });

    it('returns 400 for a negative price', async () => {
      await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send({ ...validProduct(), priceInCents: -100 })
        .expect(400);
    });

    it('returns 400 for an unknown category', async () => {
      await http()
        .post('/api/products')
        .set('Authorization', bearer(seller.accessToken))
        .send({ ...validProduct(), categoryId: randomUUID() })
        .expect(400);
    });
  });

  describe('GET /api/products/:id', () => {
    it('returns an existing product', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );

      const response = await http()
        .get(`/api/products/${product.id}`)
        .expect(200);

      expect(response.body.id).toBe(product.id);
    });

    it('returns 404 for an unknown product', async () => {
      await http().get(`/api/products/${randomUUID()}`).expect(404);
    });

    it('returns 404 for an archived product', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
        { isArchived: true },
      );

      await http().get(`/api/products/${product.id}`).expect(404);
    });
  });

  describe('PATCH /api/products/:id', () => {
    it('lets the owner update the product', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );

      const response = await http()
        .patch(`/api/products/${product.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ name: 'Renamed', priceInCents: 999 })
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Renamed',
        priceInCents: 999,
      });
    });

    it('returns 403 for another seller', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );

      await http()
        .patch(`/api/products/${product.id}`)
        .set('Authorization', bearer(otherSeller.accessToken))
        .send({ name: 'Stolen' })
        .expect(403);
    });

    it('returns 400 when trying to change the stock here', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );

      await http()
        .patch(`/api/products/${product.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ stockQuantity: 1 })
        .expect(400);
    });

    it('returns 400 when moving to an unknown category', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );

      await http()
        .patch(`/api/products/${product.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ categoryId: randomUUID() })
        .expect(400);
    });

    it('returns 404 for an unknown product', async () => {
      await http()
        .patch(`/api/products/${randomUUID()}`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ name: 'Ghost' })
        .expect(404);
    });
  });

  describe('DELETE /api/products/:id', () => {
    it('deletes a product that was never ordered', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );

      const response = await http()
        .delete(`/api/products/${product.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body.outcome).toBe('deleted');
      expect(
        await context.prisma.product.findUnique({ where: { id: product.id } }),
      ).toBeNull();
    });

    it('removes the product from carts when it is deleted', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );
      await addToCart(context.prisma, customer.user.id, product.id, 2);

      await http()
        .delete(`/api/products/${product.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(await context.prisma.cartItem.count()).toBe(0);
    });

    it('archives a product that already appears in an order', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );
      await createOrder(context.prisma, customer.user.id, [
        { product, quantity: 1 },
      ]);
      await addToCart(context.prisma, customer.user.id, product.id, 1);

      const response = await http()
        .delete(`/api/products/${product.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body.outcome).toBe('archived');
      const storedProduct = await context.prisma.product.findUniqueOrThrow({
        where: { id: product.id },
      });
      expect(storedProduct.isArchived).toBe(true);
      expect(await context.prisma.cartItem.count()).toBe(0);
    });

    it('returns 403 for another seller', async () => {
      const product = await createProduct(
        context.prisma,
        seller.user.id,
        electronics.id,
      );

      await http()
        .delete(`/api/products/${product.id}`)
        .set('Authorization', bearer(otherSeller.accessToken))
        .expect(403);
    });
  });

  describe('GET /api/products (search, filters, sort, pagination)', () => {
    let books: Category;

    beforeEach(async () => {
      books = await createCategory(context.prisma, 'Books');
      await createProduct(context.prisma, seller.user.id, electronics.id, {
        name: 'Gaming Laptop',
        description: 'Powerful machine',
        priceInCents: 150000,
        stockQuantity: 5,
        soldCount: 3,
      });
      await createProduct(context.prisma, seller.user.id, electronics.id, {
        name: 'USB Cable',
        description: 'Braided cable for laptop charging',
        priceInCents: 900,
        stockQuantity: 0,
        soldCount: 40,
      });
      await createProduct(context.prisma, otherSeller.user.id, books.id, {
        name: 'TypeScript Handbook',
        description: 'Learn types',
        priceInCents: 3500,
        stockQuantity: 12,
        soldCount: 10,
      });
      await createProduct(context.prisma, otherSeller.user.id, books.id, {
        name: 'Archived Book',
        isArchived: true,
      });
    });

    const names = (products: { name: string }[]) =>
      products.map((product) => product.name);

    it('lists visible products with pagination metadata', async () => {
      const response = await http()
        .get('/api/products')
        .query({ limit: 2, page: 1 })
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.meta).toEqual({
        page: 1,
        limit: 2,
        totalItems: 3,
        totalPages: 2,
      });
    });

    it('searches in name and description, case-insensitively', async () => {
      const response = await http()
        .get('/api/products')
        .query({ search: 'LAPTOP' })
        .expect(200);

      expect(names(response.body.data).sort()).toEqual([
        'Gaming Laptop',
        'USB Cable',
      ]);
    });

    it('filters by category', async () => {
      const response = await http()
        .get('/api/products')
        .query({ categoryId: books.id })
        .expect(200);

      expect(names(response.body.data)).toEqual(['TypeScript Handbook']);
    });

    it('filters by seller', async () => {
      const response = await http()
        .get('/api/products')
        .query({ sellerId: otherSeller.user.id })
        .expect(200);

      expect(names(response.body.data)).toEqual(['TypeScript Handbook']);
    });

    it('filters by price range', async () => {
      const response = await http()
        .get('/api/products')
        .query({ minPrice: 1000, maxPrice: 5000 })
        .expect(200);

      expect(names(response.body.data)).toEqual(['TypeScript Handbook']);
    });

    it('filters products in stock with inStock=true', async () => {
      const response = await http()
        .get('/api/products')
        .query({ inStock: 'true' })
        .expect(200);

      expect(names(response.body.data)).not.toContain('USB Cable');
      expect(response.body.data).toHaveLength(2);
    });

    it('filters products out of stock with inStock=false', async () => {
      const response = await http()
        .get('/api/products')
        .query({ inStock: 'false' })
        .expect(200);

      expect(names(response.body.data)).toEqual(['USB Cable']);
    });

    it('combines filters', async () => {
      const response = await http()
        .get('/api/products')
        .query({
          categoryId: electronics.id,
          inStock: 'true',
          search: 'gaming',
        })
        .expect(200);

      expect(names(response.body.data)).toEqual(['Gaming Laptop']);
    });

    it('sorts by price ascending', async () => {
      const response = await http()
        .get('/api/products')
        .query({ sortBy: 'price', sortOrder: 'asc' })
        .expect(200);

      expect(names(response.body.data)).toEqual([
        'USB Cable',
        'TypeScript Handbook',
        'Gaming Laptop',
      ]);
    });

    it('sorts by popularity (sold count) descending', async () => {
      const response = await http()
        .get('/api/products')
        .query({ sortBy: 'soldCount', sortOrder: 'desc' })
        .expect(200);

      expect(names(response.body.data)[0]).toBe('USB Cable');
    });

    it('returns 400 when minPrice is greater than maxPrice', async () => {
      await http()
        .get('/api/products')
        .query({ minPrice: 5000, maxPrice: 1000 })
        .expect(400);
    });

    it('returns 400 for an unknown sort field', async () => {
      await http()
        .get('/api/products')
        .query({ sortBy: 'password' })
        .expect(400);
    });
  });
});
