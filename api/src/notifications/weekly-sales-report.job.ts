import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Role } from '@prisma/client';
import { getPeriodBounds } from '../dashboard/period-bounds';
import { SalesStatisticsService } from '../dashboard/sales-statistics.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

const EVERY_MONDAY_AT_8_AM = '0 8 * * 1';
const TOP_PRODUCTS_IN_REPORT = 3;

/**
 * Scheduled job: every Monday at 08:00 UTC, each active seller receives the sales report
 * of the previous calendar week (Monday 00:00 → Monday 00:00, UTC), the same range the dashboard uses.
 */
@Injectable()
export class WeeklySalesReportJob {
  private readonly logger = new Logger(WeeklySalesReportJob.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly salesStatisticsService: SalesStatisticsService,
    private readonly mailService: MailService,
  ) {}

  /**
   * Entry point called by the scheduler.
   */
  @Cron(EVERY_MONDAY_AT_8_AM, { timeZone: 'UTC' })
  async handleCron(): Promise<void> {
    const sentCount = await this.sendWeeklyReports();
    this.logger.log(`Weekly sales report sent to ${sentCount} seller(s)`);
  }

  /**
   * Builds and sends the report to every seller who is not suspended.
   * Public so it can be called directly from tests or manually.
   *
   * @param now - Reference date; the report covers the calendar week before it.
   * @returns The number of reports sent.
   */
  async sendWeeklyReports(now: Date = new Date()): Promise<number> {
    const lastWeek = getPeriodBounds('week', now).previous;
    const sellers = await this.prisma.user.findMany({
      where: { role: Role.SELLER, isSuspended: false },
    });
    for (const seller of sellers) {
      const [revenue, topProducts, lowStockProducts] = await Promise.all([
        this.salesStatisticsService.computeRevenue(seller.id, lastWeek),
        this.salesStatisticsService.findTopProducts(
          seller.id,
          lastWeek,
          TOP_PRODUCTS_IN_REPORT,
        ),
        this.salesStatisticsService.findLowStockProducts(seller.id),
      ]);
      await this.mailService.sendWeeklySalesReport(seller.email, {
        storeName: seller.storeName ?? seller.fullName,
        periodStart: lastWeek.start,
        periodEnd: new Date(lastWeek.end.getTime() - 1),
        revenueInCents: revenue.revenueInCents,
        orderCount: revenue.orderCount,
        topProducts,
        lowStockProducts,
      });
    }
    return sellers.length;
  }
}
