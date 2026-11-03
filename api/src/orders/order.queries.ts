import { Prisma } from '@prisma/client';

/**
 * Prisma `include` fragments shared by the customer and seller order endpoints.
 */

export const ORDER_SUMMARY_RELATIONS = {
  seller: { select: { id: true, storeName: true } },
  customer: { select: { id: true, fullName: true, email: true } },
  items: { select: { quantity: true } },
} satisfies Prisma.OrderInclude;

export const ORDER_DETAIL_RELATIONS = {
  seller: { select: { id: true, storeName: true } },
  customer: { select: { id: true, fullName: true, email: true } },
  items: { orderBy: { productNameSnapshot: 'asc' } },
  statusHistory: {
    orderBy: { changedAt: 'asc' },
    include: {
      changedBy: { select: { id: true, fullName: true, role: true } },
    },
  },
} satisfies Prisma.OrderInclude;

export type OrderWithSummaryRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_SUMMARY_RELATIONS;
}>;

export type OrderWithDetailRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_DETAIL_RELATIONS;
}>;
