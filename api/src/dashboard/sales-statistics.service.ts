import { Injectable } from '@nestjs/common';
import { OrderStatus, Prisma, Product } from '@prisma/client';
import { LOW_STOCK_THRESHOLD } from '../common/constants';
import { PrismaService } from '../prisma/prisma.service';
import { DateRange } from './period-bounds';

export interface RevenueTotals {
  revenueInCents: number;
  orderCount: number;
}

export interface TopProductRow {
  productId: string;
  name: string;
  sku: string;
  quantitySold: number;
  revenueInCents: number;
}

/**
 * Sales figures of a seller. Shared by the dashboard endpoints and the weekly email report,
 * so both always show the same numbers.
 * Revenue only counts orders that are not cancelled (PENDING orders included).
 */
@Injectable()
export class SalesStatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sums the revenue and counts the orders of a seller in a date range.
   *
   * @param sellerId - Seller whose sales are counted.
   * @param range - Half-open date range.
   * @returns Revenue in cents and number of orders.
   */
  async computeRevenue(
    sellerId: string,
    range: DateRange,
  ): Promise<RevenueTotals> {
    const aggregate = await this.prisma.order.aggregate({
      where: buildCountedOrdersFilter(sellerId, range),
      _sum: { totalInCents: true },
      _count: { _all: true },
    });
    return {
      revenueInCents: aggregate._sum.totalInCents ?? 0,
      orderCount: aggregate._count._all,
    };
  }

  /**
   * Ranks the seller's products by quantity sold in a date range.
   * The name and SKU come from the current product (the snapshot is only for order history).
   *
   * @param sellerId - Seller whose products are ranked.
   * @param range - Half-open date range, or undefined for all time.
   * @param limit - Number of products to return.
   * @returns The best sellers, most sold first.
   */
  async findTopProducts(
    sellerId: string,
    range: DateRange | undefined,
    limit: number,
  ): Promise<TopProductRow[]> {
    const groupedItems = await this.prisma.orderItem.groupBy({
      by: ['productId'],
      where: { order: buildCountedOrdersFilter(sellerId, range) },
      _sum: { quantity: true, subtotalInCents: true },
      orderBy: [{ _sum: { quantity: 'desc' } }, { productId: 'asc' }],
      take: limit,
    });
    const products = await this.prisma.product.findMany({
      where: { id: { in: groupedItems.map((group) => group.productId) } },
      select: { id: true, name: true, sku: true },
    });
    const productsById = new Map(
      products.map((product) => [product.id, product]),
    );
    return groupedItems.map((group) => ({
      productId: group.productId,
      name: productsById.get(group.productId)?.name ?? 'Unknown product',
      sku: productsById.get(group.productId)?.sku ?? '',
      quantitySold: group._sum.quantity ?? 0,
      revenueInCents: group._sum.subtotalInCents ?? 0,
    }));
  }

  /**
   * Lists the seller's active products whose stock is below the alert threshold.
   *
   * @param sellerId - Seller whose inventory is checked.
   * @returns Low stock products, lowest stock first.
   */
  findLowStockProducts(sellerId: string): Promise<Product[]> {
    return this.prisma.product.findMany({
      where: {
        sellerId,
        isArchived: false,
        stockQuantity: { lt: LOW_STOCK_THRESHOLD },
      },
      orderBy: [{ stockQuantity: 'asc' }, { name: 'asc' }],
    });
  }
}

/**
 * Orders that count in the sales figures: the seller's non-cancelled orders in the range.
 *
 * @param sellerId - Seller.
 * @param range - Optional date range.
 * @returns The Prisma filter.
 */
function buildCountedOrdersFilter(
  sellerId: string,
  range: DateRange | undefined,
): Prisma.OrderWhereInput {
  return {
    sellerId,
    status: { not: OrderStatus.CANCELLED },
    ...(range && { createdAt: { gte: range.start, lt: range.end } }),
  };
}
