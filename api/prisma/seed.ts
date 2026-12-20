import { Priority, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { BCRYPT_SALT_ROUNDS } from '../src/constants';

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'Password123!';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** Returns midnight UTC, the given number of days from today. */
function daysFromToday(days: number) {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) +
      days * ONE_DAY_MS,
  );
}

interface SeedTask {
  title: string;
  priority: Priority;
  category: 'Work' | 'Personal' | 'Shopping' | null;
  dueInDays: number | null;
  isCompleted?: boolean;
  isPublic?: boolean;
  description?: string;
}

const ALICE_TASKS: SeedTask[] = [
  {
    title: 'Finish the quarterly report',
    priority: 'HIGH',
    category: 'Work',
    dueInDays: 1,
    description: 'Numbers for Q4, charts included.',
    isPublic: true,
  },
  {
    title: 'Review the sales report',
    priority: 'MEDIUM',
    category: 'Work',
    dueInDays: 4,
  },
  {
    title: 'Prepare team meeting slides',
    priority: 'HIGH',
    category: 'Work',
    dueInDays: 2,
    isPublic: true,
  },
  {
    title: 'Answer client emails',
    priority: 'LOW',
    category: 'Work',
    dueInDays: -1,
    isCompleted: true,
  },
  {
    title: 'Update project timeline',
    priority: 'MEDIUM',
    category: 'Work',
    dueInDays: 7,
  },
  {
    title: 'Book dentist appointment',
    priority: 'LOW',
    category: 'Personal',
    dueInDays: 10,
  },
  {
    title: 'Run 5 km',
    priority: 'MEDIUM',
    category: 'Personal',
    dueInDays: 0,
    isCompleted: true,
    isPublic: true,
  },
  {
    title: 'Read "Clean Code"',
    priority: 'LOW',
    category: 'Personal',
    dueInDays: null,
  },
  {
    title: 'Call grandma',
    priority: 'HIGH',
    category: 'Personal',
    dueInDays: 3,
  },
  {
    title: 'Buy groceries',
    priority: 'MEDIUM',
    category: 'Shopping',
    dueInDays: 1,
    description: 'Milk, eggs, bread, apples.',
  },
  {
    title: 'Buy a birthday gift for Bob',
    priority: 'HIGH',
    category: 'Shopping',
    dueInDays: 5,
  },
  {
    title: 'Return the headphones',
    priority: 'LOW',
    category: 'Shopping',
    dueInDays: null,
    isCompleted: true,
  },
];

const BOB_TASKS: SeedTask[] = [
  {
    title: 'Plan the hiking weekend',
    priority: 'MEDIUM',
    category: 'Personal',
    dueInDays: 6,
    isPublic: true,
  },
  {
    title: 'Learn NestJS guards',
    priority: 'HIGH',
    category: 'Work',
    dueInDays: 2,
    isPublic: true,
  },
  {
    title: 'Fix the bike',
    priority: 'LOW',
    category: 'Personal',
    dueInDays: null,
  },
  {
    title: 'Write the monthly report',
    priority: 'HIGH',
    category: 'Work',
    dueInDays: 8,
  },
  {
    title: 'Buy new running shoes',
    priority: 'MEDIUM',
    category: 'Shopping',
    dueInDays: 12,
  },
];

/** Creates a user with the three demo categories and their tasks. */
async function createUserWithTasks(
  email: string,
  name: string,
  tasks: SeedTask[],
) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_SALT_ROUNDS);
  const user = await prisma.user.create({
    data: { email, name, passwordHash },
  });

  const categoryIds: Record<string, string> = {};
  for (const name of ['Work', 'Personal', 'Shopping']) {
    const category = await prisma.category.create({
      data: { name, userId: user.id },
    });
    categoryIds[name] = category.id;
  }

  await prisma.task.createMany({
    data: tasks.map((task) => ({
      title: task.title,
      description: task.description,
      priority: task.priority,
      isCompleted: task.isCompleted ?? false,
      isPublic: task.isPublic ?? false,
      dueDate: task.dueInDays === null ? null : daysFromToday(task.dueInDays),
      categoryId: task.category ? categoryIds[task.category] : null,
      userId: user.id,
    })),
  });
}

/** Empties the database, then creates Alice and Bob with their demo data. */
async function main() {
  await prisma.attachment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  await createUserWithTasks('alice@todoshare.local', 'Alice', ALICE_TASKS);
  await createUserWithTasks('bob@todoshare.local', 'Bob', BOB_TASKS);
  console.log(`Seeded Alice and Bob (password: ${DEMO_PASSWORD})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
