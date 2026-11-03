import { Prisma } from '@prisma/client';

/**
 * Prisma fragments reused by every query that returns products, so the response shape
 * is the same everywhere (catalogue, detail, inventory, cart).
 */

export const PRODUCT_RELATIONS_WITH_ALL_IMAGES = {
  category: { select: { id: true, name: true, slug: true } },
  seller: { select: { id: true, storeName: true } },
  images: { orderBy: { position: 'asc' } },
} satisfies Prisma.ProductInclude;

export const PRODUCT_RELATIONS_WITH_COVER_IMAGE = {
  ...PRODUCT_RELATIONS_WITH_ALL_IMAGES,
  images: { orderBy: { position: 'asc' }, take: 1 },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof PRODUCT_RELATIONS_WITH_ALL_IMAGES;
}>;

/**
 * Only products that customers are allowed to see: not archived, and sold by a seller
 * who is not suspended.
 */
export const VISIBLE_PRODUCT_FILTER = {
  isArchived: false,
  seller: { isSuspended: false },
} satisfies Prisma.ProductWhereInput;
