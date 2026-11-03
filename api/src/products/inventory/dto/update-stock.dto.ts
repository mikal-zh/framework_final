import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { MAX_STOCK_QUANTITY } from '../../dto/create-product.dto';

/**
 * Body of `PATCH /products/:id/stock`: the new absolute stock quantity.
 */
export class UpdateStockDto {
  @ApiProperty({ example: 25, minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(MAX_STOCK_QUANTITY)
  stockQuantity!: number;
}
