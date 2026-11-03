import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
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
import { CheckoutService } from './checkout.service';
import { CheckoutDto } from './dto/checkout.dto';
import { CheckoutResultDto } from './dto/checkout-result.dto';
import {
  OrderDetailDto,
  OrderSummaryDto,
  PaginatedOrdersDto,
} from './dto/order.dto';
import { OrderQueryDto } from './dto/order-query.dto';
import { OrdersService } from './orders.service';

/**
 * Customer side of orders: checkout, history, detail and cancellation.
 */
@ApiTags('Orders (customer)')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Only customers can use these routes' })
@Roles(Role.CUSTOMER)
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly checkoutService: CheckoutService,
    private readonly ordersService: OrdersService,
  ) {}

  /**
   * Turns the cart into orders (one per seller).
   *
   * @param currentUser - Authenticated customer.
   * @param checkoutDto - Shipping address.
   * @returns Checkout reference and created orders.
   */
  @Post('checkout')
  @ApiCreatedResponse({ type: CheckoutResultDto })
  @ApiBadRequestResponse({ description: 'Empty cart or invalid address' })
  @ApiConflictResponse({ description: 'Product unavailable or out of stock' })
  checkout(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() checkoutDto: CheckoutDto,
  ): Promise<CheckoutResultDto> {
    return this.checkoutService.checkout(currentUser.id, checkoutDto);
  }

  /**
   * Lists the customer's orders.
   *
   * @param currentUser - Authenticated customer.
   * @param query - Filters and pagination.
   * @returns One page of orders.
   */
  @Get()
  @ApiOkResponse({ type: PaginatedOrdersDto })
  @ApiBadRequestResponse({ description: 'Invalid filters' })
  findMine(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() query: OrderQueryDto,
  ): Promise<PaginatedResponse<OrderSummaryDto>> {
    return this.ordersService.findCustomerOrders(currentUser.id, query);
  }

  /**
   * Returns one order of the customer.
   *
   * @param currentUser - Authenticated customer.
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
      'customerId',
      currentUser.id,
    );
  }

  /**
   * Cancels a pending order.
   *
   * @param currentUser - Authenticated customer.
   * @param orderId - Order id.
   * @returns The cancelled order.
   */
  @Patch(':id/cancel')
  @ApiOkResponse({ type: OrderDetailDto })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiConflictResponse({ description: 'Only pending orders can be cancelled' })
  cancel(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) orderId: string,
  ): Promise<OrderDetailDto> {
    return this.ordersService.cancelByCustomer(orderId, currentUser);
  }
}
