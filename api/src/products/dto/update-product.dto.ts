import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateProductDto } from './create-product.dto';

/**
 * Body of `PATCH /products/:id`: every field is optional, except that the stock cannot be changed here.
 * Stock changes go through the inventory routes, which also trigger the low stock alert.
 * Sending `stockQuantity` is rejected with 400 by the global `forbidNonWhitelisted` option.
 */
export class UpdateProductDto extends PartialType(
  OmitType(CreateProductDto, ['stockQuantity'] as const),
) {}
