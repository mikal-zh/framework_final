import { PickType } from '@nestjs/swagger';
import { AddCartItemDto } from './add-cart-item.dto';

/**
 * Body of `PATCH /cart/items/:id`: the new quantity of the line (not a difference).
 */
export class UpdateCartItemDto extends PickType(AddCartItemDto, [
  'quantity',
] as const) {}
