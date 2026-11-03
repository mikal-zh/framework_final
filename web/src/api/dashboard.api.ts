import { httpClient } from './http-client';
import type {
  DashboardPeriod,
  DashboardSummary,
  Product,
  SalesTrendPoint,
  StatusCount,
  TopProduct,
} from './types';

export type TrendGranularity = 'day' | 'week' | 'month';

/**
 * Revenue and order count of the current period (day, week or month) and of the previous one.
 */
export async function fetchDashboardSummary(period: DashboardPeriod): Promise<DashboardSummary> {
  const response = await httpClient.get<DashboardSummary>('/seller/dashboard/summary', {
    params: { period },
  });
  return response.data;
}

/**
 * Revenue per period for the trend chart (last 30 days by default).
 */
export async function fetchSalesTrend(
  granularity: TrendGranularity,
  from?: string,
  to?: string,
): Promise<SalesTrendPoint[]> {
  const response = await httpClient.get<SalesTrendPoint[]>('/seller/dashboard/sales-trend', {
    params: { granularity, from, to },
  });
  return response.data;
}

/**
 * Best-selling products of the seller.
 */
export async function fetchTopProducts(limit: number): Promise<TopProduct[]> {
  const response = await httpClient.get<TopProduct[]>('/seller/dashboard/top-products', {
    params: { limit },
  });
  return response.data;
}

/**
 * Number of orders per status.
 */
export async function fetchStatusBreakdown(): Promise<StatusCount[]> {
  const response = await httpClient.get<StatusCount[]>('/seller/dashboard/status-breakdown');
  return response.data;
}

/**
 * Products below the low stock threshold.
 */
export async function fetchLowStockProducts(): Promise<Product[]> {
  const response = await httpClient.get<Product[]>('/seller/dashboard/low-stock');
  return response.data;
}
