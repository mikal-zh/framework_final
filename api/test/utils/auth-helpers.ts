import { Role, User } from '@prisma/client';
import { hash } from 'bcrypt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TestContext } from './create-test-app';

export const TEST_PASSWORD = 'Password123!';
const TEST_BCRYPT_ROUNDS = 4;

export interface LoggedInUser {
  user: User;
  accessToken: string;
  refreshCookie: string;
}

interface CreateUserOptions {
  email?: string;
  fullName?: string;
  storeName?: string;
}

/**
 * Inserts a user directly in the database (any role, including ADMIN) and logs it in through the API.
 *
 * @param context - Running test application and Prisma client.
 * @param role - Role of the user to create.
 * @param options - Optional overrides for email, full name and store name.
 * @returns The created user, its access token and its refresh token cookie.
 */
export async function createUserAndLogin(
  context: TestContext,
  role: Role,
  options: CreateUserOptions = {},
): Promise<LoggedInUser> {
  const uniqueSuffix = randomUUID().slice(0, 8);
  const email =
    options.email ?? `${role.toLowerCase()}-${uniqueSuffix}@test.local`;
  const user = await context.prisma.user.create({
    data: {
      email,
      passwordHash: await hash(TEST_PASSWORD, TEST_BCRYPT_ROUNDS),
      fullName:
        options.fullName ?? `Test ${role.toLowerCase()} ${uniqueSuffix}`,
      role,
      storeName:
        role === Role.SELLER
          ? (options.storeName ?? `Store ${uniqueSuffix}`)
          : null,
    },
  });
  return loginAs(context, user);
}

/**
 * Logs an existing user in through `POST /api/auth/login`.
 *
 * @param context - Running test application.
 * @param user - User to log in (its password must be `TEST_PASSWORD`).
 * @returns The user with its access token and refresh token cookie.
 */
export async function loginAs(
  context: TestContext,
  user: User,
): Promise<LoggedInUser> {
  const response = await request(context.app.getHttpServer())
    .post('/api/auth/login')
    .send({ email: user.email, password: TEST_PASSWORD })
    .expect(200);
  return {
    user,
    accessToken: response.body.accessToken,
    refreshCookie: extractRefreshCookie(response.headers['set-cookie']),
  };
}

/**
 * Extracts the `refresh_token=...` pair from a `Set-Cookie` header.
 *
 * @param setCookieHeader - Raw header value returned by supertest.
 * @returns The cookie pair, ready to be sent back in a `Cookie` header.
 */
export function extractRefreshCookie(
  setCookieHeader: string | string[] | undefined,
): string {
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : [setCookieHeader ?? ''];
  const refreshCookie = cookies.find((cookie) =>
    cookie.startsWith('refresh_token='),
  );
  return refreshCookie?.split(';')[0] ?? '';
}

/**
 * Builds the `Authorization` header value for an access token.
 *
 * @param accessToken - JWT returned by the login endpoint.
 * @returns `Bearer <token>`.
 */
export function bearer(accessToken: string): string {
  return `Bearer ${accessToken}`;
}
