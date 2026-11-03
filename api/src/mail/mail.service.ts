import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrderStatus } from '@prisma/client';
import Handlebars from 'handlebars';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTransport, Transporter } from 'nodemailer';
import { EnvironmentVariables } from '../config/environment.validation';
import {
  LowStockEmailData,
  OrderEmailData,
  OrderStatusEmailData,
  WeeklyReportEmailData,
} from './mail.types';

const TEMPLATES_DIRECTORY = join(__dirname, 'templates');
const CENTS_PER_UNIT = 100;

type TemplateName =
  | 'order-confirmation'
  | 'new-order-seller'
  | 'order-status-update'
  | 'low-stock-alert'
  | 'weekly-sales-report';

const STATUS_MESSAGES: Partial<Record<OrderStatus, string>> = {
  [OrderStatus.SHIPPED]:
    'Good news: your order has been shipped and is on its way.',
  [OrderStatus.DELIVERED]:
    'Your order has been delivered. Enjoy your purchase!',
  [OrderStatus.CANCELLED]:
    'Your order has been cancelled. If you already paid, you will be refunded.',
};

const priceFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

Handlebars.registerHelper('formatPrice', (priceInCents: number) =>
  priceFormatter.format(priceInCents / CENTS_PER_UNIT),
);
Handlebars.registerHelper('formatDate', (date: Date) =>
  dateFormatter.format(date),
);

/**
 * Sends the transactional emails of the shop through SMTP (Mailpit in development).
 * Each public method corresponds to one email and one Handlebars template in `./templates`.
 * Templates are compiled once and cached.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly sender: string;
  private readonly compiledTemplates = new Map<
    string,
    HandlebarsTemplateDelegate
  >();

  constructor(configService: ConfigService<EnvironmentVariables, true>) {
    this.transporter = createTransport({
      host: configService.get('SMTP_HOST', { infer: true }),
      port: configService.get('SMTP_PORT', { infer: true }),
      secure: false,
    });
    this.sender = configService.get('MAIL_FROM', { infer: true });
  }

  /**
   * Confirms a new order to the customer.
   *
   * @param recipientEmail - Customer email.
   * @param orderEmailData - Order details.
   */
  async sendOrderConfirmation(
    recipientEmail: string,
    orderEmailData: OrderEmailData,
  ): Promise<void> {
    await this.send(
      recipientEmail,
      `Order ${orderEmailData.orderNumber} confirmed`,
      'order-confirmation',
      orderEmailData,
    );
  }

  /**
   * Tells the seller a new order was placed for their store.
   *
   * @param recipientEmail - Seller email.
   * @param orderEmailData - Order details.
   */
  async sendNewOrderToSeller(
    recipientEmail: string,
    orderEmailData: OrderEmailData,
  ): Promise<void> {
    await this.send(
      recipientEmail,
      `New order ${orderEmailData.orderNumber}`,
      'new-order-seller',
      orderEmailData,
    );
  }

  /**
   * Tells the customer their order was shipped, delivered or cancelled.
   *
   * @param recipientEmail - Customer email.
   * @param orderStatusEmailData - Order and its new status.
   */
  async sendOrderStatusUpdate(
    recipientEmail: string,
    orderStatusEmailData: OrderStatusEmailData,
  ): Promise<void> {
    const statusLabel = orderStatusEmailData.status.toLowerCase();
    await this.send(
      recipientEmail,
      `Order ${orderStatusEmailData.orderNumber} is ${statusLabel}`,
      'order-status-update',
      {
        ...orderStatusEmailData,
        statusLabel,
        message: STATUS_MESSAGES[orderStatusEmailData.status] ?? '',
      },
    );
  }

  /**
   * Warns the seller that a product is running out.
   *
   * @param recipientEmail - Seller email.
   * @param lowStockEmailData - Product and remaining stock.
   */
  async sendLowStockAlert(
    recipientEmail: string,
    lowStockEmailData: LowStockEmailData,
  ): Promise<void> {
    await this.send(
      recipientEmail,
      `Low stock: ${lowStockEmailData.productName}`,
      'low-stock-alert',
      lowStockEmailData,
    );
  }

  /**
   * Sends the weekly sales summary to a seller.
   *
   * @param recipientEmail - Seller email.
   * @param weeklyReportEmailData - Figures of the past week.
   */
  async sendWeeklySalesReport(
    recipientEmail: string,
    weeklyReportEmailData: WeeklyReportEmailData,
  ): Promise<void> {
    await this.send(
      recipientEmail,
      `Your weekly sales report — ${weeklyReportEmailData.storeName}`,
      'weekly-sales-report',
      weeklyReportEmailData,
    );
  }

  /**
   * Renders a template inside the common layout and sends it.
   *
   * @param recipientEmail - Destination address.
   * @param subject - Email subject.
   * @param templateName - Template file name without extension.
   * @param templateData - Values used by the template.
   */
  private async send(
    recipientEmail: string,
    subject: string,
    templateName: TemplateName,
    templateData: object,
  ): Promise<void> {
    const body = this.getTemplate(templateName)(templateData);
    const html = this.getTemplate('layout')({ body });
    await this.transporter.sendMail({
      from: this.sender,
      to: recipientEmail,
      subject,
      html,
    });
    this.logger.log(`Sent "${subject}" to ${recipientEmail}`);
  }

  /**
   * Loads and compiles a template the first time it is used.
   *
   * @param templateName - Template file name without extension.
   * @returns The compiled template.
   */
  private getTemplate(templateName: string): HandlebarsTemplateDelegate {
    const cachedTemplate = this.compiledTemplates.get(templateName);
    if (cachedTemplate !== undefined) {
      return cachedTemplate;
    }
    const source = readFileSync(
      join(TEMPLATES_DIRECTORY, `${templateName}.hbs`),
      'utf8',
    );
    const compiledTemplate = Handlebars.compile(source);
    this.compiledTemplates.set(templateName, compiledTemplate);
    return compiledTemplate;
  }
}
