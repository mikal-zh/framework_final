import { OrderDetailDto, OrderSummaryDto } from './dto/order.dto';
import {
  OrderWithDetailRelations,
  OrderWithSummaryRelations,
} from './order.queries';

/**
 * Builds the list representation of an order.
 *
 * @param order - Order loaded with `ORDER_SUMMARY_RELATIONS`.
 * @returns The order as shown in lists.
 */
export function toOrderSummary(
  order: OrderWithSummaryRelations | OrderWithDetailRelations,
): OrderSummaryDto {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    totalInCents: order.totalInCents,
    itemCount: order.items.reduce(
      (runningCount, item) => runningCount + item.quantity,
      0,
    ),
    checkoutReference: order.checkoutReference,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    seller: order.seller,
    customer: order.customer,
  };
}

/**
 * Builds the detailed representation of an order, grouping the shipping columns
 * into a single `shippingAddress` object.
 *
 * @param order - Order loaded with `ORDER_DETAIL_RELATIONS`.
 * @returns The order with items, address and status timeline.
 */
export function toOrderDetail(order: OrderWithDetailRelations): OrderDetailDto {
  return {
    ...toOrderSummary(order),
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot,
      unitPriceInCents: item.unitPriceInCents,
      quantity: item.quantity,
      subtotalInCents: item.subtotalInCents,
    })),
    shippingAddress: {
      recipientName: order.shippingRecipientName,
      street: order.shippingStreet,
      city: order.shippingCity,
      postalCode: order.shippingPostalCode,
      phone: order.shippingPhone,
    },
    statusHistory: order.statusHistory.map((statusChange) => ({
      id: statusChange.id,
      fromStatus: statusChange.fromStatus,
      toStatus: statusChange.toStatus,
      changedAt: statusChange.changedAt,
      changedBy: statusChange.changedBy,
    })),
  };
}
