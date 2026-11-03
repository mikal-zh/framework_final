import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { buildDateRangeFilter } from '../common/utils/date-range';
import {
  buildPaginatedResponse,
  computeSkip,
  PaginatedResponse,
} from '../common/utils/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { OrderDetailDto, OrderSummaryDto } from './dto/order.dto';
import { OrderQueryDto, SellerOrderQueryDto } from './dto/order-query.dto';
import { toOrderDetail, toOrderSummary } from './order.presenter';
import {
  ORDER_DETAIL_RELATIONS,
  ORDER_SUMMARY_RELATIONS,
} from './order.queries';
import { OrderStatusService } from './order-status.service';

type OrderOwnerField = 'customerId' | 'sellerId';

/**
 * Order history and order detail for customers and sellers.
 * Each user only ever sees their own orders: the owner field is part of every query,
 * so another user's order is simply "not found" (404).
 */
@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderStatusService: OrderStatusService,
  ) {}

  /**
   * Lists the orders of a customer, newest first.
   *
   * @param customerId - Authenticated customer.
   * @param query - Status, date range, checkout reference and pagination.
   * @returns One page of orders.
   */
  findCustomerOrders(
    customerId: string,
    query: OrderQueryDto,
  ): Promise<PaginatedResponse<OrderSummaryDto>> {
    return this.findOrders({ customerId, ...buildOrderFilter(query) }, query);
  }

  /**
   * Lists the orders received by a seller, newest first, with a search on
   * order number, customer name and customer email.
   *
   * @param sellerId - Authenticated seller.
   * @param query - Filters, search and pagination.
   * @returns One page of orders.
   */
  findSellerOrders(
    sellerId: string,
    query: SellerOrderQueryDto,
  ): Promise<PaginatedResponse<OrderSummaryDto>> {
    const searchFilter: Prisma.OrderWhereInput = query.search
      ? {
          OR: [
            { orderNumber: { contains: query.search, mode: 'insensitive' } },
            {
              customer: {
                fullName: { contains: query.search, mode: 'insensitive' },
              },
            },
            {
              customer: {
                email: { contains: query.search, mode: 'insensitive' },
              },
            },
          ],
        }
      : {};
    return this.findOrders(
      { sellerId, ...buildOrderFilter(query), ...searchFilter },
      query,
    );
  }

  /**
   * Returns one order with items, address and status history.
   *
   * @param orderId - Order id.
   * @param ownerField - `customerId` for a customer, `sellerId` for a seller.
   * @param ownerId - Authenticated user.
   * @returns The order detail.
   * @throws NotFoundException if the order does not exist or belongs to someone else.
   */
  async findOneForOwner(
    orderId: string,
    ownerField: OrderOwnerField,
    ownerId: string,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, [ownerField]: ownerId },
      include: ORDER_DETAIL_RELATIONS,
    });
    if (order === null) {
      throw new NotFoundException('Order not found');
    }
    return toOrderDetail(order);
  }

  /**
   * Cancels a PENDING order of the customer (stock is restored).
   *
   * @param orderId - Order to cancel.
   * @param customer - Authenticated customer.
   * @returns The updated order.
   */
  async cancelByCustomer(
    orderId: string,
    customer: AuthenticatedUser,
  ): Promise<OrderDetailDto> {
    return this.changeStatusAsOwner(
      orderId,
      'customerId',
      customer,
      OrderStatus.CANCELLED,
    );
  }

  /**
   * Moves an order received by the seller to a new status.
   *
   * @param orderId - Order to update.
   * @param seller - Authenticated seller.
   * @param toStatus - Requested status.
   * @returns The updated order.
   */
  async updateStatusBySeller(
    orderId: string,
    seller: AuthenticatedUser,
    toStatus: OrderStatus,
  ): Promise<OrderDetailDto> {
    return this.changeStatusAsOwner(orderId, 'sellerId', seller, toStatus);
  }

  /**
   * Loads the order of its owner, applies the status change, and returns the fresh order.
   *
   * @param orderId - Order to change.
   * @param ownerField - Which column identifies the owner.
   * @param actor - Authenticated user.
   * @param toStatus - Requested status.
   * @returns The updated order detail.
   * @throws NotFoundException if the order is not the actor's.
   */
  private async changeStatusAsOwner(
    orderId: string,
    ownerField: OrderOwnerField,
    actor: AuthenticatedUser,
    toStatus: OrderStatus,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, [ownerField]: actor.id },
    });
    if (order === null) {
      throw new NotFoundException('Order not found');
    }
    await this.orderStatusService.changeStatus(order, toStatus, actor);
    return this.findOneForOwner(orderId, ownerField, actor.id);
  }

  /**
   * Runs a paginated order query.
   *
   * @param where - Filter including the owner.
   * @param query - Pagination parameters.
   * @returns One page of order summaries.
   */
  private async findOrders(
    where: Prisma.OrderWhereInput,
    query: OrderQueryDto,
  ): Promise<PaginatedResponse<OrderSummaryDto>> {
    const [orders, totalItems] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: ORDER_SUMMARY_RELATIONS,
        orderBy: [{ createdAt: 'desc' }, { orderNumber: 'desc' }],
        skip: computeSkip(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return buildPaginatedResponse(
      orders.map((order) => toOrderSummary(order)),
      totalItems,
      query.page,
      query.limit,
    );
  }
}

/**
 * Builds the filters shared by the customer and seller order lists.
 *
 * @param query - Validated query string.
 * @returns Prisma filter on status, creation date and checkout reference.
 */
function buildOrderFilter(query: OrderQueryDto): Prisma.OrderWhereInput {
  return {
    status: query.status,
    createdAt: buildDateRangeFilter(query.from, query.to),
    checkoutReference: query.checkoutReference,
  };
}
