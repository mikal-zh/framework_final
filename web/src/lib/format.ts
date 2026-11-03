const CENTS_PER_UNIT = 100;

const priceFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

/**
 * Formats an integer amount of cents as a price: `12900` → `$129.00`.
 */
export function formatPrice(priceInCents: number): string {
  return priceFormatter.format(priceInCents / CENTS_PER_UNIT);
}

/**
 * Converts a price typed by a user in units (`129.9`) into integer cents (`12990`).
 */
export function unitsToCents(priceInUnits: number): number {
  return Math.round(priceInUnits * CENTS_PER_UNIT);
}

/**
 * Converts integer cents into units for form inputs: `12990` → `129.9`.
 */
export function centsToUnits(priceInCents: number): number {
  return priceInCents / CENTS_PER_UNIT;
}

/**
 * Formats an ISO date as a short UTC date: `3 Nov 2026`.
 */
export function formatDate(isoDate: string): string {
  return dateFormatter.format(new Date(isoDate));
}

/**
 * Formats an ISO date with time, in UTC like the API.
 */
export function formatDateTime(isoDate: string): string {
  return dateTimeFormatter.format(new Date(isoDate));
}

/**
 * Turns `IN_PROGRESS`-style enum values into readable labels: `In progress`.
 */
export function humanizeEnum(value: string): string {
  const lowerCased = value.toLowerCase().replace(/_/g, ' ');
  return lowerCased.charAt(0).toUpperCase() + lowerCased.slice(1);
}
