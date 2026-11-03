import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MILLISECONDS_PER_DAY } from '../constants';

/**
 * Converts `from` / `to` query dates (`YYYY-MM-DD`, UTC) into a Prisma filter on a date column.
 * `to` is inclusive: an order placed at 23:59 on the `to` day is included,
 * which is why the upper bound is "strictly before the next day".
 *
 * @param from - First day included, or undefined for no lower bound.
 * @param to - Last day included, or undefined for no upper bound.
 * @returns A filter such as `{ gte: 2026-11-01T00:00Z, lt: 2026-11-04T00:00Z }`, or undefined.
 * @throws BadRequestException if `from` is after `to`.
 */
export function buildDateRangeFilter(
  from: string | undefined,
  to: string | undefined,
): Prisma.DateTimeFilter | undefined {
  if (from === undefined && to === undefined) {
    return undefined;
  }
  const lowerBound = from === undefined ? undefined : parseUtcDay(from);
  const upperBound = to === undefined ? undefined : addDays(parseUtcDay(to), 1);
  if (
    lowerBound !== undefined &&
    upperBound !== undefined &&
    lowerBound >= upperBound
  ) {
    throw new BadRequestException('"from" must be before or equal to "to"');
  }
  return { gte: lowerBound, lt: upperBound };
}

/**
 * Parses a `YYYY-MM-DD` string as midnight UTC.
 *
 * @param isoDay - Day in ISO format.
 * @returns The corresponding Date.
 */
export function parseUtcDay(isoDay: string): Date {
  return new Date(`${isoDay}T00:00:00.000Z`);
}

/**
 * Returns midnight UTC of the day containing `date`.
 *
 * @param date - Any instant.
 * @returns The start of that UTC day.
 */
export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/**
 * Adds a number of days to a date.
 *
 * @param date - Starting date.
 * @param dayCount - Days to add (can be negative).
 * @returns A new Date.
 */
export function addDays(date: Date, dayCount: number): Date {
  return new Date(date.getTime() + dayCount * MILLISECONDS_PER_DAY);
}
