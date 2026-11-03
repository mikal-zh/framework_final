export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<Item> {
  data: Item[];
  meta: PaginationMeta;
}

/**
 * Computes how many rows Prisma must skip to reach the requested page.
 *
 * @param page - 1-based page number.
 * @param limit - Number of items per page.
 * @returns The `skip` value to pass to Prisma.
 */
export function computeSkip(page: number, limit: number): number {
  return (page - 1) * limit;
}

/**
 * Wraps a page of items with the pagination metadata expected by the frontend.
 *
 * @param data - Items of the current page.
 * @param totalItems - Total number of items matching the filters, across all pages.
 * @param page - Current 1-based page number.
 * @param limit - Number of items per page.
 * @returns `{ data, meta: { page, limit, totalItems, totalPages } }`.
 */
export function buildPaginatedResponse<Item>(
  data: Item[],
  totalItems: number,
  page: number,
  limit: number,
): PaginatedResponse<Item> {
  return {
    data,
    meta: {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    },
  };
}
