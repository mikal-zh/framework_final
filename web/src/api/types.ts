export type Role = 'CUSTOMER' | 'SELLER' | 'ADMIN';

export type OrderStatus = 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export const ORDER_STATUSES: OrderStatus[] = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  storeName: string | null;
  isSuspended: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface Paginated<Item> {
  data: Item[];
  meta: PaginationMeta;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface ProductImage {
  id: string;
  url: string;
  originalFilename: string;
  position: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceInCents: number;
  stockQuantity: number;
  soldCount: number;
  isArchived: boolean;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
  category: Pick<Category, 'id' | 'name' | 'slug'>;
  seller: { id: string; storeName: string | null };
  images: ProductImage[];
}

export interface CartItem {
  id: string;
  quantity: number;
  lineTotalInCents: number;
  isAvailable: boolean;
  product: Product;
}

export interface Cart {
  id: string;
  items: CartItem[];
  itemCount: number;
  totalInCents: number;
}

export interface ShippingAddress {
  recipientName: string;
  street: string;
  city: string;
  postalCode: string;
  phone: string;
}

export interface CheckoutResult {
  checkoutReference: string;
  orders: {
    id: string;
    orderNumber: string;
    sellerStoreName: string | null;
    totalInCents: number;
  }[];
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalInCents: number;
  itemCount: number;
  checkoutReference: string;
  createdAt: string;
  updatedAt: string;
  seller: { id: string; storeName: string | null };
  customer: { id: string; fullName: string; email: string };
}

export interface OrderItem {
  id: string;
  productId: string;
  productNameSnapshot: string;
  unitPriceInCents: number;
  quantity: number;
  subtotalInCents: number;
}

export interface OrderStatusChange {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedAt: string;
  changedBy: { id: string; fullName: string; role: Role } | null;
}

export interface OrderDetail extends OrderSummary {
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  statusHistory: OrderStatusChange[];
}

export type DashboardPeriod = 'day' | 'week' | 'month';

export interface DashboardSummary {
  period: DashboardPeriod;
  periodStart: string;
  periodEnd: string;
  totalRevenueInCents: number;
  orderCount: number;
  previousRevenueInCents: number;
  previousOrderCount: number;
}

export interface SalesTrendPoint {
  periodStart: string;
  revenueInCents: number;
  orderCount: number;
}

export interface TopProduct {
  productId: string;
  name: string;
  sku: string;
  quantitySold: number;
  revenueInCents: number;
}

export interface StatusCount {
  status: OrderStatus;
  count: number;
}
