import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { bearer, TEST_PASSWORD } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { createCategory } from './utils/factories';
import { resetDatabase } from './utils/reset-database';
import { waitForMockCall } from './utils/wait-for-mock-call';

const PNG_IMAGE = readFileSync(join(__dirname, 'fixtures', 'pixel.png'));

describe('Complete purchase flow (e2e)', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
    await resetDatabase(context.prisma);
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  it('goes from seller registration to a shipped order visible on both sides', async () => {
    const http = () => request(context.app.getHttpServer());
    const category = await createCategory(context.prisma, 'Electronics');

    await http()
      .post('/api/auth/register')
      .send({
        email: 'flow.seller@test.local',
        password: TEST_PASSWORD,
        fullName: 'Flow Seller',
        role: 'SELLER',
        storeName: 'Flow Store',
      })
      .expect(201);
    const sellerLogin = await http()
      .post('/api/auth/login')
      .send({ email: 'flow.seller@test.local', password: TEST_PASSWORD })
      .expect(200);
    const sellerToken: string = sellerLogin.body.accessToken;

    const productResponse = await http()
      .post('/api/products')
      .set('Authorization', bearer(sellerToken))
      .send({
        name: 'Noise Cancelling Headphones',
        description: 'Quiet please.',
        priceInCents: 12000,
        stockQuantity: 15,
        categoryId: category.id,
      })
      .expect(201);
    const productId: string = productResponse.body.id;
    await http()
      .post(`/api/products/${productId}/images`)
      .set('Authorization', bearer(sellerToken))
      .attach('images', PNG_IMAGE, {
        filename: 'headphones.png',
        contentType: 'image/png',
      })
      .expect(201);

    await http()
      .post('/api/auth/register')
      .send({
        email: 'flow.customer@test.local',
        password: TEST_PASSWORD,
        fullName: 'Flow Customer',
        role: 'CUSTOMER',
      })
      .expect(201);
    const customerLogin = await http()
      .post('/api/auth/login')
      .send({ email: 'flow.customer@test.local', password: TEST_PASSWORD })
      .expect(200);
    const customerToken: string = customerLogin.body.accessToken;

    const searchResponse = await http()
      .get('/api/products')
      .query({ search: 'headphones', inStock: 'true' })
      .expect(200);
    expect(searchResponse.body.data[0]).toMatchObject({
      id: productId,
      images: [expect.objectContaining({ originalFilename: 'headphones.png' })],
    });
    await http()
      .post('/api/cart/items')
      .set('Authorization', bearer(customerToken))
      .send({ productId, quantity: 2 })
      .expect(201);

    const checkoutResponse = await http()
      .post('/api/orders/checkout')
      .set('Authorization', bearer(customerToken))
      .send({
        shippingAddress: {
          recipientName: 'Flow Customer',
          street: 'Jl. Raya ITS',
          city: 'Surabaya',
          postalCode: '60111',
          phone: '+62 812 0000 0000',
        },
      })
      .expect(201);
    const orderId: string = checkoutResponse.body.orders[0].id;
    await waitForMockCall(context.mailService.sendOrderConfirmation);
    await waitForMockCall(context.mailService.sendNewOrderToSeller);

    for (const status of ['PROCESSING', 'SHIPPED']) {
      await http()
        .patch(`/api/seller/orders/${orderId}/status`)
        .set('Authorization', bearer(sellerToken))
        .send({ status })
        .expect(200);
    }
    await waitForMockCall(context.mailService.sendOrderStatusUpdate);

    const historyResponse = await http()
      .get('/api/orders')
      .set('Authorization', bearer(customerToken))
      .expect(200);
    expect(historyResponse.body.data[0]).toMatchObject({
      id: orderId,
      status: 'SHIPPED',
      totalInCents: 24000,
    });

    const dashboardResponse = await http()
      .get('/api/seller/dashboard/summary')
      .query({ period: 'day' })
      .set('Authorization', bearer(sellerToken))
      .expect(200);
    expect(dashboardResponse.body).toMatchObject({
      totalRevenueInCents: 24000,
      orderCount: 1,
    });
    const productAfterSale = await http()
      .get(`/api/products/${productId}`)
      .expect(200);
    expect(productAfterSale.body).toMatchObject({
      stockQuantity: 13,
      soldCount: 2,
    });
  });
});
