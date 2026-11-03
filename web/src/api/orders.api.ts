import { httpClient } from './http-client';
import type {
  CheckoutResult,
  OrderDetail,
  OrderStatus,
  OrderSummary,
  Paginated,
  ShippingAddress,
} from './types';

export interface OrderFilters {
  status?: OrderStatus;
  from?: string;
  to?: string;
  checkoutReference?: string;
  search?: string;
  page?: number;
  limit?: number;
}

/**
 * Turns the cart into orders (one per seller).
 */
export async function checkout(shippingAddress: ShippingAddress): Promise<CheckoutResult> {
  const response = await httpClient.post<CheckoutResult>('/orders/checkout', { shippingAddress });
  return response.data;
}

/**
 * Lists the logged-in customer's orders. Dates are `YYYY-MM-DD` (UTC), `to` included.
 */
export async function fetchMyOrders(filters: OrderFilters): Promise<Paginated<OrderSummary>> {
  const response = await httpClient.get<Paginated<OrderSummary>>('/orders', { params: filters });
  return response.data;
}

/**
 * Loads one order of the logged-in customer.
 */
export async function fetchMyOrder(orderId: string): Promise<OrderDetail> {
  const response = await httpClient.get<OrderDetail>(`/orders/${orderId}`);
  return response.data;
}

/**
 * Cancels a pending order of the logged-in customer.
 */
export async function cancelMyOrder(orderId: string): Promise<OrderDetail> {
  const response = await httpClient.patch<OrderDetail>(`/orders/${orderId}/cancel`);
  return response.data;
}

/**
 * Lists the orders received by the logged-in seller.
 */
export async function fetchSellerOrders(filters: OrderFilters): Promise<Paginated<OrderSummary>> {
  const response = await httpClient.get<Paginated<OrderSummary>>('/seller/orders', {
    params: filters,
  });
  return response.data;
}

/**
 * Loads one order received by the logged-in seller.
 */
export async function fetchSellerOrder(orderId: string): Promise<OrderDetail> {
  const response = await httpClient.get<OrderDetail>(`/seller/orders/${orderId}`);
  return response.data;
}

/**
 * Moves an order received by the seller to a new status.
 */
export async function updateSellerOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<OrderDetail> {
  const response = await httpClient.patch<OrderDetail>(`/seller/orders/${orderId}/status`, {
    status,
  });
  return response.data;
}
