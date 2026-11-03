import {
  OrderStatus,
  Prisma,
  PrismaClient,
  Product,
  User,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { startOfUtcDay } from '../src/common/utils/date-range';
import { formatOrderNumber } from '../src/orders/order-number.generator';

const SEEDED_ORDER_COUNT = 60;
const SEEDED_DAYS = 60;
const RANDOM_SEED = 20261103;
const MAX_LINES_PER_ORDER = 3;
const MAX_QUANTITY_PER_LINE = 3;
const MINUTES_PER_DAY = 24 * 60;
const MILLISECONDS_PER_MINUTE = 60_000;
const STATUS_STEP_DELAY_MINUTES = 90;
const CANCELLATION_RATE = 0.12;
const RECENT_ORDER_AGE_IN_DAYS = 6;
const RECENT_BIAS_EXPONENT = 1.8;

const DEMO_ADDRESSES = [
  {
    recipientName: 'Alice Customer',
    street: 'Jl. Teknik Kimia No. 12, Keputih',
    city: 'Surabaya',
    postalCode: '60111',
    phone: '+62 812 1111 2222',
  },
  {
    recipientName: 'Bob Customer',
    street: 'Jl. Raya Darmo No. 45',
    city: 'Surabaya',
    postalCode: '60241',
    phone: '+62 813 3333 4444',
  },
];

const FORWARD_PATH: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

interface SeedOrderContext {
  customers: User[];
  sellers: User[];
  productsBySellerId: Map<string, Product[]>;
}

interface PlannedOrder {
  customer: User;
  seller: User;
  createdAt: Date;
  finalStatus: OrderStatus;
  cancelledFromStatus: OrderStatus;
  lines: { product: Product; quantity: number }[];
}

/**
 * Small deterministic pseudo-random generator (mulberry32).
 * The same seed always produces the same demo orders, so the dashboard looks identical on every reset.
 *
 * @param seed - Starting value.
 * @returns A function returning numbers in [0, 1).
 */
function createRandomGenerator(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Inserts realistic historical orders for the demo accounts: spread over the last 60 days,
 * with consistent status histories, order numbers, daily counters and popularity counters.
 *
 * @param prisma - Prisma client.
 * @param seedOrderContext - Demo customers, sellers and their products.
 * @returns The number of orders created.
 */
export async function seedOrders(
  prisma: PrismaClient,
  seedOrderContext: SeedOrderContext,
): Promise<number> {
  const random = createRandomGenerator(RANDOM_SEED);
  const plannedOrders = planOrders(seedOrderContext, random, new Date());
  const sequenceByDay = new Map<string, number>();
  for (const plannedOrder of plannedOrders) {
    const dayKey = startOfUtcDay(plannedOrder.createdAt).toISOString();
    const sequence = (sequenceByDay.get(dayKey) ?? 0) + 1;
    sequenceByDay.set(dayKey, sequence);
    await prisma.order.create({
      data: buildOrderData(plannedOrder, sequence, random),
    });
  }
  await prisma.dailyOrderCounter.createMany({
    data: [...sequenceByDay].map(([dayKey, lastSequence]) => ({
      date: new Date(dayKey),
      lastSequence,
    })),
  });
  await updateSoldCounts(prisma, plannedOrders);
  return plannedOrders.length;
}

/**
 * Chooses customer, seller, date, products and final status of each demo order.
 * Dates are biased towards the recent past so the dashboard shows activity this week.
 *
 * @param seedOrderContext - Available users and products.
 * @param random - Deterministic random generator.
 * @param now - Current date; no order is created in the future.
 * @returns The orders sorted by creation date.
 */
function planOrders(
  seedOrderContext: SeedOrderContext,
  random: () => number,
  now: Date,
): PlannedOrder[] {
  const plannedOrders: PlannedOrder[] = [];
  for (let i = 0; i < SEEDED_ORDER_COUNT; i++) {
    const customer = pickOne(seedOrderContext.customers, random);
    const seller = pickOne(seedOrderContext.sellers, random);
    const ageInDays = Math.floor(
      random() ** RECENT_BIAS_EXPONENT * SEEDED_DAYS,
    );
    const minutesAgo =
      ageInDays * MINUTES_PER_DAY + Math.floor(random() * MINUTES_PER_DAY);
    plannedOrders.push({
      customer,
      seller,
      createdAt: new Date(now.getTime() - minutesAgo * MILLISECONDS_PER_MINUTE),
      finalStatus: chooseFinalStatus(ageInDays, random),
      cancelledFromStatus: pickOne(
        [OrderStatus.PENDING, OrderStatus.PROCESSING],
        random,
      ),
      lines: chooseLines(
        seedOrderContext.productsBySellerId.get(seller.id) ?? [],
        random,
      ),
    });
  }
  return plannedOrders.sort(
    (firstOrder, secondOrder) =>
      firstOrder.createdAt.getTime() - secondOrder.createdAt.getTime(),
  );
}

/**
 * Old orders are mostly delivered, recent ones are still in progress; a few are cancelled.
 *
 * @param ageInDays - How long ago the order was placed.
 * @param random - Deterministic random generator.
 * @returns The status the order ends in.
 */
function chooseFinalStatus(
  ageInDays: number,
  random: () => number,
): OrderStatus {
  if (random() < CANCELLATION_RATE) {
    return OrderStatus.CANCELLED;
  }
  if (ageInDays > RECENT_ORDER_AGE_IN_DAYS) {
    return OrderStatus.DELIVERED;
  }
  return pickOne(
    [OrderStatus.PENDING, OrderStatus.PROCESSING, OrderStatus.SHIPPED],
    random,
  );
}

/**
 * Picks one to three different products of the seller with small quantities.
 *
 * @param sellerProducts - Products of the order's seller.
 * @param random - Deterministic random generator.
 * @returns The order lines.
 */
function chooseLines(
  sellerProducts: Product[],
  random: () => number,
): PlannedOrder['lines'] {
  const lineCount = 1 + Math.floor(random() * MAX_LINES_PER_ORDER);
  const shuffledProducts = [...sellerProducts].sort(() => random() - 0.5);
  return shuffledProducts.slice(0, lineCount).map((product) => ({
    product,
    quantity: 1 + Math.floor(random() * MAX_QUANTITY_PER_LINE),
  }));
}

/**
 * Builds the Prisma create payload of a planned order, including items and status history.
 *
 * @param plannedOrder - The order to insert.
 * @param sequence - Position of the order within its day (for the order number).
 * @param random - Deterministic random generator.
 * @returns Data for `prisma.order.create`.
 */
function buildOrderData(
  plannedOrder: PlannedOrder,
  sequence: number,
  random: () => number,
): Prisma.OrderCreateInput {
  const items = plannedOrder.lines.map((line) => ({
    product: { connect: { id: line.product.id } },
    productNameSnapshot: line.product.name,
    unitPriceInCents: line.product.priceInCents,
    quantity: line.quantity,
    subtotalInCents: line.product.priceInCents * line.quantity,
  }));
  const address = pickOne(DEMO_ADDRESSES, random);
  return {
    orderNumber: formatOrderNumber(
      startOfUtcDay(plannedOrder.createdAt),
      sequence,
    ),
    status: plannedOrder.finalStatus,
    totalInCents: items.reduce(
      (runningTotal, item) => runningTotal + item.subtotalInCents,
      0,
    ),
    shippingRecipientName: address.recipientName,
    shippingStreet: address.street,
    shippingCity: address.city,
    shippingPostalCode: address.postalCode,
    shippingPhone: address.phone,
    checkoutReference: randomUUID(),
    createdAt: plannedOrder.createdAt,
    updatedAt: plannedOrder.createdAt,
    customer: { connect: { id: plannedOrder.customer.id } },
    seller: { connect: { id: plannedOrder.seller.id } },
    items: { create: items },
    statusHistory: { create: buildStatusHistory(plannedOrder) },
  };
}

/**
 * Rebuilds a plausible history: creation by the customer, then each step by the seller,
 * and a cancellation by the customer (from PENDING) or the seller (from PROCESSING).
 *
 * @param plannedOrder - The order whose history is built.
 * @returns Status history entries, in chronological order.
 */
function buildStatusHistory(
  plannedOrder: PlannedOrder,
): Prisma.OrderStatusHistoryCreateWithoutOrderInput[] {
  const isCancelled = plannedOrder.finalStatus === OrderStatus.CANCELLED;
  const lastForwardIndex = FORWARD_PATH.indexOf(
    isCancelled ? plannedOrder.cancelledFromStatus : plannedOrder.finalStatus,
  );
  const forwardSteps = FORWARD_PATH.slice(0, lastForwardIndex + 1);
  const statusSteps = isCancelled
    ? [...forwardSteps, OrderStatus.CANCELLED]
    : forwardSteps;
  return statusSteps.map((toStatus, stepIndex) => {
    const fromStatus = stepIndex === 0 ? null : statusSteps[stepIndex - 1];
    const isCustomerCancellation =
      toStatus === OrderStatus.CANCELLED && fromStatus === OrderStatus.PENDING;
    const isCustomerAction = stepIndex === 0 || isCustomerCancellation;
    return {
      fromStatus,
      toStatus,
      changedAt: new Date(
        plannedOrder.createdAt.getTime() +
          stepIndex * STATUS_STEP_DELAY_MINUTES * MILLISECONDS_PER_MINUTE,
      ),
      changedBy: {
        connect: {
          id: isCustomerAction
            ? plannedOrder.customer.id
            : plannedOrder.seller.id,
        },
      },
    };
  });
}

/**
 * Sets each product's `soldCount` to the units sold in non-cancelled demo orders.
 *
 * @param prisma - Prisma client.
 * @param plannedOrders - Every demo order.
 */
async function updateSoldCounts(
  prisma: PrismaClient,
  plannedOrders: PlannedOrder[],
): Promise<void> {
  const soldCountByProductId = new Map<string, number>();
  for (const plannedOrder of plannedOrders) {
    if (plannedOrder.finalStatus === OrderStatus.CANCELLED) {
      continue;
    }
    for (const line of plannedOrder.lines) {
      soldCountByProductId.set(
        line.product.id,
        (soldCountByProductId.get(line.product.id) ?? 0) + line.quantity,
      );
    }
  }
  for (const [productId, soldCount] of soldCountByProductId) {
    await prisma.product.update({
      where: { id: productId },
      data: { soldCount },
    });
  }
}

/**
 * Picks a random element of a non-empty list.
 *
 * @param items - Candidates.
 * @param random - Deterministic random generator.
 * @returns One of the items.
 */
function pickOne<Item>(items: Item[], random: () => number): Item {
  return items[Math.floor(random() * items.length)];
}
