import { ApiProperty } from '@nestjs/swagger';
import type { ProductDeletionOutcome } from '../products.service';

/**
 * Response of `DELETE /products/:id`: tells whether the product was really deleted
 * or archived because it already appears in orders.
 */
export class ProductDeletionResponseDto {
  @ApiProperty({ enum: ['deleted', 'archived'] })
  outcome!: ProductDeletionOutcome;
}
