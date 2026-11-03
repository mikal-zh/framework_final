import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { startOfUtcDay } from '../common/utils/date-range';

const SEQUENCE_DIGITS = 6;

/**
 * Generates human-readable order numbers such as `ORD-20261103-000042`.
 */
@Injectable()
export class OrderNumberGenerator {
  /**
   * Returns the next order number of the current UTC day.
   *
   * The sequence comes from one `DailyOrderCounter` row per day, incremented with an upsert.
   * Prisma turns this upsert into a single `INSERT ... ON CONFLICT DO UPDATE` statement, and
   * PostgreSQL locks the row until the checkout transaction ends: two simultaneous checkouts
   * therefore always get different numbers.
   *
   * @param transaction - Client of the running checkout transaction.
   * @param now - Current date (a parameter so tests can control it).
   * @returns The new order number.
   */
  async next(
    transaction: Prisma.TransactionClient,
    now: Date = new Date(),
  ): Promise<string> {
    const day = startOfUtcDay(now);
    const counter = await transaction.dailyOrderCounter.upsert({
      where: { date: day },
      create: { date: day, lastSequence: 1 },
      update: { lastSequence: { increment: 1 } },
    });
    return formatOrderNumber(day, counter.lastSequence);
  }
}

/**
 * Formats an order number from its day and its sequence within that day.
 *
 * @param day - Day of the order (UTC).
 * @param sequence - Position of the order in that day.
 * @returns For example `ORD-20261103-000042`.
 */
export function formatOrderNumber(day: Date, sequence: number): string {
  const compactDate = day.toISOString().slice(0, 10).replace(/-/g, '');
  return `ORD-${compactDate}-${String(sequence).padStart(SEQUENCE_DIGITS, '0')}`;
}
