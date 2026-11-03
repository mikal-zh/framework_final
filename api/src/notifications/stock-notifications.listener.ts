import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { LOW_STOCK_THRESHOLD } from '../common/constants';
import { SHOP_EVENTS, StockLowEvent } from '../events/shop-events';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Sends the low stock email to the seller when a `stock.low` event is emitted.
 * The "only once" rule is enforced upstream by `StockAlertService` (lowStockAlertSentAt).
 */
@Injectable()
export class StockNotificationsListener {
  private readonly logger = new Logger(StockNotificationsListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  /**
   * Emails the seller of the product that went below the threshold.
   *
   * @param stockLowEvent - Product id and the stock at the time of the event.
   */
  @OnEvent(SHOP_EVENTS.stockLow, { async: true })
  async handleStockLow(stockLowEvent: StockLowEvent): Promise<void> {
    try {
      const product = await this.prisma.product.findUniqueOrThrow({
        where: { id: stockLowEvent.productId },
        include: { seller: { select: { fullName: true, email: true } } },
      });
      await this.mailService.sendLowStockAlert(product.seller.email, {
        sellerName: product.seller.fullName,
        productName: product.name,
        sku: product.sku,
        stockQuantity: stockLowEvent.stockQuantity,
        threshold: LOW_STOCK_THRESHOLD,
      });
    } catch (error) {
      this.logger.error(
        `Low stock email failed for ${stockLowEvent.productId}: ${String(error)}`,
      );
    }
  }
}
