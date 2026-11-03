import { OrderStatus, Product, Role } from '@prisma/client';
import request from 'supertest';
import { WeeklySalesReportJob } from '../src/notifications/weekly-sales-report.job';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import {
  addToCart,
  createCategory,
  createOrder,
  createProduct,
} from './utils/factories';
import { resetDatabase } from './utils/reset-database';
import {
  ASYNC_LISTENER_GRACE_MS,
  sleep,
  waitForMockCall,
} from './utils/wait-for-mock-call';

const SHIPPING_ADDRESS = {
  recipientName: 'Alice Customer',
  street: 'Jl. Teknik Kimia',
  city: 'Surabaya',
  postalCode: '60111',
  phone: '+62 812 3456 7890',
};

describe('Email notifications (e2e)', () => {
  let context: TestContext;
  let customer: LoggedInUser;
  let seller: LoggedInUser;
  let keyboard: Product;

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    jest.clearAllMocks();
    customer = await createUserAndLogin(context, Role.CUSTOMER);
    seller = await createUserAndLogin(context, Role.SELLER, {
      storeName: 'TechHub',
    });
    const category = await createCategory(context.prisma);
    keyboard = await createProduct(
      context.prisma,
      seller.user.id,
      category.id,
      {
        name: 'Keyboard',
        priceInCents: 5000,
        stockQuantity: 12,
      },
    );
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());
  const checkout = () =>
    http()
      .post('/api/orders/checkout')
      .set('Authorization', bearer(customer.accessToken))
      .send({ shippingAddress: SHIPPING_ADDRESS })
      .expect(201);

  describe('order.placed', () => {
    it('emails the customer and the seller after a checkout', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 2);

      const response = await checkout();

      await waitForMockCall(context.mailService.sendOrderConfirmation);
      await waitForMockCall(context.mailService.sendNewOrderToSeller);
      const orderNumber = response.body.orders[0].orderNumber;
      expect(context.mailService.sendOrderConfirmation).toHaveBeenCalledWith(
        customer.user.email,
        expect.objectContaining({
          orderNumber,
          storeName: 'TechHub',
          totalInCents: 10000,
          items: [expect.objectContaining({ quantity: 2 })],
        }),
      );
      expect(context.mailService.sendNewOrderToSeller).toHaveBeenCalledWith(
        seller.user.email,
        expect.objectContaining({ orderNumber }),
      );
    });

    it('still answers 201 when the email server fails', async () => {
      context.mailService.sendOrderConfirmation.mockRejectedValueOnce(
        new Error('SMTP down'),
      );
      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);

      await checkout();

      await waitForMockCall(context.mailService.sendOrderConfirmation);
    });
  });

  describe('order.status-changed', () => {
    it('emails the customer when the order is shipped, but not when it is processing', async () => {
      const order = await createOrder(context.prisma, customer.user.id, [
        { product: keyboard, quantity: 1 },
      ]);
      const setStatus = (status: OrderStatus) =>
        http()
          .patch(`/api/seller/orders/${order.id}/status`)
          .set('Authorization', bearer(seller.accessToken))
          .send({ status })
          .expect(200);

      await setStatus(OrderStatus.PROCESSING);
      await sleep(ASYNC_LISTENER_GRACE_MS);
      expect(context.mailService.sendOrderStatusUpdate).not.toHaveBeenCalled();

      await setStatus(OrderStatus.SHIPPED);
      await waitForMockCall(context.mailService.sendOrderStatusUpdate);
      expect(context.mailService.sendOrderStatusUpdate).toHaveBeenCalledWith(
        customer.user.email,
        expect.objectContaining({
          orderNumber: order.orderNumber,
          status: OrderStatus.SHIPPED,
        }),
      );
    });

    it('emails the customer when they cancel their order', async () => {
      const order = await createOrder(context.prisma, customer.user.id, [
        { product: keyboard, quantity: 1 },
      ]);

      await http()
        .patch(`/api/orders/${order.id}/cancel`)
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      await waitForMockCall(context.mailService.sendOrderStatusUpdate);
      expect(context.mailService.sendOrderStatusUpdate).toHaveBeenCalledWith(
        customer.user.email,
        expect.objectContaining({ status: OrderStatus.CANCELLED }),
      );
    });
  });

  describe('stock.low', () => {
    it('emails the seller once when a checkout drops the stock below 10', async () => {
      await addToCart(context.prisma, customer.user.id, keyboard.id, 3);
      await checkout();
      await waitForMockCall(context.mailService.sendLowStockAlert);
      expect(context.mailService.sendLowStockAlert).toHaveBeenCalledWith(
        seller.user.email,
        expect.objectContaining({ productName: 'Keyboard', stockQuantity: 9 }),
      );

      await addToCart(context.prisma, customer.user.id, keyboard.id, 1);
      await checkout();
      await waitForMockCall(context.mailService.sendOrderConfirmation, 2);
      await sleep(ASYNC_LISTENER_GRACE_MS);

      expect(context.mailService.sendLowStockAlert).toHaveBeenCalledTimes(1);
    });
  });

  describe('Weekly sales report', () => {
    it('sends one report per active seller with last week figures', async () => {
      const otherSeller = await createUserAndLogin(context, Role.SELLER);
      const suspendedSeller = await createUserAndLogin(context, Role.SELLER);
      await context.prisma.user.update({
        where: { id: suspendedSeller.user.id },
        data: { isSuspended: true },
      });
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 2 }],
        {
          status: OrderStatus.DELIVERED,
          createdAt: new Date('2026-10-28T10:00:00Z'),
        },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 5 }],
        {
          status: OrderStatus.CANCELLED,
          createdAt: new Date('2026-10-29T10:00:00Z'),
        },
      );
      await createOrder(
        context.prisma,
        customer.user.id,
        [{ product: keyboard, quantity: 1 }],
        { createdAt: new Date('2026-11-03T10:00:00Z') },
      );

      const sentCount = await context.app
        .get(WeeklySalesReportJob)
        .sendWeeklyReports(new Date('2026-11-03T08:00:00Z'));

      expect(sentCount).toBe(2);
      expect(context.mailService.sendWeeklySalesReport).toHaveBeenCalledTimes(
        2,
      );
      expect(context.mailService.sendWeeklySalesReport).toHaveBeenCalledWith(
        seller.user.email,
        expect.objectContaining({
          storeName: 'TechHub',
          periodStart: new Date('2026-10-26T00:00:00Z'),
          revenueInCents: 10000,
          orderCount: 1,
          topProducts: [
            expect.objectContaining({ name: 'Keyboard', quantitySold: 2 }),
          ],
        }),
      );
      expect(context.mailService.sendWeeklySalesReport).toHaveBeenCalledWith(
        otherSeller.user.email,
        expect.objectContaining({ revenueInCents: 0, orderCount: 0 }),
      );
    });
  });
});
