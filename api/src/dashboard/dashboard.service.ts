import { BadRequestException, Injectable } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import {
  addDays,
  parseUtcDay,
  startOfUtcDay,
} from '../common/utils/date-range';
import { PrismaService } from '../prisma/prisma.service';
import { ProductDto } from '../products/dto/product.dto';
import { ProductPresenter } from '../products/product-presenter.service';
import { PRODUCT_RELATIONS_WITH_COVER_IMAGE } from '../products/product.queries';
import {
  SalesTrendQueryDto,
  TopProductsQueryDto,
} from './dto/dashboard-query.dto';
import {
  DashboardSummaryDto,
  SalesTrendPointDto,
  StatusCountDto,
  TopProductDto,
} from './dto/dashboard-response.dto';
import { DashboardPeriod, getPeriodBounds } from './period-bounds';
import { SalesStatisticsService } from './sales-statistics.service';

const DEFAULT_TREND_DAYS = 30;
const MAX_TREND_DAYS = 731;

/**
 * Figures of the seller sales dashboard. All dates are UTC and cancelled orders never count as revenue.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly salesStatisticsService: SalesStatisticsService,
    private readonly productPresenter: ProductPresenter,
  ) {}

  /**
   * Revenue and order count of the current calendar period, compared with the previous one.
   *
   * @param sellerId - Authenticated seller.
   * @param period - `day`, `week` or `month`.
   * @param now - Reference date (a parameter so tests can fix it).
   * @returns Current and previous totals.
   */
  async getSummary(
    sellerId: string,
    period: DashboardPeriod,
    now: Date = new Date(),
  ): Promise<DashboardSummaryDto> {
    const bounds = getPeriodBounds(period, now);
    const [current, previous] = await Promise.all([
      this.salesStatisticsService.computeRevenue(sellerId, bounds.current),
      this.salesStatisticsService.computeRevenue(sellerId, bounds.previous),
    ]);
    return {
      period,
      periodStart: bounds.current.start,
      periodEnd: bounds.current.end,
      totalRevenueInCents: current.revenueInCents,
      orderCount: current.orderCount,
      previousRevenueInCents: previous.revenueInCents,
      previousOrderCount: previous.orderCount,
    };
  }

  /**
   * Revenue and order count per day, week or month, including periods without any sale (0).
   *
   * The query is raw SQL because Prisma cannot group by `date_trunc`. Every value is a bound
   * parameter (`${...}` in a tagged template), never concatenated text, so SQL injection is impossible;
   * the granularity is also restricted to a whitelist by the DTO.
   * `COUNT` and `SUM` are cast to `int`, otherwise PostgreSQL returns `bigint`, which JSON cannot serialise.
   *
   * @param sellerId - Authenticated seller.
   * @param query - Date range and granularity.
   * @param now - Reference date used when no range is given.
   * @returns One point per period, oldest first.
   * @throws BadRequestException if the range is inverted or longer than two years.
   */
  async getSalesTrend(
    sellerId: string,
    query: SalesTrendQueryDto,
    now: Date = new Date(),
  ): Promise<SalesTrendPointDto[]> {
    const lastDay = query.to ? parseUtcDay(query.to) : startOfUtcDay(now);
    const firstDay = query.from
      ? parseUtcDay(query.from)
      : addDays(lastDay, 1 - DEFAULT_TREND_DAYS);
    assertValidTrendRange(firstDay, lastDay);
    const intervalStep = `1 ${query.granularity}`;
    return this.prisma.$queryRaw<SalesTrendPointDto[]>`
      SELECT
        period.period_start AS "periodStart",
        COALESCE(SUM(o."totalInCents"), 0)::int AS "revenueInCents",
        COUNT(o.id)::int AS "orderCount"
      FROM generate_series(
        date_trunc(${query.granularity}, ${firstDay}::timestamp),
        date_trunc(${query.granularity}, ${lastDay}::timestamp),
        ${intervalStep}::interval
      ) AS period(period_start)
      LEFT JOIN "Order" o
        ON o."sellerId" = ${sellerId}::uuid
        AND o.status <> 'CANCELLED'
        AND o."createdAt" >= ${firstDay}::timestamp
        AND o."createdAt" < ${addDays(lastDay, 1)}::timestamp
        AND date_trunc(${query.granularity}, o."createdAt") = period.period_start
      GROUP BY period.period_start
      ORDER BY period.period_start
    `;
  }

  /**
   * Best-selling products of the seller since the shop opened.
   *
   * @param sellerId - Authenticated seller.
   * @param query - Number of products to return.
   * @returns The products ranked by quantity sold.
   */
  getTopProducts(
    sellerId: string,
    query: TopProductsQueryDto,
  ): Promise<TopProductDto[]> {
    return this.salesStatisticsService.findTopProducts(
      sellerId,
      undefined,
      query.limit,
    );
  }

  /**
   * Number of orders in each status, every status listed even when its count is 0.
   *
   * @param sellerId - Authenticated seller.
   * @returns One entry per status, in lifecycle order.
   */
  async getStatusBreakdown(sellerId: string): Promise<StatusCountDto[]> {
    const groupedOrders = await this.prisma.order.groupBy({
      by: ['status'],
      where: { sellerId },
      _count: { _all: true },
    });
    const countByStatus = new Map(
      groupedOrders.map((group) => [group.status, group._count._all]),
    );
    return Object.values(OrderStatus).map((status) => ({
      status,
      count: countByStatus.get(status) ?? 0,
    }));
  }

  /**
   * Active products of the seller below the low stock threshold.
   *
   * @param sellerId - Authenticated seller.
   * @returns The products, lowest stock first.
   */
  async getLowStockProducts(sellerId: string): Promise<ProductDto[]> {
    const lowStockProducts =
      await this.salesStatisticsService.findLowStockProducts(sellerId);
    const productsWithRelations = await this.prisma.product.findMany({
      where: { id: { in: lowStockProducts.map((product) => product.id) } },
      include: PRODUCT_RELATIONS_WITH_COVER_IMAGE,
      orderBy: [{ stockQuantity: 'asc' }, { name: 'asc' }],
    });
    return productsWithRelations.map((product) =>
      this.productPresenter.present(product),
    );
  }
}

/**
 * Refuses inverted or excessively long trend ranges (they would generate thousands of points).
 *
 * @param firstDay - First day included.
 * @param lastDay - Last day included.
 * @throws BadRequestException when the range is invalid.
 */
function assertValidTrendRange(firstDay: Date, lastDay: Date): void {
  if (firstDay > lastDay) {
    throw new BadRequestException('"from" must be before or equal to "to"');
  }
  if (addDays(firstDay, MAX_TREND_DAYS) < lastDay) {
    throw new BadRequestException('The range cannot exceed two years');
  }
}
