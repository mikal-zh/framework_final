import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, Role } from '@prisma/client';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto';

/**
 * Base of the user summaries embedded in an order.
 */
export class OrderPartyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
}

/**
 * Seller of an order.
 */
export class OrderSellerDto extends OrderPartyDto {
  @ApiPropertyOptional({ example: 'TechHub', nullable: true })
  storeName!: string | null;
}

/**
 * Customer of an order.
 */
export class OrderCustomerDto extends OrderPartyDto {
  @ApiProperty({ example: 'Alice Customer' })
  fullName!: string;

  @ApiProperty({ example: 'alice@shopdesk.local' })
  email!: string;
}

/**
 * Shipping address copied into the order at checkout.
 */
export class ShippingAddressResponseDto {
  @ApiProperty() recipientName!: string;
  @ApiProperty() street!: string;
  @ApiProperty() city!: string;
  @ApiProperty() postalCode!: string;
  @ApiProperty() phone!: string;
}

/**
 * One line of an order, with the name and price at the time of purchase.
 */
export class OrderItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ description: 'Product name at the time of the order' })
  productNameSnapshot!: string;

  @ApiProperty({ description: 'Unit price at the time of the order, in cents' })
  unitPriceInCents!: number;

  @ApiProperty()
  quantity!: number;

  @ApiProperty()
  subtotalInCents!: number;
}

/**
 * User who changed the status of an order.
 */
export class StatusChangeAuthorDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty({ enum: Role })
  role!: Role;
}

/**
 * One entry of the order status timeline.
 */
export class OrderStatusChangeDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({ enum: OrderStatus, nullable: true })
  fromStatus!: OrderStatus | null;

  @ApiProperty({ enum: OrderStatus })
  toStatus!: OrderStatus;

  @ApiProperty()
  changedAt!: Date;

  @ApiPropertyOptional({ type: StatusChangeAuthorDto, nullable: true })
  changedBy!: StatusChangeAuthorDto | null;
}

/**
 * Order as shown in lists.
 */
export class OrderSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ORD-20261103-000042' })
  orderNumber!: string;

  @ApiProperty({ enum: OrderStatus })
  status!: OrderStatus;

  @ApiProperty({ example: 17998 })
  totalInCents!: number;

  @ApiProperty({ example: 3, description: 'Sum of the item quantities' })
  itemCount!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Shared by every order created by the same checkout',
  })
  checkoutReference!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ type: OrderSellerDto })
  seller!: OrderSellerDto;

  @ApiProperty({ type: OrderCustomerDto })
  customer!: OrderCustomerDto;
}

/**
 * Order with its items, shipping address and status timeline.
 */
export class OrderDetailDto extends OrderSummaryDto {
  @ApiProperty({ type: [OrderItemDto] })
  items!: OrderItemDto[];

  @ApiProperty({ type: ShippingAddressResponseDto })
  shippingAddress!: ShippingAddressResponseDto;

  @ApiProperty({ type: [OrderStatusChangeDto] })
  statusHistory!: OrderStatusChangeDto[];
}

/**
 * One page of orders (documentation class for Swagger).
 */
export class PaginatedOrdersDto {
  @ApiProperty({ type: [OrderSummaryDto] })
  data!: OrderSummaryDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
