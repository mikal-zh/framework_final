import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { OrderStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { MailService } from '../src/mail/mail.service';
import { sleep } from './utils/wait-for-mock-call';

const MAILPIT_API_URL = 'http://localhost:8025/api/v1';
const MAILPIT_POLL_ATTEMPTS = 20;
const MAILPIT_POLL_INTERVAL_MS = 100;

interface MailpitMessageSummary {
  ID: string;
  Subject: string;
}

/**
 * Waits until Mailpit has received an email for the recipient, then returns its subject and HTML.
 */
async function readLastEmailSentTo(
  recipientEmail: string,
): Promise<{ subject: string; html: string }> {
  for (let attempt = 0; attempt < MAILPIT_POLL_ATTEMPTS; attempt++) {
    const searchResponse = await fetch(
      `${MAILPIT_API_URL}/search?query=${encodeURIComponent(`to:${recipientEmail}`)}`,
    );
    const searchResult = (await searchResponse.json()) as {
      messages: MailpitMessageSummary[];
    };
    if (searchResult.messages.length > 0) {
      const message = searchResult.messages[0];
      const messageResponse = await fetch(
        `${MAILPIT_API_URL}/message/${message.ID}`,
      );
      const messageDetail = (await messageResponse.json()) as { HTML: string };
      return { subject: message.Subject, html: messageDetail.HTML };
    }
    await sleep(MAILPIT_POLL_INTERVAL_MS);
  }
  throw new Error(`No email received by ${recipientEmail}`);
}

/**
 * Real SMTP delivery to the Mailpit container started by docker compose:
 * checks that every Handlebars template renders and that prices and dates are formatted.
 */
describe('MailService with Mailpit (e2e)', () => {
  let mailService: MailService;

  const uniqueRecipient = () => `mail-test-${randomUUID()}@test.local`;

  const orderEmailData = {
    orderNumber: 'ORD-20261104-000007',
    customerName: 'Alice <script>alert(1)</script>',
    storeName: 'TechHub',
    totalInCents: 12345,
    items: [
      {
        productNameSnapshot: 'Wireless Mouse',
        quantity: 2,
        subtotalInCents: 12345,
      },
    ],
    shippingAddress: {
      recipientName: 'Alice',
      street: 'Jl. Teknik Kimia',
      city: 'Surabaya',
      postalCode: '60111',
    },
  };

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    mailService = new MailService(testingModule.get(ConfigService));
    await testingModule.close();
  });

  it('sends the order confirmation with formatted prices and escaped user input', async () => {
    const recipient = uniqueRecipient();

    await mailService.sendOrderConfirmation(recipient, orderEmailData);

    const email = await readLastEmailSentTo(recipient);
    expect(email.subject).toBe('Order ORD-20261104-000007 confirmed');
    expect(email.html).toContain('$123.45');
    expect(email.html).toContain('Wireless Mouse');
    expect(email.html).not.toContain('<script>');
  });

  it('sends the new order alert to the seller', async () => {
    const recipient = uniqueRecipient();

    await mailService.sendNewOrderToSeller(recipient, orderEmailData);

    const email = await readLastEmailSentTo(recipient);
    expect(email.subject).toBe('New order ORD-20261104-000007');
    expect(email.html).toContain('2 × Wireless Mouse');
  });

  it('sends the status update with a message for the new status', async () => {
    const recipient = uniqueRecipient();

    await mailService.sendOrderStatusUpdate(recipient, {
      orderNumber: 'ORD-20261104-000007',
      customerName: 'Alice',
      storeName: 'TechHub',
      totalInCents: 500,
      status: OrderStatus.SHIPPED,
    });

    const email = await readLastEmailSentTo(recipient);
    expect(email.subject).toBe('Order ORD-20261104-000007 is shipped');
    expect(email.html).toContain('on its way');
  });

  it('sends the low stock alert', async () => {
    const recipient = uniqueRecipient();

    await mailService.sendLowStockAlert(recipient, {
      sellerName: 'Tom',
      productName: 'USB-C Charger',
      sku: 'ELE-AAAA-00003',
      stockQuantity: 4,
      threshold: 10,
    });

    const email = await readLastEmailSentTo(recipient);
    expect(email.subject).toBe('Low stock: USB-C Charger');
    expect(email.html).toContain('ELE-AAAA-00003');
  });

  it('sends the weekly report, with and without sales', async () => {
    const recipientWithSales = uniqueRecipient();
    const recipientWithoutSales = uniqueRecipient();
    const reportBase = {
      storeName: 'TechHub',
      periodStart: new Date('2026-10-26T00:00:00Z'),
      periodEnd: new Date('2026-11-01T23:59:59Z'),
    };

    await mailService.sendWeeklySalesReport(recipientWithSales, {
      ...reportBase,
      revenueInCents: 99900,
      orderCount: 3,
      topProducts: [
        { name: 'Smart Watch', quantitySold: 3, revenueInCents: 99900 },
      ],
      lowStockProducts: [{ name: 'Scented Candle', stockQuantity: 2 }],
    });
    await mailService.sendWeeklySalesReport(recipientWithoutSales, {
      ...reportBase,
      revenueInCents: 0,
      orderCount: 0,
      topProducts: [],
      lowStockProducts: [],
    });

    const reportWithSales = await readLastEmailSentTo(recipientWithSales);
    expect(reportWithSales.html).toContain('$999.00');
    expect(reportWithSales.html).toContain('26 Oct 2026');
    expect(reportWithSales.html).toContain('Scented Candle');
    const reportWithoutSales = await readLastEmailSentTo(recipientWithoutSales);
    expect(reportWithoutSales.html).toContain('No sales this week');
    expect(reportWithoutSales.html).toContain('well stocked');
  });
});
