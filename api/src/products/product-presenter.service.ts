import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProductImage } from '@prisma/client';
import {
  LOW_STOCK_THRESHOLD,
  PRODUCT_IMAGES_SUBDIRECTORY,
} from '../common/constants';
import { EnvironmentVariables } from '../config/environment.validation';
import { ProductDto, ProductImageDto } from './dto/product.dto';
import { ProductWithRelations } from './product.queries';

export const UPLOADS_PUBLIC_PATH = 'uploads';

/**
 * Converts product rows from the database into the JSON shape sent to clients:
 * adds absolute image URLs and the `isLowStock` flag.
 */
@Injectable()
export class ProductPresenter {
  constructor(
    private readonly configService: ConfigService<EnvironmentVariables, true>,
  ) {}

  /**
   * Builds the public representation of a product.
   *
   * @param product - Product loaded with its category, seller and images.
   * @returns The product as returned by the API.
   */
  present(product: ProductWithRelations): ProductDto {
    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      priceInCents: product.priceInCents,
      stockQuantity: product.stockQuantity,
      soldCount: product.soldCount,
      isArchived: product.isArchived,
      isLowStock: product.stockQuantity < LOW_STOCK_THRESHOLD,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
      category: product.category,
      seller: product.seller,
      images: product.images.map((image) => this.presentImage(image)),
    };
  }

  /**
   * Builds the public representation of an image, with an absolute URL so the frontend
   * does not need to know where files are served from.
   *
   * @param image - Image row.
   * @returns The image as returned by the API.
   */
  presentImage(image: ProductImage): ProductImageDto {
    return {
      id: image.id,
      url: this.buildImageUrl(image.storedFilename),
      originalFilename: image.originalFilename,
      position: image.position,
    };
  }

  /**
   * Builds the absolute URL of an uploaded product image.
   *
   * @param storedFilename - Name of the file on disk.
   * @returns For example `http://localhost:3000/uploads/products/<file>`.
   */
  buildImageUrl(storedFilename: string): string {
    const appUrl = this.configService.get('APP_URL', { infer: true });
    return `${appUrl}/${UPLOADS_PUBLIC_PATH}/${PRODUCT_IMAGES_SUBDIRECTORY}/${storedFilename}`;
  }
}
