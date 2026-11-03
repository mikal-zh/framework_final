import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LOW_STOCK_THRESHOLD } from '../../common/constants';
import {
  buildPaginatedResponse,
  computeSkip,
  PaginatedResponse,
} from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductDto } from '../dto/product.dto';
import { ProductPresenter } from '../product-presenter.service';
import { PRODUCT_RELATIONS_WITH_COVER_IMAGE } from '../product.queries';
import { ProductsService } from '../products.service';
import { StockAlertService } from '../stock-alert.service';
import { InventoryQueryDto } from './dto/inventory-query.dto';

/**
 * Stock management for sellers. This is the only place (with checkout and cancellation)
 * where the stock changes, so the low stock alert can never be bypassed.
 */
@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
    private readonly productPresenter: ProductPresenter,
    private readonly stockAlertService: StockAlertService,
  ) {}

  /**
   * Lists the seller's active products, lowest stock first.
   *
   * @param sellerId - Authenticated seller.
   * @param query - Low stock filter, search and pagination.
   * @returns One page of products, each with its `isLowStock` flag.
   */
  async listForSeller(
    sellerId: string,
    query: InventoryQueryDto,
  ): Promise<PaginatedResponse<ProductDto>> {
    const where: Prisma.ProductWhereInput = {
      sellerId,
      isArchived: false,
      ...(query.lowStockOnly && {
        stockQuantity: { lt: LOW_STOCK_THRESHOLD },
      }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { sku: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [products, totalItems] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: PRODUCT_RELATIONS_WITH_COVER_IMAGE,
        orderBy: [{ stockQuantity: 'asc' }, { name: 'asc' }],
        skip: computeSkip(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    return buildPaginatedResponse(
      products.map((product) => this.productPresenter.present(product)),
      totalItems,
      query.page,
      query.limit,
    );
  }

  /**
   * Sets the stock of a product and runs the low stock check in the same transaction.
   * The `stock.low` event is emitted only after the commit.
   *
   * @param productId - Product to update.
   * @param sellerId - Authenticated seller (must own the product).
   * @param stockQuantity - New absolute stock quantity.
   * @returns The updated product.
   */
  async applyStockChange(
    productId: string,
    sellerId: string,
    stockQuantity: number,
  ): Promise<ProductDto> {
    await this.productsService.findOwnedProductOrThrow(productId, sellerId);
    const { product, stockLowEvent } = await this.prisma.$transaction(
      async (transaction) => {
        await transaction.product.update({
          where: { id: productId },
          data: { stockQuantity },
        });
        const evaluatedEvent = await this.stockAlertService.evaluateStockLevel(
          transaction,
          productId,
        );
        const updatedProduct = await transaction.product.findUniqueOrThrow({
          where: { id: productId },
          include: PRODUCT_RELATIONS_WITH_COVER_IMAGE,
        });
        return { product: updatedProduct, stockLowEvent: evaluatedEvent };
      },
    );
    this.stockAlertService.emitStockLowEvents([stockLowEvent]);
    return this.productPresenter.present(product);
  }
}
