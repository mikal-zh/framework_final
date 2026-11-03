import { httpClient } from './http-client';
import type { Category, Paginated, Product } from './types';

export type ProductSortField = 'price' | 'createdAt' | 'soldCount';

export interface ProductFilters {
  search?: string;
  categoryId?: string;
  sellerId?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sortBy?: ProductSortField;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

/**
 * Searches the public catalogue. Prices in the filters are in cents, like everywhere in the API.
 */
export async function fetchProducts(filters: ProductFilters): Promise<Paginated<Product>> {
  const response = await httpClient.get<Paginated<Product>>('/products', { params: filters });
  return response.data;
}

/**
 * Loads one product with all its images.
 */
export async function fetchProduct(productId: string): Promise<Product> {
  const response = await httpClient.get<Product>(`/products/${productId}`);
  return response.data;
}

/**
 * Loads every category, sorted by name.
 */
export async function fetchCategories(): Promise<Category[]> {
  const response = await httpClient.get<Category[]>('/categories');
  return response.data;
}
