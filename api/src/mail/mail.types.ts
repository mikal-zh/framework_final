import { OrderStatus } from '@prisma/client';

/**
 * Data expected by each email template. Every template receives exactly one of these shapes.
 */

export interface OrderEmailItem {
  productNameSnapshot: string;
  quantity: number;
  subtotalInCents: number;
}

export interface OrderEmailData {
  orderNumber: string;
  customerName: string;
  storeName: string;
  totalInCents: number;
  items: OrderEmailItem[];
  shippingAddress: {
    recipientName: string;
    street: string;
    city: string;
    postalCode: string;
  };
}

export interface OrderStatusEmailData {
  orderNumber: string;
  customerName: string;
  storeName: string;
  totalInCents: number;
  status: OrderStatus;
}

export interface LowStockEmailData {
  sellerName: string;
  productName: string;
  sku: string;
  stockQuantity: number;
  threshold: number;
}

export interface WeeklyReportEmailData {
  storeName: string;
  periodStart: Date;
  periodEnd: Date;
  revenueInCents: number;
  orderCount: number;
  topProducts: { name: string; quantitySold: number; revenueInCents: number }[];
  lowStockProducts: { name: string; stockQuantity: number }[];
}
