import { addDays, startOfUtcDay } from '../common/utils/date-range';

export const DASHBOARD_PERIODS = ['day', 'week', 'month'] as const;
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number];

const DAYS_PER_WEEK = 7;
const SUNDAY_INDEX = 0;
const DAYS_FROM_SUNDAY_TO_MONDAY = 6;

export interface DateRange {
  start: Date;
  end: Date;
}

export interface PeriodBounds {
  current: DateRange;
  previous: DateRange;
}

/**
 * Computes the calendar period containing `now` and the complete period just before it, in UTC.
 * Ranges are half-open: `start` included, `end` excluded.
 *
 * - day   : today from midnight, compared with yesterday;
 * - week  : this week from Monday, compared with last week (Monday → Monday);
 * - month : this month from the 1st, compared with last month.
 *
 * Pure function: `now` is a parameter, so tests can use any fixed date.
 *
 * @param period - Granularity of the period.
 * @param now - Reference date.
 * @returns The current and previous ranges.
 */
export function getPeriodBounds(
  period: DashboardPeriod,
  now: Date,
): PeriodBounds {
  if (period === 'day') {
    const today = startOfUtcDay(now);
    return {
      current: { start: today, end: addDays(today, 1) },
      previous: { start: addDays(today, -1), end: today },
    };
  }
  if (period === 'week') {
    const monday = startOfUtcWeek(now);
    return {
      current: { start: monday, end: addDays(monday, DAYS_PER_WEEK) },
      previous: { start: addDays(monday, -DAYS_PER_WEEK), end: monday },
    };
  }
  const firstOfMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  return {
    current: {
      start: firstOfMonth,
      end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
    },
    previous: {
      start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)),
      end: firstOfMonth,
    },
  };
}

/**
 * Returns Monday 00:00 UTC of the week containing `date` (ISO weeks start on Monday).
 *
 * @param date - Any instant.
 * @returns The Monday starting that week.
 */
export function startOfUtcWeek(date: Date): Date {
  const dayOfWeek = date.getUTCDay();
  const daysSinceMonday =
    dayOfWeek === SUNDAY_INDEX ? DAYS_FROM_SUNDAY_TO_MONDAY : dayOfWeek - 1;
  return addDays(startOfUtcDay(date), -daysSinceMonday);
}
