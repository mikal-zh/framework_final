import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { MailService } from '../../src/mail/mail.service';
import { PrismaService } from '../../src/prisma/prisma.service';

export type MailServiceMock = Record<
  | 'sendOrderConfirmation'
  | 'sendNewOrderToSeller'
  | 'sendOrderStatusUpdate'
  | 'sendLowStockAlert'
  | 'sendWeeklySalesReport',
  jest.Mock
>;

export interface TestContext {
  app: INestApplication<App>;
  prisma: PrismaService;
  mailService: MailServiceMock;
}

/**
 * Creates a fresh mock of every email method; each call resolves immediately.
 *
 * @returns The mock used in place of the real `MailService`.
 */
function createMailServiceMock(): MailServiceMock {
  return {
    sendOrderConfirmation: jest.fn().mockResolvedValue(undefined),
    sendNewOrderToSeller: jest.fn().mockResolvedValue(undefined),
    sendOrderStatusUpdate: jest.fn().mockResolvedValue(undefined),
    sendLowStockAlert: jest.fn().mockResolvedValue(undefined),
    sendWeeklySalesReport: jest.fn().mockResolvedValue(undefined),
  };
}

/**
 * Builds the real application (same modules, same `configureApp`) on top of the test database.
 * Only the email sending is replaced by a mock, so tests never depend on an SMTP server
 * and can check which email was sent to whom. Nest logs are turned off: some tests trigger
 * expected errors on purpose (failing SMTP server), and the assertions already check them.
 *
 * @returns The started Nest application, its Prisma client and the mail mock.
 */
export async function createTestApp(): Promise<TestContext> {
  const mailService = createMailServiceMock();
  const testingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(MailService)
    .useValue(mailService)
    .compile();

  const app = testingModule.createNestApplication<INestApplication<App>>({
    logger: false,
  });
  configureApp(app);
  await app.init();

  return { app, prisma: app.get(PrismaService), mailService };
}
