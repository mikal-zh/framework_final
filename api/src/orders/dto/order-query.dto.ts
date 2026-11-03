import { ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { Trim } from '../../common/decorators/transform.decorators';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

const SEARCH_MAX_LENGTH = 100;
const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DAY_MESSAGE = 'must be a date in YYYY-MM-DD format';

/**
 * Query string of `GET /orders` (customer order history).
 */
export class OrderQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @ApiPropertyOptional({
    example: '2026-11-01',
    description: 'First day included (UTC)',
  })
  @IsOptional()
  @Matches(ISO_DAY_PATTERN, { message: `from ${ISO_DAY_MESSAGE}` })
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-11-30',
    description: 'Last day included (UTC)',
  })
  @IsOptional()
  @Matches(ISO_DAY_PATTERN, { message: `to ${ISO_DAY_MESSAGE}` })
  @IsISO8601({ strict: true })
  to?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Orders created by one checkout',
  })
  @IsOptional()
  @IsUUID()
  checkoutReference?: string;
}

/**
 * Query string of `GET /seller/orders`: same filters plus a search on order number and customer.
 */
export class SellerOrderQueryDto extends OrderQueryDto {
  @ApiPropertyOptional({ description: 'Order number, customer name or email' })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string;
}
