import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/types/authenticated-user';
import type { PaginatedResponse } from '../../common/utils/pagination';
import { PaginatedProductsDto, ProductDto } from '../dto/product.dto';
import { InventoryQueryDto } from './dto/inventory-query.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import { InventoryService } from './inventory.service';

/**
 * Seller inventory: stock list with low stock flags, stock updates and "out of stock" shortcut.
 */
@ApiTags('Inventory')
@ApiBearerAuth()
@Roles(Role.SELLER)
@Controller()
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  /**
   * Lists the seller's products for stock management.
   *
   * @param currentUser - Authenticated seller.
   * @param query - Filters and pagination.
   * @returns One page of products.
   */
  @Get('seller/inventory')
  @ApiOkResponse({ type: PaginatedProductsDto })
  list(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Query() query: InventoryQueryDto,
  ): Promise<PaginatedResponse<ProductDto>> {
    return this.inventoryService.listForSeller(currentUser.id, query);
  }

  /**
   * Sets the stock quantity of a product.
   *
   * @param productId - Product to update.
   * @param currentUser - Authenticated seller.
   * @param updateStockDto - New stock quantity.
   * @returns The updated product.
   */
  @Patch('products/:id/stock')
  @ApiOkResponse({ type: ProductDto })
  @ApiBadRequestResponse({ description: 'Negative or invalid quantity' })
  @ApiForbiddenResponse({ description: 'Product of another seller' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  updateStock(
    @Param('id', ParseUUIDPipe) productId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() updateStockDto: UpdateStockDto,
  ): Promise<ProductDto> {
    return this.inventoryService.applyStockChange(
      productId,
      currentUser.id,
      updateStockDto.stockQuantity,
    );
  }

  /**
   * Marks a product as out of stock (stock = 0).
   *
   * @param productId - Product to update.
   * @param currentUser - Authenticated seller.
   * @returns The updated product.
   */
  @Patch('products/:id/out-of-stock')
  @ApiOkResponse({ type: ProductDto })
  @ApiForbiddenResponse({ description: 'Product of another seller' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  markOutOfStock(
    @Param('id', ParseUUIDPipe) productId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<ProductDto> {
    return this.inventoryService.applyStockChange(productId, currentUser.id, 0);
  }
}
