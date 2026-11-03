import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import type { PaginatedResponse } from '../common/utils/pagination';
import {
  OrderDetailDto,
  OrderSummaryDto,
  PaginatedOrdersDto,
} from './dto/order.dto';
import { SellerOrderQueryDto } from './dto/order-query.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrdersService } from './orders.service';

/**
 * Seller side of orders: received orders, detail and status updates.
 */
@ApiTags('Orders (seller)')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Only sellers can use these routes' })
@Roles(Role.SELLER)
@Controller('seller/orders')
export class SellerOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * Lists the orders received by the seller.
   *
   * @param currentUser - Authenticated seller.
   * @param query - Filters, search and pagination.
   * @returns One page of orders.
   */
  @Get()
  @ApiOkResponse({ type: PaginatedOrdersDto })
  @ApiBadRequestResponse({ description: 'Invalid filters' })
  findReceived(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() query: SellerOrderQueryDto,
  ): Promise<PaginatedResponse<OrderSummaryDto>> {
    return this.ordersService.findSellerOrders(currentUser.id, query);
  }

  /**
   * Returns one order received by the seller, with the customer details.
   *
   * @param currentUser - Authenticated seller.
   * @param orderId - Order id.
   * @returns The order detail.
   */
  @Get(':id')
  @ApiOkResponse({ type: OrderDetailDto })
  @ApiNotFoundResponse({ description: 'Order not found' })
  findOne(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) orderId: string,
  ): Promise<OrderDetailDto> {
    return this.ordersService.findOneForOwner(
      orderId,
      'sellerId',
      currentUser.id,
    );
  }

  /**
   * Moves an order to its next status (or cancels it).
   *
   * @param currentUser - Authenticated seller.
   * @param orderId - Order id.
   * @param updateOrderStatusDto - Requested status.
   * @returns The updated order.
   */
  @Patch(':id/status')
  @ApiOkResponse({ type: OrderDetailDto })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiConflictResponse({ description: 'Transition not allowed' })
  updateStatus(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) orderId: string,
    @Body() updateOrderStatusDto: UpdateOrderStatusDto,
  ): Promise<OrderDetailDto> {
    return this.ordersService.updateStatusBySeller(
      orderId,
      currentUser,
      updateOrderStatusDto.status,
    );
  }
}
