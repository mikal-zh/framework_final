import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Product } from '@prisma/client';
import {
  buildPaginatedResponse,
  computeSkip,
  PaginatedResponse,
} from '../common/utils/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductDto } from './dto/product.dto';
import { ProductQueryDto, ProductSortField } from './dto/product-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ImageStorageService } from './images/image-storage.service';
import { ProductPresenter } from './product-presenter.service';
import {
  PRODUCT_RELATIONS_WITH_ALL_IMAGES,
  PRODUCT_RELATIONS_WITH_COVER_IMAGE,
  VISIBLE_PRODUCT_FILTER,
} from './product.queries';
import { formatSku } from './sku';
import { StockAlertService } from './stock-alert.service';

const SORT_FIELD_TO_COLUMN: Record<
  ProductSortField,
  keyof Prisma.ProductOrderByWithRelationInput
> = {
  price: 'priceInCents',
  createdAt: 'createdAt',
  soldCount: 'soldCount',
};

export type ProductDeletionOutcome = 'deleted' | 'archived';

/**
 * Catalogue and seller product management.
 */
@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productPresenter: ProductPresenter,
    private readonly stockAlertService: StockAlertService,
    private readonly imageStorageService: ImageStorageService,
  ) {}

  /**
   * Searches the public catalogue with filters, sort and pagination.
   * Archived products and products of suspended sellers are never returned.
   *
   * @param query - Validated query string.
   * @returns One page of products with pagination metadata.
   * @throws BadRequestException if `minPrice` is greater than `maxPrice`.
   */
  async search(query: ProductQueryDto): Promise<PaginatedResponse<ProductDto>> {
    const where = buildCatalogueFilter(query);
    const [products, totalItems] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: PRODUCT_RELATIONS_WITH_COVER_IMAGE,
        orderBy: [
          { [SORT_FIELD_TO_COLUMN[query.sortBy]]: query.sortOrder },
          { id: 'asc' },
        ],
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
   * Returns one visible product with all its images.
   *
   * @param productId - Product to read.
   * @returns The product.
   * @throws NotFoundException if the product does not exist, is archived or its seller is suspended.
   */
  async findVisibleById(productId: string): Promise<ProductDto> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, ...VISIBLE_PRODUCT_FILTER },
      include: PRODUCT_RELATIONS_WITH_ALL_IMAGES,
    });
    if (product === null) {
      throw new NotFoundException('Product not found');
    }
    return this.productPresenter.present(product);
  }

  /**
   * Creates a product for the seller and generates its SKU.
   * The seller's `productSequence` is incremented atomically in the same transaction,
   * so two simultaneous creations never get the same SKU and a deleted SKU is never reused.
   *
   * @param sellerId - Authenticated seller.
   * @param createProductDto - Product data.
   * @returns The created product.
   * @throws BadRequestException if the category does not exist.
   */
  async create(
    sellerId: string,
    createProductDto: CreateProductDto,
  ): Promise<ProductDto> {
    const category = await this.findCategoryOrThrow(
      createProductDto.categoryId,
    );
    const { product, stockLowEvent } = await this.prisma.$transaction(
      async (transaction) => {
        const seller = await transaction.user.update({
          where: { id: sellerId },
          data: { productSequence: { increment: 1 } },
        });
        const createdProduct = await transaction.product.create({
          data: {
            ...createProductDto,
            sku: formatSku(category.name, sellerId, seller.productSequence),
            sellerId,
          },
          include: PRODUCT_RELATIONS_WITH_ALL_IMAGES,
        });
        return {
          product: createdProduct,
          stockLowEvent: await this.stockAlertService.evaluateStockLevel(
            transaction,
            createdProduct.id,
          ),
        };
      },
    );
    this.stockAlertService.emitStockLowEvents([stockLowEvent]);
    return this.productPresenter.present(product);
  }

  /**
   * Updates the product of the authenticated seller.
   *
   * @param productId - Product to update.
   * @param sellerId - Authenticated seller.
   * @param updateProductDto - Fields to change.
   * @returns The updated product.
   * @throws NotFoundException if the product does not exist.
   * @throws ForbiddenException if the product belongs to another seller.
   * @throws BadRequestException if the new category does not exist.
   */
  async update(
    productId: string,
    sellerId: string,
    updateProductDto: UpdateProductDto,
  ): Promise<ProductDto> {
    await this.findOwnedProductOrThrow(productId, sellerId);
    if (updateProductDto.categoryId !== undefined) {
      await this.findCategoryOrThrow(updateProductDto.categoryId);
    }
    const product = await this.prisma.product.update({
      where: { id: productId },
      data: updateProductDto,
      include: PRODUCT_RELATIONS_WITH_ALL_IMAGES,
    });
    return this.productPresenter.present(product);
  }

  /**
   * Removes a product of the authenticated seller.
   * A product that already appears in an order is archived instead of deleted, so the order
   * history stays intact; it is also taken out of every cart. A product never ordered is deleted
   * with its images (rows and files) and cart lines.
   *
   * @param productId - Product to remove.
   * @param sellerId - Authenticated seller.
   * @returns Whether the product was deleted or archived.
   */
  async remove(
    productId: string,
    sellerId: string,
  ): Promise<ProductDeletionOutcome> {
    await this.findOwnedProductOrThrow(productId, sellerId);
    const orderedCount = await this.prisma.orderItem.count({
      where: { productId },
    });
    if (orderedCount > 0) {
      await this.prisma.$transaction([
        this.prisma.product.update({
          where: { id: productId },
          data: { isArchived: true },
        }),
        this.prisma.cartItem.deleteMany({ where: { productId } }),
      ]);
      return 'archived';
    }
    const images = await this.prisma.productImage.findMany({
      where: { productId },
    });
    await this.prisma.product.delete({ where: { id: productId } });
    await this.imageStorageService.remove(
      images.map((image) => image.storedFilename),
    );
    return 'deleted';
  }

  /**
   * Loads a product and checks that it belongs to the given seller.
   * Products are public resources, so a foreign product gives 403 (not 404).
   *
   * @param productId - Product to load.
   * @param sellerId - Expected owner.
   * @returns The product row.
   * @throws NotFoundException if the product does not exist or is archived.
   * @throws ForbiddenException if another seller owns it.
   */
  async findOwnedProductOrThrow(
    productId: string,
    sellerId: string,
  ): Promise<Product> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (product === null || product.isArchived) {
      throw new NotFoundException('Product not found');
    }
    if (product.sellerId !== sellerId) {
      throw new ForbiddenException('You can only manage your own products');
    }
    return product;
  }

  /**
   * Loads a category referenced by a product.
   *
   * @param categoryId - Category id sent by the client.
   * @returns The category.
   * @throws BadRequestException if it does not exist.
   */
  private async findCategoryOrThrow(categoryId: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (category === null) {
      throw new BadRequestException('Category does not exist');
    }
    return category;
  }
}

/**
 * Translates the catalogue query string into a Prisma `where` clause.
 *
 * @param query - Validated query string.
 * @returns The filter to apply to products.
 * @throws BadRequestException if the price range is inverted.
 */
function buildCatalogueFilter(
  query: ProductQueryDto,
): Prisma.ProductWhereInput {
  if (
    query.minPrice !== undefined &&
    query.maxPrice !== undefined &&
    query.minPrice > query.maxPrice
  ) {
    throw new BadRequestException('minPrice must be lower than maxPrice');
  }
  const filters: Prisma.ProductWhereInput[] = [VISIBLE_PRODUCT_FILTER];
  if (query.search) {
    filters.push({
      OR: [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }
  if (query.categoryId) {
    filters.push({ categoryId: query.categoryId });
  }
  if (query.sellerId) {
    filters.push({ sellerId: query.sellerId });
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filters.push({
      priceInCents: { gte: query.minPrice, lte: query.maxPrice },
    });
  }
  if (query.inStock !== undefined) {
    filters.push({
      stockQuantity: query.inStock ? { gt: 0 } : { equals: 0 },
    });
  }
  return { AND: filters };
}
