import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { DASHBOARD_PERIODS, type DashboardPeriod } from '../period-bounds';

/**
 * Revenue and order count of the current period and of the previous one.
 */
export class DashboardSummaryDto {
  @ApiProperty({ enum: DASHBOARD_PERIODS })
  period!: DashboardPeriod;

  @ApiProperty({ description: 'Start of the current period (UTC)' })
  periodStart!: Date;

  @ApiProperty({ description: 'End of the current period, excluded (UTC)' })
  periodEnd!: Date;

  @ApiProperty({ example: 125000 })
  totalRevenueInCents!: number;

  @ApiProperty({ example: 14 })
  orderCount!: number;

  @ApiProperty({ example: 98000 })
  previousRevenueInCents!: number;

  @ApiProperty({ example: 11 })
  previousOrderCount!: number;
}

/**
 * One point of the sales trend chart.
 */
export class SalesTrendPointDto {
  @ApiProperty()
  periodStart!: Date;

  @ApiProperty({ example: 25998 })
  revenueInCents!: number;

  @ApiProperty({ example: 3 })
  orderCount!: number;
}

/**
 * A product of the best-sellers ranking.
 */
export class TopProductDto {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ example: 'Wireless Headphones' })
  name!: string;

  @ApiProperty({ example: 'ELE-7F3A-00001' })
  sku!: string;

  @ApiProperty({ example: 17 })
  quantitySold!: number;

  @ApiProperty({ example: 152983 })
  revenueInCents!: number;
}

/**
 * Number of orders in one status.
 */
export class StatusCountDto {
  @ApiProperty({ enum: OrderStatus })
  status!: OrderStatus;

  @ApiProperty({ example: 4 })
  count!: number;
}
