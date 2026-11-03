import { ConflictException } from '@nestjs/common';
import { OrderStatus, Role } from '@prisma/client';

type TransitionTable = Partial<Record<OrderStatus, OrderStatus[]>>;

/**
 * Order state machine: which status each role may move an order to, from each status.
 *
 * ```
 * PENDING ──► PROCESSING ──► SHIPPED ──► DELIVERED
 *    │             │
 *    └──► CANCELLED ◄┘
 * ```
 *
 * - A customer may only cancel a PENDING order.
 * - A seller moves the order forward, and may cancel it while it is PENDING or PROCESSING.
 * - DELIVERED and CANCELLED are final.
 */
export const ALLOWED_TRANSITIONS: Record<Role, TransitionTable> = {
  [Role.CUSTOMER]: {
    [OrderStatus.PENDING]: [OrderStatus.CANCELLED],
  },
  [Role.SELLER]: {
    [OrderStatus.PENDING]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
    [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
    [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
  },
  [Role.ADMIN]: {},
};

/**
 * Lists the statuses a role can move an order to from its current status.
 *
 * @param fromStatus - Current status of the order.
 * @param actorRole - Role of the user acting on the order.
 * @returns The reachable statuses (empty when none).
 */
export function getAllowedNextStatuses(
  fromStatus: OrderStatus,
  actorRole: Role,
): OrderStatus[] {
  return ALLOWED_TRANSITIONS[actorRole][fromStatus] ?? [];
}

/**
 * Throws when a status change is not allowed by the state machine.
 * Pure function: no database access, easy to read and to test.
 *
 * @param fromStatus - Current status of the order.
 * @param toStatus - Requested status.
 * @param actorRole - Role of the user asking for the change.
 * @throws ConflictException (409) for any transition outside the table.
 */
export function assertStatusTransition(
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  actorRole: Role,
): void {
  if (!getAllowedNextStatuses(fromStatus, actorRole).includes(toStatus)) {
    throw new ConflictException(
      `Cannot change an order from ${fromStatus} to ${toStatus}`,
    );
  }
}
