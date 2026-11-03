import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { memoryStorage } from 'multer';
import { Roles } from '../../auth/decorators/roles.decorator';
import {
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGES_PER_PRODUCT,
} from '../../common/constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/types/authenticated-user';
import { ProductImageDto } from '../dto/product.dto';
import { ReorderImagesDto } from './dto/reorder-images.dto';
import { ImageFileValidationPipe } from './image-file-validation.pipe';
import { ProductImagesService } from './product-images.service';

const IMAGES_FIELD_NAME = 'images';

/**
 * Seller endpoints to manage the images of their products.
 *
 * Uploads are kept in memory (`memoryStorage`) so the content can be inspected
 * (magic bytes) before anything is written to disk.
 */
@ApiTags('Product images')
@ApiBearerAuth()
@Roles(Role.SELLER)
@Controller('products/:productId/images')
export class ProductImagesController {
  constructor(private readonly productImagesService: ProductImagesService) {}

  /**
   * Uploads one or several images for a product.
   *
   * @param productId - Product receiving the images.
   * @param currentUser - Authenticated seller.
   * @param files - Validated image files.
   * @returns Every image of the product.
   */
  @Post()
  @UseInterceptors(
    FilesInterceptor(IMAGES_FIELD_NAME, MAX_IMAGES_PER_PRODUCT, {
      storage: memoryStorage(),
      limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        [IMAGES_FIELD_NAME]: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @ApiCreatedResponse({ type: [ProductImageDto] })
  @ApiBadRequestResponse({
    description: 'Not an image, wrong signature or too many images',
  })
  @ApiPayloadTooLargeResponse({ description: 'An image exceeds 2 MB' })
  @ApiForbiddenResponse({ description: 'Product of another seller' })
  upload(
    @Param('productId', ParseUUIDPipe) productId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @UploadedFiles(ImageFileValidationPipe) files: Express.Multer.File[],
  ): Promise<ProductImageDto[]> {
    return this.productImagesService.upload(productId, currentUser.id, files);
  }

  /**
   * Changes the display order of the product images.
   *
   * @param productId - Product owning the images.
   * @param currentUser - Authenticated seller.
   * @param reorderImagesDto - Image ids in the new order.
   * @returns The images in their new order.
   */
  @Patch('order')
  @ApiOkResponse({ type: [ProductImageDto] })
  @ApiBadRequestResponse({ description: 'Ids do not match the product images' })
  reorder(
    @Param('productId', ParseUUIDPipe) productId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() reorderImagesDto: ReorderImagesDto,
  ): Promise<ProductImageDto[]> {
    return this.productImagesService.reorder(
      productId,
      currentUser.id,
      reorderImagesDto,
    );
  }

  /**
   * Deletes one image of a product.
   *
   * @param productId - Product owning the image.
   * @param imageId - Image to delete.
   * @param currentUser - Authenticated seller.
   * @returns The remaining images.
   */
  @Delete(':imageId')
  @ApiOkResponse({ type: [ProductImageDto] })
  @ApiNotFoundResponse({ description: 'Image not found for this product' })
  remove(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<ProductImageDto[]> {
    return this.productImagesService.remove(productId, imageId, currentUser.id);
  }
}
