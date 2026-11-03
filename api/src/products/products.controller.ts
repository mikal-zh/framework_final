import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import type { PaginatedResponse } from '../common/utils/pagination';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductDeletionResponseDto } from './dto/product-deletion-response.dto';
import { PaginatedProductsDto, ProductDto } from './dto/product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

/**
 * Public catalogue (search, detail) and seller product management (create, update, delete).
 */
@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /**
   * Searches the catalogue.
   *
   * @param query - Search, filters, sort and pagination.
   * @returns One page of products.
   */
  @Public()
  @Get()
  @ApiOkResponse({ type: PaginatedProductsDto })
  @ApiBadRequestResponse({ description: 'Invalid filters' })
  search(
    @Query() query: ProductQueryDto,
  ): Promise<PaginatedResponse<ProductDto>> {
    return this.productsService.search(query);
  }

  /**
   * Returns one product with all its images.
   *
   * @param productId - Product id.
   * @returns The product.
   */
  @Public()
  @Get(':id')
  @ApiOkResponse({ type: ProductDto })
  @ApiNotFoundResponse({ description: 'Product not found or not available' })
  findOne(@Param('id', ParseUUIDPipe) productId: string): Promise<ProductDto> {
    return this.productsService.findVisibleById(productId);
  }

  /**
   * Creates a product for the logged-in seller.
   *
   * @param currentUser - Authenticated seller.
   * @param createProductDto - Product data.
   * @returns The created product with its generated SKU.
   */
  @Roles(Role.SELLER)
  @Post()
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: ProductDto })
  @ApiBadRequestResponse({ description: 'Invalid data or unknown category' })
  @ApiForbiddenResponse({ description: 'Only sellers can create products' })
  create(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() createProductDto: CreateProductDto,
  ): Promise<ProductDto> {
    return this.productsService.create(currentUser.id, createProductDto);
  }

  /**
   * Updates a product of the logged-in seller (stock excluded, see inventory routes).
   *
   * @param productId - Product id.
   * @param currentUser - Authenticated seller.
   * @param updateProductDto - Fields to change.
   * @returns The updated product.
   */
  @Roles(Role.SELLER)
  @Patch(':id')
  @ApiBearerAuth()
  @ApiOkResponse({ type: ProductDto })
  @ApiForbiddenResponse({ description: 'Product of another seller' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  update(
    @Param('id', ParseUUIDPipe) productId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() updateProductDto: UpdateProductDto,
  ): Promise<ProductDto> {
    return this.productsService.update(
      productId,
      currentUser.id,
      updateProductDto,
    );
  }

  /**
   * Deletes a product, or archives it when it was already ordered.
   *
   * @param productId - Product id.
   * @param currentUser - Authenticated seller.
   * @returns `{ outcome: 'deleted' | 'archived' }`.
   */
  @Roles(Role.SELLER)
  @Delete(':id')
  @ApiBearerAuth()
  @ApiOkResponse({ type: ProductDeletionResponseDto })
  @ApiForbiddenResponse({ description: 'Product of another seller' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  async remove(
    @Param('id', ParseUUIDPipe) productId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<ProductDeletionResponseDto> {
    const outcome = await this.productsService.remove(
      productId,
      currentUser.id,
    );
    return { outcome };
  }
}
