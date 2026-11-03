import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

/**
 * Body of `PATCH /seller/orders/:id/status`. Whether the change is allowed
 * is decided by the order state machine (409 otherwise).
 */
export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus, example: OrderStatus.SHIPPED })
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}
