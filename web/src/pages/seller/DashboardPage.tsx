import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  fetchDashboardSummary,
  fetchLowStockProducts,
  fetchSalesTrend,
  fetchStatusBreakdown,
  fetchTopProducts,
  type TrendGranularity,
} from '../../api/dashboard.api';
import { queryKeys } from '../../api/query-keys';
import type { DashboardPeriod, SalesTrendPoint } from '../../api/types';
import { StockBadge } from '../../components/products/StockBadge';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui/Feedback';
import { Card, PageHeader } from '../../components/ui/Layout';
import { formatDate, formatPrice, humanizeEnum } from '../../lib/format';

const CHART_COLOR = '#2f6fed';
const GRID_COLOR = '#e2e8f0';
const AXIS_TEXT_COLOR = '#64748b';
const CHART_HEIGHT = 260;
const TOP_PRODUCTS_LIMIT = 5;
const CENTS_PER_UNIT = 100;
const PERCENT = 100;

const PERIOD_LABELS: Record<DashboardPeriod, { current: string; previous: string }> = {
  day: { current: 'Today', previous: 'yesterday' },
  week: { current: 'This week', previous: 'last week' },
  month: { current: 'This month', previous: 'last month' },
};

const GRANULARITY_LABELS: Record<TrendGranularity, string> = {
  day: 'Last 30 days, per day',
  week: 'Last 12 weeks, per week',
  month: 'Last 12 months, per month',
};

const TREND_DAYS_BY_GRANULARITY: Record<TrendGranularity, number> = {
  day: 30,
  week: 84,
  month: 365,
};

/**
 * Computes the `from` / `to` dates (YYYY-MM-DD, UTC) of the trend chart for a granularity.
 */
function trendRange(granularity: TrendGranularity): { from: string; to: string } {
  const today = new Date();
  const firstDay = new Date(today);
  firstDay.setUTCDate(today.getUTCDate() - TREND_DAYS_BY_GRANULARITY[granularity] + 1);
  return { from: firstDay.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10) };
}

/**
 * Formats the variation between two values as `+12%`, or `null` when there is no previous value.
 */
function formatVariation(currentValue: number, previousValue: number): string | null {
  if (previousValue === 0) {
    return null;
  }
  const variation = Math.round(((currentValue - previousValue) / previousValue) * PERCENT);
  return `${variation >= 0 ? '+' : ''}${variation}%`;
}

export function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Sales dashboard"
        description="Figures in UTC, cancelled orders excluded."
      />
      <div className="flex flex-col gap-6">
        <SummaryCards />
        <SalesTrendCard />
        <div className="grid gap-6 lg:grid-cols-2">
          <TopProductsCard />
          <StatusBreakdownCard />
        </div>
        <LowStockCard />
      </div>
    </>
  );
}

