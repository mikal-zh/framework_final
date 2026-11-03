import { httpClient } from './http-client';
import type { Cart } from './types';

/**
 * Loads the cart of the logged-in customer.
 */
export async function fetchCart(): Promise<Cart> {
  const response = await httpClient.get<Cart>('/cart');
  return response.data;
}

/**
 * Adds a product to the cart (quantities add up if it is already there).
 */
export async function addCartItem(productId: string, quantity: number): Promise<Cart> {
  const response = await httpClient.post<Cart>('/cart/items', { productId, quantity });
  return response.data;
}

/**
 * Replaces the quantity of a cart line.
 */
export async function updateCartItem(cartItemId: string, quantity: number): Promise<Cart> {
  const response = await httpClient.patch<Cart>(`/cart/items/${cartItemId}`, { quantity });
  return response.data;
}

/**
 * Removes one line from the cart.
 */
export async function removeCartItem(cartItemId: string): Promise<Cart> {
  const response = await httpClient.delete<Cart>(`/cart/items/${cartItemId}`);
  return response.data;
}
