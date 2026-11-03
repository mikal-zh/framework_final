import { ApiProperty } from '@nestjs/swagger';
import { ProductDto } from '../../products/dto/product.dto';

/**
 * One line of the cart, with its computed total and availability.
 */
export class CartItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 2 })
  quantity!: number;

  @ApiProperty({
    example: 17998,
    description: 'unit price × quantity, in cents',
  })
  lineTotalInCents!: number;

  @ApiProperty({
    description:
      'False when the product can no longer be bought in this quantity (out of stock, archived, seller suspended)',
  })
  isAvailable!: boolean;

  @ApiProperty({ type: ProductDto })
  product!: ProductDto;
}

/**
 * The customer's cart with computed totals. Prices always come from the current product price.
 */
export class CartDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: [CartItemDto] })
  items!: CartItemDto[];

  @ApiProperty({ example: 3, description: 'Sum of the quantities' })
  itemCount!: number;

  @ApiProperty({ example: 25997 })
  totalInCents!: number;
}
