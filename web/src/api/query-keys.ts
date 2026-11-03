/**
 * Every TanStack Query cache key of the app in one place.
 * Invalidating `queryKeys.cart` after a mutation refreshes every component that shows the cart.
 */
export const queryKeys = {
  categories: ['categories'] as const,
  products: (filters: object) => ['products', filters] as const,
  allProducts: ['products'] as const,
  product: (productId: string) => ['product', productId] as const,
  cart: ['cart'] as const,
  myOrders: (filters: object) => ['my-orders', filters] as const,
  allMyOrders: ['my-orders'] as const,
  myOrder: (orderId: string) => ['my-order', orderId] as const,
  inventory: (filters: object) => ['inventory', filters] as const,
  allInventory: ['inventory'] as const,
  sellerOrders: (filters: object) => ['seller-orders', filters] as const,
  allSellerOrders: ['seller-orders'] as const,
  sellerOrder: (orderId: string) => ['seller-order', orderId] as const,
  dashboard: ['dashboard'] as const,
  adminUsers: (filters: object) => ['admin-users', filters] as const,
  allAdminUsers: ['admin-users'] as const,
};
