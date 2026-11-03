import { Role } from '@prisma/client';

export const SEED_PASSWORD = 'Password123!';

export interface SeedUser {
  key: string;
  email: string;
  fullName: string;
  role: Role;
  storeName?: string;
}

export interface SeedProduct {
  sellerKey: string;
  categoryName: string;
  name: string;
  description: string;
  priceInCents: number;
  stockQuantity: number;
}

export const SEED_USERS: SeedUser[] = [
  {
    key: 'admin',
    email: 'admin@shopdesk.local',
    fullName: 'Ada Admin',
    role: Role.ADMIN,
  },
  {
    key: 'techHub',
    email: 'seller.tech@shopdesk.local',
    fullName: 'Tom Tech',
    role: Role.SELLER,
    storeName: 'TechHub',
  },
  {
    key: 'styleCorner',
    email: 'seller.style@shopdesk.local',
    fullName: 'Sara Style',
    role: Role.SELLER,
    storeName: 'Style Corner',
  },
  {
    key: 'alice',
    email: 'alice@shopdesk.local',
    fullName: 'Alice Customer',
    role: Role.CUSTOMER,
  },
  {
    key: 'bob',
    email: 'bob@shopdesk.local',
    fullName: 'Bob Customer',
    role: Role.CUSTOMER,
  },
];

export const SEED_CATEGORIES = [
  'Electronics',
  'Fashion',
  'Food',
  'Books',
  'Home',
];

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    sellerKey: 'techHub',
    categoryName: 'Electronics',
    name: 'Wireless Headphones',
    description: 'Over-ear Bluetooth headphones with active noise cancelling.',
    priceInCents: 8999,
    stockQuantity: 45,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Electronics',
    name: 'Mechanical Keyboard',
    description: 'Compact 75% keyboard with hot-swappable switches.',
    priceInCents: 12900,
    stockQuantity: 18,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Electronics',
    name: 'USB-C Charger 65W',
    description: 'GaN fast charger for laptops and phones.',
    priceInCents: 3999,
    stockQuantity: 7,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Electronics',
    name: 'Portable SSD 1TB',
    description: 'Pocket-sized external drive, up to 1050 MB/s.',
    priceInCents: 10900,
    stockQuantity: 25,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Electronics',
    name: 'Smart Watch',
    description: 'Fitness tracking, heart-rate monitor and 7-day battery.',
    priceInCents: 19900,
    stockQuantity: 4,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Electronics',
    name: 'Webcam Full HD',
    description: '1080p webcam with dual microphones, ideal for video calls.',
    priceInCents: 4900,
    stockQuantity: 0,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Books',
    name: 'Clean Code',
    description: 'A handbook of agile software craftsmanship.',
    priceInCents: 3500,
    stockQuantity: 30,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Books',
    name: 'Designing Data-Intensive Applications',
    description: 'The big ideas behind reliable, scalable systems.',
    priceInCents: 4500,
    stockQuantity: 12,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Books',
    name: 'The Pragmatic Programmer',
    description: 'Your journey to mastery, 20th anniversary edition.',
    priceInCents: 3900,
    stockQuantity: 9,
  },
  {
    sellerKey: 'techHub',
    categoryName: 'Books',
    name: 'Refactoring',
    description: 'Improving the design of existing code.',
    priceInCents: 4200,
    stockQuantity: 20,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Fashion',
    name: 'Denim Jacket',
    description: 'Classic washed denim jacket, unisex fit.',
    priceInCents: 5900,
    stockQuantity: 22,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Fashion',
    name: 'Leather Sneakers',
    description: 'Minimalist white leather sneakers.',
    priceInCents: 7900,
    stockQuantity: 14,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Fashion',
    name: 'Wool Scarf',
    description: 'Soft merino wool scarf for cold days.',
    priceInCents: 2500,
    stockQuantity: 6,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Fashion',
    name: 'Canvas Tote Bag',
    description: 'Durable organic cotton tote bag.',
    priceInCents: 1500,
    stockQuantity: 50,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Food',
    name: 'Arabica Coffee Beans 1kg',
    description: 'Single-origin beans from Java, medium roast.',
    priceInCents: 2800,
    stockQuantity: 40,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Food',
    name: 'Dark Chocolate Box',
    description: 'Twelve 70% cocoa pralines.',
    priceInCents: 1900,
    stockQuantity: 8,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Food',
    name: 'Green Tea Sampler',
    description: 'Six varieties of loose leaf green tea.',
    priceInCents: 2200,
    stockQuantity: 16,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Home',
    name: 'Ceramic Mug Set',
    description: 'Set of four handmade stoneware mugs.',
    priceInCents: 3200,
    stockQuantity: 11,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Home',
    name: 'Scented Candle',
    description: 'Soy wax candle with sandalwood scent, 40 hours.',
    priceInCents: 1800,
    stockQuantity: 3,
  },
  {
    sellerKey: 'styleCorner',
    categoryName: 'Home',
    name: 'Linen Cushion Cover',
    description: 'Washed linen cushion cover, 45x45 cm.',
    priceInCents: 2100,
    stockQuantity: 27,
  },
];
