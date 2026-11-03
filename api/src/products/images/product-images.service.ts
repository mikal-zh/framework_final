import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MAX_IMAGES_PER_PRODUCT } from '../../common/constants';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductImageDto } from '../dto/product.dto';
import { ProductPresenter } from '../product-presenter.service';
import { ProductsService } from '../products.service';
import { ReorderImagesDto } from './dto/reorder-images.dto';
import {
  isAllowedMimeType,
  MIME_TYPE_TO_EXTENSION,
} from './image-file-validation.pipe';
import { ImageStorageService } from './image-storage.service';

/**
 * Upload, deletion and ordering of product images.
 * Files live on the local disk, their metadata (name, size, position) in `ProductImage`.
 */
@Injectable()
export class ProductImagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
    private readonly imageStorageService: ImageStorageService,
    private readonly productPresenter: ProductPresenter,
  ) {}

  /**
   * Stores validated images for a product of the seller.
   * Files are written first, then the rows are created; if the database write fails,
   * the written files are removed so no orphan file stays on disk.
   *
   * @param productId - Product receiving the images.
   * @param sellerId - Authenticated seller (must own the product).
   * @param files - Images already validated by `ImageFileValidationPipe`.
   * @returns Every image of the product, in display order.
   * @throws BadRequestException if the product would exceed `MAX_IMAGES_PER_PRODUCT`.
   */
  async upload(
    productId: string,
    sellerId: string,
    files: Express.Multer.File[],
  ): Promise<ProductImageDto[]> {
    await this.productsService.findOwnedProductOrThrow(productId, sellerId);
    const existingImageCount = await this.prisma.productImage.count({
      where: { productId },
    });
    if (existingImageCount + files.length > MAX_IMAGES_PER_PRODUCT) {
      throw new BadRequestException(
        `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images (it already has ${existingImageCount})`,
      );
    }
    const storedFiles = files.map((file, index) => ({
      file,
      storedFilename: buildStoredFilename(file.mimetype),
      position: existingImageCount + index,
    }));
    await Promise.all(
      storedFiles.map(({ file, storedFilename }) =>
        this.imageStorageService.save(storedFilename, file.buffer),
      ),
    );
    try {
      await this.prisma.productImage.createMany({
        data: storedFiles.map(({ file, storedFilename, position }) => ({
          productId,
          storedFilename,
          originalFilename: file.originalname,
          mimeType: file.mimetype,
          sizeInBytes: file.size,
          position,
        })),
      });
    } catch (databaseError) {
      await this.imageStorageService.remove(
        storedFiles.map(({ storedFilename }) => storedFilename),
      );
      throw databaseError;
    }
    return this.listImages(productId);
  }

  /**
   * Deletes one image (row and file) and closes the gap in the positions.
   *
   * @param productId - Product owning the image.
   * @param imageId - Image to delete.
   * @param sellerId - Authenticated seller (must own the product).
   * @returns The remaining images, in display order.
   * @throws NotFoundException if the image does not belong to this product.
   */
  async remove(
    productId: string,
    imageId: string,
    sellerId: string,
  ): Promise<ProductImageDto[]> {
    await this.productsService.findOwnedProductOrThrow(productId, sellerId);
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (image === null) {
      throw new NotFoundException('Image not found for this product');
    }
    await this.prisma.productImage.delete({ where: { id: imageId } });
    await this.imageStorageService.remove([image.storedFilename]);
    const remainingImages = await this.prisma.productImage.findMany({
      where: { productId },
      orderBy: { position: 'asc' },
    });
    await this.savePositions(remainingImages.map((remaining) => remaining.id));
    return this.listImages(productId);
  }

  /**
   * Changes the display order of the images; the first one becomes the cover.
   *
   * @param productId - Product owning the images.
   * @param sellerId - Authenticated seller (must own the product).
   * @param reorderImagesDto - Every image id of the product, in the new order.
   * @returns The images in their new order.
   * @throws BadRequestException if the list is not exactly the product's images.
   */
  async reorder(
    productId: string,
    sellerId: string,
    reorderImagesDto: ReorderImagesDto,
  ): Promise<ProductImageDto[]> {
    await this.productsService.findOwnedProductOrThrow(productId, sellerId);
    const currentImages = await this.prisma.productImage.findMany({
      where: { productId },
      select: { id: true },
    });
    const currentImageIds = new Set(currentImages.map((image) => image.id));
    const isSameSet =
      reorderImagesDto.imageIds.length === currentImageIds.size &&
      reorderImagesDto.imageIds.every((imageId) =>
        currentImageIds.has(imageId),
      );
    if (!isSameSet) {
      throw new BadRequestException(
        'imageIds must list every image of the product exactly once',
      );
    }
    await this.savePositions(reorderImagesDto.imageIds);
    return this.listImages(productId);
  }

  /**
   * Writes `position = index` for each image id, in one transaction.
   *
   * @param orderedImageIds - Image ids in display order.
   */
  private async savePositions(orderedImageIds: string[]): Promise<void> {
    await this.prisma.$transaction(
      orderedImageIds.map((imageId, position) =>
        this.prisma.productImage.update({
          where: { id: imageId },
          data: { position },
        }),
      ),
    );
  }

  /**
   * Loads the images of a product in display order.
   *
   * @param productId - Product id.
   * @returns The images as returned by the API.
   */
  private async listImages(productId: string): Promise<ProductImageDto[]> {
    const images = await this.prisma.productImage.findMany({
      where: { productId },
      orderBy: { position: 'asc' },
    });
    return images.map((image) => this.productPresenter.presentImage(image));
  }
}

/**
 * Generates an unguessable file name; the original name is never used on disk
 * (it could contain `../` or collide with another upload).
 *
 * @param mimeType - Validated MIME type of the image.
 * @returns For example `1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed.png`.
 */
function buildStoredFilename(mimeType: string): string {
  const extension = isAllowedMimeType(mimeType)
    ? MIME_TYPE_TO_EXTENSION[mimeType]
    : '';
  return `${randomUUID()}${extension}`;
}
