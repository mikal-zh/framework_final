import {
  CartItem,
  Category,
  Order,
  OrderStatus,
  Prisma,
  Product,
} from '@prisma/client';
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

interface OrderLine {
  product: Product;
  quantity: number;
}

interface CreateOrderOptions {
  status?: OrderStatus;
  createdAt?: Date;
}

/**
 * Inserts an order (with its items and first status history entry) directly in the database.
 * All lines must belong to the same seller, like a real order.
 *
 * @param prisma - Prisma client of the test application.
 * @param customerId - Buyer of the order.
 * @param lines - Products and quantities.
 * @param options - Status and creation date to use.
 * @returns The created order.
 */
export function createOrder(
  prisma: PrismaService,
  customerId: string,
  lines: OrderLine[],
  options: CreateOrderOptions = {},
): Promise<Order> {
  const items = lines.map((line) => ({
    productId: line.product.id,
    productNameSnapshot: line.product.name,
    unitPriceInCents: line.product.priceInCents,
    quantity: line.quantity,
    subtotalInCents: line.product.priceInCents * line.quantity,
  }));
  const totalInCents = items.reduce(
    (runningTotal, item) => runningTotal + item.subtotalInCents,
    0,
  );
  const status = options.status ?? OrderStatus.PENDING;
  return prisma.order.create({
    data: {
      orderNumber: `ORD-TEST-${randomUUID().slice(0, 8)}`,
      status,
      totalInCents,
      shippingRecipientName: 'Test Recipient',
      shippingStreet: '1 Test Street',
      shippingCity: 'Surabaya',
      shippingPostalCode: '60111',
      shippingPhone: '+62 811 0000 000',
      checkoutReference: randomUUID(),
      customerId,
      sellerId: lines[0].product.sellerId,
      createdAt: options.createdAt,
      items: { create: items },
      statusHistory: { create: { fromStatus: null, toStatus: status } },
    },
  });
}

/**
 * Puts a product in a customer's cart directly in the database.
 *
 * @param prisma - Prisma client of the test application.
 * @param customerId - Owner of the cart (created if missing).
 * @param productId - Product to add.
 * @param quantity - Quantity to add.
 * @returns The created cart line.
 */
export async function addToCart(
  prisma: PrismaService,
  customerId: string,
  productId: string,
  quantity: number,
): Promise<CartItem> {
  const cart = await prisma.cart.upsert({
    where: { customerId },
    create: { customerId },
    update: {},
  });
  return prisma.cartItem.create({
    data: { cartId: cart.id, productId, quantity },
  });
}
