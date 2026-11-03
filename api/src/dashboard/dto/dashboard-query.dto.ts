import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { DASHBOARD_PERIODS, type DashboardPeriod } from '../period-bounds';

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_TOP_PRODUCTS = 5;
const MAX_TOP_PRODUCTS = 20;

export const TREND_GRANULARITIES = ['day', 'week', 'month'] as const;
export type TrendGranularity = (typeof TREND_GRANULARITIES)[number];

/**
 * Query string of `GET /seller/dashboard/summary`.
 */
export class SummaryQueryDto {
  @ApiPropertyOptional({ enum: DASHBOARD_PERIODS, default: 'week' })
  @IsOptional()
  @IsIn(DASHBOARD_PERIODS)
  period: DashboardPeriod = 'week';
}

/**
 * Query string of `GET /seller/dashboard/sales-trend`.
 * Without dates, the last 30 days are returned.
 */
export class SalesTrendQueryDto {
  @ApiPropertyOptional({
    example: '2026-10-01',
    description: 'First day (UTC)',
  })
  @IsOptional()
  @Matches(ISO_DAY_PATTERN, { message: 'from must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-10-31',
    description: 'Last day included (UTC)',
  })
  @IsOptional()
  @Matches(ISO_DAY_PATTERN, { message: 'to must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  to?: string;

  @ApiPropertyOptional({ enum: TREND_GRANULARITIES, default: 'day' })
  @IsOptional()
  @IsIn(TREND_GRANULARITIES)
  granularity: TrendGranularity = 'day';
}

/**
 * Query string of `GET /seller/dashboard/top-products`.
 */
export class TopProductsQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_TOP_PRODUCTS,
    default: DEFAULT_TOP_PRODUCTS,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_TOP_PRODUCTS)
  limit: number = DEFAULT_TOP_PRODUCTS;
}