function PeriodSwitcher<Value extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Value[];
  value: Value;
  onChange: (value: Value) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-slate-100 p-1">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`rounded-md px-3 py-1 text-sm font-medium ${
            option === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }`}
        >
          {humanizeEnum(option)}
        </button>
      ))}
    </div>
  );
}

function SummaryCards() {
  const [period, setPeriod] = useState<DashboardPeriod>('week');
  const summaryQuery = useQuery({
    queryKey: [...queryKeys.dashboard, 'summary', period],
    queryFn: () => fetchDashboardSummary(period),
  });

  return (
    <section aria-label="Key figures" className="flex flex-col gap-3">
      <PeriodSwitcher
        label="Period"
        options={['day', 'week', 'month']}
        value={period}
        onChange={setPeriod}
      />
      {summaryQuery.isPending && <SkeletonRows rowCount={1} />}
      {summaryQuery.isError && (
        <ErrorState error={summaryQuery.error} onRetry={() => summaryQuery.refetch()} />
      )}
      {summaryQuery.data && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatTile
            label={`Revenue · ${PERIOD_LABELS[period].current}`}
            value={formatPrice(summaryQuery.data.totalRevenueInCents)}
            previousLabel={`${formatPrice(summaryQuery.data.previousRevenueInCents)} ${PERIOD_LABELS[period].previous}`}
            variation={formatVariation(
              summaryQuery.data.totalRevenueInCents,
              summaryQuery.data.previousRevenueInCents,
            )}
          />
          <StatTile
            label={`Orders · ${PERIOD_LABELS[period].current}`}
            value={String(summaryQuery.data.orderCount)}
            previousLabel={`${summaryQuery.data.previousOrderCount} ${PERIOD_LABELS[period].previous}`}
            variation={formatVariation(
              summaryQuery.data.orderCount,
              summaryQuery.data.previousOrderCount,
            )}
          />
        </div>
      )}
    </section>
  );
}

function StatTile({
  label,
  value,
  previousLabel,
  variation,
}: {
  label: string;
  value: string;
  previousLabel: string;
  variation: string | null;
}) {
  const isPositive = variation !== null && !variation.startsWith('-');
  return (
    <Card>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-2 text-sm text-slate-500">
        {variation !== null && (
          <span
            className={`mr-2 font-semibold ${isPositive ? 'text-emerald-700' : 'text-red-700'}`}
          >
            {isPositive ? '▲' : '▼'} {variation}
          </span>
        )}
        vs {previousLabel}
      </p>
    </Card>
  );
}

function TrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: SalesTrendPoint }[];
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-md">
      <p className="text-slate-500">{formatDate(point.periodStart)}</p>
      <p className="font-semibold text-slate-900">{formatPrice(point.revenueInCents)}</p>
      <p className="text-slate-600">{point.orderCount} order(s)</p>
    </div>
  );
}

function SalesTrendCard() {
  const [granularity, setGranularity] = useState<TrendGranularity>('day');
  const range = trendRange(granularity);
  const trendQuery = useQuery({
    queryKey: [...queryKeys.dashboard, 'trend', granularity],
    queryFn: () => fetchSalesTrend(granularity, range.from, range.to),
  });

  return (
    <Card>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold">Revenue</h2>
          <p className="text-sm text-slate-500">{GRANULARITY_LABELS[granularity]}</p>
        </div>
        <PeriodSwitcher
          label="Granularity"
          options={['day', 'week', 'month']}
          value={granularity}
          onChange={setGranularity}
        />
      </div>
      {trendQuery.isPending && <SkeletonRows rowCount={3} />}
      {trendQuery.isError && (
        <ErrorState error={trendQuery.error} onRetry={() => trendQuery.refetch()} />
      )}
      {trendQuery.data && (
        <div style={{ height: CHART_HEIGHT }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendQuery.data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={GRID_COLOR} vertical={false} />
              <XAxis
                dataKey="periodStart"
                tickFormatter={(isoDate: string) => formatDate(isoDate)}
                tick={{ fill: AXIS_TEXT_COLOR, fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: GRID_COLOR }}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(cents: number) => `$${Math.round(cents / CENTS_PER_UNIT)}`}
                tick={{ fill: AXIS_TEXT_COLOR, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={64}
              />
              <Tooltip content={<TrendTooltip />} cursor={{ stroke: AXIS_TEXT_COLOR }} />
              <Line
                type="monotone"
                dataKey="revenueInCents"
                name="Revenue"
                stroke={CHART_COLOR}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function TopProductsCard() {
  const topProductsQuery = useQuery({
    queryKey: [...queryKeys.dashboard, 'top-products'],
    queryFn: () => fetchTopProducts(TOP_PRODUCTS_LIMIT),
  });

  return (
    <Card>
      <h2 className="font-semibold">Top-selling products</h2>
      <p className="mb-4 text-sm text-slate-500">Units sold, all time</p>
      {topProductsQuery.isPending && <SkeletonRows rowCount={3} />}
      {topProductsQuery.isError && (
        <ErrorState error={topProductsQuery.error} onRetry={() => topProductsQuery.refetch()} />
      )}
      {topProductsQuery.data?.length === 0 && <EmptyState title="No sales yet" />}
      {topProductsQuery.data && topProductsQuery.data.length > 0 && (
        <div style={{ height: CHART_HEIGHT }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topProductsQuery.data}
              layout="vertical"
              margin={{ top: 0, right: 24, bottom: 0, left: 0 }}
            >
              <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fill: AXIS_TEXT_COLOR, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={150}
                tick={{ fill: '#334155', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                formatter={(quantity, _name, item) => [
                  `${String(quantity)} units · ${formatPrice((item.payload as { revenueInCents: number }).revenueInCents)}`,
                  'Sold',
                ]}
              />
              <Bar dataKey="quantitySold" fill={CHART_COLOR} radius={[0, 4, 4, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function StatusBreakdownCard() {
  const statusQuery = useQuery({
    queryKey: [...queryKeys.dashboard, 'status-breakdown'],
    queryFn: fetchStatusBreakdown,
  });
  const chartData = statusQuery.data?.map((statusCount) => ({
    label: humanizeEnum(statusCount.status),
    count: statusCount.count,
  }));

  return (
    <Card>
      <h2 className="font-semibold">Orders by status</h2>
      <p className="mb-4 text-sm text-slate-500">All your orders</p>
      {statusQuery.isPending && <SkeletonRows rowCount={3} />}
      {statusQuery.isError && (
        <ErrorState error={statusQuery.error} onRetry={() => statusQuery.refetch()} />
      )}
      {chartData && (
        <div style={{ height: CHART_HEIGHT }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={GRID_COLOR} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#334155', fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: GRID_COLOR }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: AXIS_TEXT_COLOR, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={32}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                formatter={(count) => [String(count), 'Orders']}
              />
              <Bar
                dataKey="count"
                fill={CHART_COLOR}
                radius={[4, 4, 0, 0]}
                barSize={28}
                label={{ position: 'top', fill: '#334155', fontSize: 12 }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function LowStockCard() {
  const lowStockQuery = useQuery({
    queryKey: [...queryKeys.dashboard, 'low-stock'],
    queryFn: fetchLowStockProducts,
  });

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Inventory alerts</h2>
          <p className="text-sm text-slate-500">Products below 10 units</p>
        </div>
        <Link to="/seller/inventory" className="text-sm font-medium text-brand-600 hover:underline">
          Manage inventory →
        </Link>
      </div>
      {lowStockQuery.isPending && <SkeletonRows rowCount={2} />}
      {lowStockQuery.isError && (
        <ErrorState error={lowStockQuery.error} onRetry={() => lowStockQuery.refetch()} />
      )}
      {lowStockQuery.data?.length === 0 && (
        <p className="text-sm text-slate-500">All products are well stocked. ✓</p>
      )}
      {lowStockQuery.data && lowStockQuery.data.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {lowStockQuery.data.map((product) => (
            <li key={product.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                <span className="font-medium">{product.name}</span>{' '}
                <span className="font-mono text-xs text-slate-500">{product.sku}</span>
              </span>
              <StockBadge product={product} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
