import type { OrderStatus } from '../api/types';
import type { BadgeTone } from '../components/ui/Layout';

/**
 * Status changes a seller may perform, mirroring `ALLOWED_TRANSITIONS` of the API
 * (`api/src/orders/order-status-transitions.ts`). The API stays the source of truth (409 otherwise);
 * this copy only decides which buttons to show.
 */
export const SELLER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const STATUS_BADGE_TONES: Record<OrderStatus, BadgeTone> = {
  PENDING: 'warning',
  PROCESSING: 'info',
  SHIPPED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'danger',
};

export const SELLER_ACTION_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Back to pending',
  PROCESSING: 'Start processing',
  SHIPPED: 'Mark as shipped',
  DELIVERED: 'Mark as delivered',
  CANCELLED: 'Cancel order',
};

/**
 * Tells whether a customer can still cancel an order (only while it is pending).
 */
export function canCustomerCancel(status: OrderStatus): boolean {
  return status === 'PENDING';
}
