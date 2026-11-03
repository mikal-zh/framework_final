import { Category, Prisma, Product } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../src/prisma/prisma.service';

const DEFAULT_PRICE_IN_CENTS = 2500;
const DEFAULT_STOCK_QUANTITY = 50;

/**
 * Inserts a category directly in the database (Arrange step of a test).
 *
 * @param prisma - Prisma client of the test application.
 * @param name - Category name; a unique one is generated when omitted.
 * @returns The created category.
 */
export function createCategory(
  prisma: PrismaService,
  name = `Category ${randomUUID().slice(0, 8)}`,
): Promise<Category> {
  return prisma.category.create({
    data: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') },
  });
}

/**
 * Inserts a product directly in the database, bypassing the API (Arrange step of a test).
 *
 * @param prisma - Prisma client of the test application.
 * @param sellerId - Owner of the product.
 * @param categoryId - Category of the product.
 * @param overrides - Fields to change from the defaults.
 * @returns The created product.
 */
export function createProduct(
  prisma: PrismaService,
  sellerId: string,
  categoryId: string,
  overrides: Partial<Prisma.ProductUncheckedCreateInput> = {},
): Promise<Product> {
  const uniqueSuffix = randomUUID().slice(0, 8);
  return prisma.product.create({
    data: {
      sku: `TST-${uniqueSuffix}`,
      name: `Product ${uniqueSuffix}`,
      description: 'A product created for tests',
      priceInCents: DEFAULT_PRICE_IN_CENTS,
      stockQuantity: DEFAULT_STOCK_QUANTITY,
      sellerId,
      categoryId,
      ...overrides,
    },
  });
}
