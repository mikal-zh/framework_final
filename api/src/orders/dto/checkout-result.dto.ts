import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Short description of an order created by a checkout.
 */
export class CreatedOrderDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ORD-20261103-000042' })
  orderNumber!: string;

  @ApiPropertyOptional({ example: 'TechHub', nullable: true })
  sellerStoreName!: string | null;

  @ApiProperty({ example: 17998 })
  totalInCents!: number;
}

/**
 * Response of a successful checkout: one order per seller, sharing the same checkout reference.
 */
export class CheckoutResultDto {
  @ApiProperty({ format: 'uuid' })
  checkoutReference!: string;

  @ApiProperty({ type: [CreatedOrderDto] })
  orders!: CreatedOrderDto[];
}
