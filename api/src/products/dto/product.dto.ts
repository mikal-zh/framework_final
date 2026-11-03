import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto';

/**
 * Image of a product, with its public URL.
 */
export class ProductImageDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    example: 'http://localhost:3000/uploads/products/1b9d6bcd.png',
  })
  url!: string;

  @ApiProperty({ example: 'headphones.png' })
  originalFilename!: string;

  @ApiProperty({ example: 0 })
  position!: number;
}

/**
 * Category summary embedded in a product.
 */
export class ProductCategoryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Electronics' })
  name!: string;

  @ApiProperty({ example: 'electronics' })
  slug!: string;
}

/**
 * Seller summary embedded in a product.
 */
export class ProductSellerDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({ example: 'TechHub', nullable: true })
  storeName!: string | null;
}

/**
 * Product as returned by the API. Prices are integers in cents.
 */
export class ProductDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ELE-7F3A-00042' })
  sku!: string;

  @ApiProperty({ example: 'Wireless Headphones' })
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ example: 8999, description: 'Price in cents' })
  priceInCents!: number;

  @ApiProperty({ example: 45 })
  stockQuantity!: number;

  @ApiProperty({ example: 12, description: 'Units sold, used as popularity' })
  soldCount!: number;

  @ApiProperty()
  isArchived!: boolean;

  @ApiProperty({
    description: 'True when the stock is below the alert threshold',
  })
  isLowStock!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ type: ProductCategoryDto })
  category!: ProductCategoryDto;

  @ApiProperty({ type: ProductSellerDto })
  seller!: ProductSellerDto;

  @ApiProperty({
    type: [ProductImageDto],
    description:
      'All images on the detail endpoint, only the cover image in lists',
  })
  images!: ProductImageDto[];
}

/**
 * One page of products (documentation class for Swagger).
 */
export class PaginatedProductsDto {
  @ApiProperty({ type: [ProductDto] })
  data!: ProductDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}
