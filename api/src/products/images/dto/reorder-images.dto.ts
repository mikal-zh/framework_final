import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

/**
 * Body of `PATCH /products/:id/images/order`: every image id of the product, in the new order.
 * The first image becomes the cover shown in the catalogue.
 */
export class ReorderImagesDto {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  imageIds!: string[];
}
