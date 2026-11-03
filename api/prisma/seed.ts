import { PrismaClient, Role, User } from '@prisma/client';
import { hash } from 'bcrypt';
import { LOW_STOCK_THRESHOLD } from '../src/common/constants';
import { slugify } from '../src/common/utils/slugify';
import { formatSku } from '../src/products/sku';
import { seedOrders } from './seed-orders';
import {
  SEED_CATEGORIES,
  SEED_PASSWORD,
  SEED_PRODUCTS,
  SEED_USERS,
} from './seed-data';

const SEED_BCRYPT_ROUNDS = 10;

const prisma = new PrismaClient();

/**
 * Removes every row so the seed can be run several times and always gives the same result.
 */
async function clearDatabase(): Promise<void> {
  await prisma.orderStatusHistory.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.dailyOrderCounter.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}

/**
 * Creates the demo accounts (admin, two sellers, two customers), all with the same password.
 *
 * @returns The created users indexed by their seed key.
 */
async function seedUsers(): Promise<Map<string, User>> {
  const passwordHash = await hash(SEED_PASSWORD, SEED_BCRYPT_ROUNDS);
  const usersByKey = new Map<string, User>();
  for (const seedUser of SEED_USERS) {
    const user = await prisma.user.create({
      data: {
        email: seedUser.email,
        passwordHash,
        fullName: seedUser.fullName,
        role: seedUser.role,
        storeName: seedUser.storeName ?? null,
      },
    });
    usersByKey.set(seedUser.key, user);
  }
  return usersByKey;
}

/**
 * Creates the product categories.
 *
 * @returns Category ids indexed by category name.
 */
async function seedCategories(): Promise<Map<string, string>> {
  const categoryIdsByName = new Map<string, string>();
  for (const categoryName of SEED_CATEGORIES) {
    const category = await prisma.category.create({
      data: { name: categoryName, slug: slugify(categoryName) },
    });
    categoryIdsByName.set(categoryName, category.id);
  }
  return categoryIdsByName;
}

/**
 * Creates the demo products with real SKUs and keeps each seller's `productSequence` in sync,
 * so products created later through the API continue the sequence without collision.
 *
 * @param usersByKey - Seed users indexed by key.
 * @param categoryIdsByName - Category ids indexed by name.
 */
async function seedProducts(
  usersByKey: Map<string, User>,
  categoryIdsByName: Map<string, string>,
): Promise<void> {
  const sequenceBySellerId = new Map<string, number>();
  for (const seedProduct of SEED_PRODUCTS) {
    const seller = getOrThrow(usersByKey, seedProduct.sellerKey);
    const sequence = (sequenceBySellerId.get(seller.id) ?? 0) + 1;
    sequenceBySellerId.set(seller.id, sequence);
    await prisma.product.create({
      data: {
        sku: formatSku(seedProduct.categoryName, seller.id, sequence),
        name: seedProduct.name,
        description: seedProduct.description,
        priceInCents: seedProduct.priceInCents,
        stockQuantity: seedProduct.stockQuantity,
        lowStockAlertSentAt:
          seedProduct.stockQuantity < LOW_STOCK_THRESHOLD ? new Date() : null,
        sellerId: seller.id,
        categoryId: getOrThrow(categoryIdsByName, seedProduct.categoryName),
      },
    });
  }
  for (const [sellerId, lastSequence] of sequenceBySellerId) {
    await prisma.user.update({
      where: { id: sellerId },
      data: { productSequence: lastSequence },
    });
  }
}

/**
 * Reads a value from a map and fails loudly if the seed data references an unknown key.
 *
 * @param map - Map to read from.
 * @param key - Expected key.
 * @returns The value stored under `key`.
 */
function getOrThrow<Value>(map: Map<string, Value>, key: string): Value {
  const value = map.get(key);
  if (value === undefined) {
    throw new Error(`Seed data references unknown key "${key}"`);
  }
  return value;
}

/**
 * Loads the demo customers, sellers and their products, needed to build demo orders.
 *
 * @returns Customers, sellers and products grouped by seller.
 */
async function loadOrderContext() {
  const customers = await prisma.user.findMany({
    where: { role: Role.CUSTOMER },
    orderBy: { email: 'asc' },
  });
  const sellers = await prisma.user.findMany({
    where: { role: Role.SELLER },
    orderBy: { email: 'asc' },
  });
  const products = await prisma.product.findMany({ orderBy: { sku: 'asc' } });
  const productsBySellerId = new Map(
    sellers.map((seller) => [
      seller.id,
      products.filter((product) => product.sellerId === seller.id),
    ]),
  );
  return { customers, sellers, productsBySellerId };
}

/**
 * Entry point of `pnpm prisma db seed`.
 */
async function main(): Promise<void> {
  await clearDatabase();
  const usersByKey = await seedUsers();
  const categoryIdsByName = await seedCategories();
  await seedProducts(usersByKey, categoryIdsByName);
  const orderCount = await seedOrders(prisma, await loadOrderContext());
  console.log(
    `Seeded ${SEED_USERS.length} users, ${SEED_CATEGORIES.length} categories, ${SEED_PRODUCTS.length} products and ${orderCount} orders.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
