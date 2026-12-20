import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createTestApp,
  registerAndLogin,
  resetDatabase,
  TEST_PASSWORD,
} from './utils';

describe('Auth', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  const validUser = {
    email: 'Alice@Test.local ',
    password: TEST_PASSWORD,
    name: ' Alice ',
  };

  describe('POST /api/auth/register', () => {
    it('creates an account without returning the password hash', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validUser)
        .expect(201);

      expect(response.body).toMatchObject({
        email: 'alice@test.local',
        name: 'Alice',
      });
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('rejects an invalid email with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ ...validUser, email: 'not-an-email' })
        .expect(400);
    });

    it('rejects a weak password with 400', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ ...validUser, password: 'password' })
        .expect(400);

      expect(JSON.stringify(response.body)).toContain('uppercase');
    });

    it('rejects a missing name with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email: validUser.email, password: TEST_PASSWORD })
        .expect(400);
    });

    it('rejects an unknown field with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ ...validUser, isAdmin: true })
        .expect(400);
    });

    it('rejects an email that is already used with 409', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validUser)
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validUser)
        .expect(409);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validUser);
    });

    it('returns two tokens and the user', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'alice@test.local', password: TEST_PASSWORD })
        .expect(200);

      expect(response.body.accessToken).toEqual(expect.any(String));
      expect(response.body.refreshToken).toEqual(expect.any(String));
      expect(response.body.user.email).toBe('alice@test.local');
    });

    it('rejects a wrong password with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'alice@test.local', password: 'WrongPassword1' })
        .expect(401);
    });

    it('rejects an unknown email with the same 401 message', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'nobody@test.local', password: TEST_PASSWORD })
        .expect(401);

      expect(response.body.message).toBe('Invalid email or password');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the current user with a valid token', async () => {
      const alice = await registerAndLogin(app, 'Alice');

      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${alice.accessToken}`)
        .expect(200);

      expect(response.body.id).toBe(alice.user.id);
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('returns 401 without a token', async () => {
      await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });

    it('returns 401 with an invalid token', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not-a-real-token')
        .expect(401);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('returns a new access token that works', async () => {
      const alice = await registerAndLogin(app, 'Alice');

      const response = await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({ refreshToken: alice.refreshToken })
        .expect(200);

      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${response.body.accessToken}`)
        .expect(200);
    });

    it('rejects an invalid refresh token with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({ refreshToken: 'not-a-real-token' })
        .expect(401);
    });

    it('rejects an access token used as a refresh token with 401', async () => {
      const alice = await registerAndLogin(app, 'Alice');

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .send({ refreshToken: alice.accessToken })
        .expect(401);
    });
  });
});
