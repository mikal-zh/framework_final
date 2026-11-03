import { Role } from '@prisma/client';
import request from 'supertest';
import {
  bearer,
  createUserAndLogin,
  extractRefreshCookie,
  TEST_PASSWORD,
} from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { resetDatabase } from './utils/reset-database';

describe('Auth (e2e)', () => {
  let context: TestContext;

  const validCustomer = {
    email: 'new.customer@test.local',
    password: TEST_PASSWORD,
    fullName: 'New Customer',
    role: Role.CUSTOMER,
  };

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const http = () => request(context.app.getHttpServer());

  describe('POST /api/auth/register', () => {
    it('creates a customer and never returns the password hash', async () => {
      const response = await http()
        .post('/api/auth/register')
        .send(validCustomer)
        .expect(201);

      expect(response.body).toMatchObject({
        email: validCustomer.email,
        fullName: validCustomer.fullName,
        role: Role.CUSTOMER,
        storeName: null,
      });
      expect(response.body).not.toHaveProperty('passwordHash');
      const storedUser = await context.prisma.user.findUniqueOrThrow({
        where: { email: validCustomer.email },
      });
      expect(storedUser.passwordHash).not.toBe(TEST_PASSWORD);
    });

    it('creates a seller with its store name', async () => {
      const response = await http()
        .post('/api/auth/register')
        .send({
          ...validCustomer,
          email: 'seller@test.local',
          role: Role.SELLER,
          storeName: '  Gadget Store  ',
        })
        .expect(201);

      expect(response.body.storeName).toBe('Gadget Store');
    });

    it('normalises the email to lower case', async () => {
      const response = await http()
        .post('/api/auth/register')
        .send({ ...validCustomer, email: '  Mixed.Case@Test.Local ' })
        .expect(201);

      expect(response.body.email).toBe('mixed.case@test.local');
    });

    it('rejects an invalid email with 400', async () => {
      await http()
        .post('/api/auth/register')
        .send({ ...validCustomer, email: 'not-an-email' })
        .expect(400);
    });

    it('rejects a weak password with 400', async () => {
      const response = await http()
        .post('/api/auth/register')
        .send({ ...validCustomer, password: 'password' })
        .expect(400);

      expect(JSON.stringify(response.body.message)).toContain('password');
    });

    it('rejects missing required fields with 400', async () => {
      await http()
        .post('/api/auth/register')
        .send({ email: 'missing@test.local' })
        .expect(400);
    });

    it('rejects a seller without store name with 400', async () => {
      await http()
        .post('/api/auth/register')
        .send({ ...validCustomer, role: Role.SELLER })
        .expect(400);
    });

    it('refuses to register an ADMIN with 400', async () => {
      await http()
        .post('/api/auth/register')
        .send({ ...validCustomer, role: Role.ADMIN })
        .expect(400);
    });

    it('rejects a duplicate email with 409', async () => {
      await http().post('/api/auth/register').send(validCustomer).expect(201);

      await http().post('/api/auth/register').send(validCustomer).expect(409);
    });

    it('rejects unknown fields with 400', async () => {
      await http()
        .post('/api/auth/register')
        .send({ ...validCustomer, isAdmin: true })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await http().post('/api/auth/register').send(validCustomer).expect(201);
    });

    it('returns an access token and sets an httpOnly refresh cookie', async () => {
      const response = await http()
        .post('/api/auth/login')
        .send({ email: validCustomer.email, password: TEST_PASSWORD })
        .expect(200);

      expect(typeof response.body.accessToken).toBe('string');
      expect(response.body.user.email).toBe(validCustomer.email);
      const setCookie = String(response.headers['set-cookie']);
      expect(setCookie).toContain('refresh_token=');
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('Path=/api/auth');
    });

    it('rejects a wrong password with 401', async () => {
      await http()
        .post('/api/auth/login')
        .send({ email: validCustomer.email, password: 'WrongPassword1' })
        .expect(401);
    });

    it('rejects an unknown email with 401', async () => {
      await http()
        .post('/api/auth/login')
        .send({ email: 'nobody@test.local', password: TEST_PASSWORD })
        .expect(401);
    });

    it('rejects a suspended account with 403', async () => {
      await context.prisma.user.update({
        where: { email: validCustomer.email },
        data: { isSuspended: true },
      });

      await http()
        .post('/api/auth/login')
        .send({ email: validCustomer.email, password: TEST_PASSWORD })
        .expect(403);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the current user with a valid token', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);

      const response = await http()
        .get('/api/auth/me')
        .set('Authorization', bearer(customer.accessToken))
        .expect(200);

      expect(response.body.id).toBe(customer.user.id);
    });

    it('returns 401 without token', async () => {
      await http().get('/api/auth/me').expect(401);
    });

    it('returns 401 with a forged token', async () => {
      await http()
        .get('/api/auth/me')
        .set('Authorization', bearer('not.a.valid.jwt'))
        .expect(401);
    });

    it('returns 401 when the user was deleted after login', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);
      await context.prisma.user.delete({ where: { id: customer.user.id } });

      await http()
        .get('/api/auth/me')
        .set('Authorization', bearer(customer.accessToken))
        .expect(401);
    });

    it('returns 403 when the user was suspended after login', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);
      await context.prisma.user.update({
        where: { id: customer.user.id },
        data: { isSuspended: true },
      });

      await http()
        .get('/api/auth/me')
        .set('Authorization', bearer(customer.accessToken))
        .expect(403);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('rotates the refresh token and returns a new access token', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);

      const response = await http()
        .post('/api/auth/refresh')
        .set('Cookie', customer.refreshCookie)
        .expect(200);

      expect(typeof response.body.accessToken).toBe('string');
      const newRefreshCookie = extractRefreshCookie(
        response.headers['set-cookie'],
      );
      expect(newRefreshCookie).not.toBe(customer.refreshCookie);
      await http()
        .get('/api/auth/me')
        .set('Authorization', bearer(response.body.accessToken))
        .expect(200);
    });

    it('returns 401 without cookie', async () => {
      await http().post('/api/auth/refresh').expect(401);
    });

    it('returns 401 with an unknown token', async () => {
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', 'refresh_token=unknown-token')
        .expect(401);
    });

    it('returns 401 with an expired token', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);
      await context.prisma.refreshToken.updateMany({
        where: { userId: customer.user.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await http()
        .post('/api/auth/refresh')
        .set('Cookie', customer.refreshCookie)
        .expect(401);
    });

    it('detects token reuse and revokes every session of the user', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);
      const rotationResponse = await http()
        .post('/api/auth/refresh')
        .set('Cookie', customer.refreshCookie)
        .expect(200);
      const rotatedCookie = extractRefreshCookie(
        rotationResponse.headers['set-cookie'],
      );

      await http()
        .post('/api/auth/refresh')
        .set('Cookie', customer.refreshCookie)
        .expect(401);

      await http()
        .post('/api/auth/refresh')
        .set('Cookie', rotatedCookie)
        .expect(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('revokes the refresh token and clears the cookie', async () => {
      const customer = await createUserAndLogin(context, Role.CUSTOMER);

      const response = await http()
        .post('/api/auth/logout')
        .set('Cookie', customer.refreshCookie)
        .expect(204);

      expect(String(response.headers['set-cookie'])).toContain(
        'refresh_token=;',
      );
      await http()
        .post('/api/auth/refresh')
        .set('Cookie', customer.refreshCookie)
        .expect(401);
    });

    it('succeeds even without cookie', async () => {
      await http().post('/api/auth/logout').expect(204);
    });
  });
});
