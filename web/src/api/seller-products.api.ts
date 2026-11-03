import { httpClient } from './http-client';
import type { Paginated, Product, ProductImage } from './types';

export interface ProductPayload {
  name: string;
  description: string;
  priceInCents: number;
  categoryId: string;
  stockQuantity: number;
}

export type ProductUpdatePayload = Partial<Omit<ProductPayload, 'stockQuantity'>>;

export interface InventoryFilters {
  lowStockOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

/**
 * Creates a product for the logged-in seller; the API generates the SKU.
 */
export async function createProduct(payload: ProductPayload): Promise<Product> {
  const response = await httpClient.post<Product>('/products', payload);
  return response.data;
}

/**
 * Updates a product. The stock is not editable here: it goes through `updateStock`.
 */
export async function updateProduct(
  productId: string,
  payload: ProductUpdatePayload,
): Promise<Product> {
  const response = await httpClient.patch<Product>(`/products/${productId}`, payload);
  return response.data;
}

/**
 * Deletes a product, or archives it when it already appears in orders.
 */
export async function deleteProduct(productId: string): Promise<'deleted' | 'archived'> {
  const response = await httpClient.delete<{ outcome: 'deleted' | 'archived' }>(
    `/products/${productId}`,
  );
  return response.data.outcome;
}

/**
 * Uploads images for a product as `multipart/form-data` under the `images` field.
 */
export async function uploadProductImages(
  productId: string,
  files: File[],
): Promise<ProductImage[]> {
  const formData = new FormData();
  files.forEach((file) => formData.append('images', file));
  const response = await httpClient.post<ProductImage[]>(`/products/${productId}/images`, formData);
  return response.data;
}

/**
 * Deletes one image of a product.
 */
export async function deleteProductImage(
  productId: string,
  imageId: string,
): Promise<ProductImage[]> {
  const response = await httpClient.delete<ProductImage[]>(
    `/products/${productId}/images/${imageId}`,
  );
  return response.data;
}

/**
 * Saves a new display order for the images; the first one becomes the cover.
 */
export async function reorderProductImages(
  productId: string,
  imageIds: string[],
): Promise<ProductImage[]> {
  const response = await httpClient.patch<ProductImage[]>(`/products/${productId}/images/order`, {
    imageIds,
  });
  return response.data;
}

/**
 * Lists the seller's products for stock management, lowest stock first.
 */
export async function fetchInventory(filters: InventoryFilters): Promise<Paginated<Product>> {
  const response = await httpClient.get<Paginated<Product>>('/seller/inventory', {
    params: filters,
  });
  return response.data;
}

/**
 * Sets the stock quantity of a product (triggers the low stock alert when needed).
 */
export async function updateStock(productId: string, stockQuantity: number): Promise<Product> {
  const response = await httpClient.patch<Product>(`/products/${productId}/stock`, {
    stockQuantity,
  });
  return response.data;
}

/**
 * Sets the stock of a product to zero.
 */
export async function markOutOfStock(productId: string): Promise<Product> {
  const response = await httpClient.patch<Product>(`/products/${productId}/out-of-stock`);
  return response.data;
}
