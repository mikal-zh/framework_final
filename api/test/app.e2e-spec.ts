import request from 'supertest';
import { createTestApp, TestContext } from './utils/create-test-app';

describe('Application (e2e)', () => {
  let context: TestContext;

  beforeAll(async () => {
    context = await createTestApp();
  });

  afterAll(async () => {
    await context.app.close();
  });

  describe('GET /api/docs-json', () => {
    it('serves the OpenAPI specification', async () => {
      const response = await request(context.app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      expect(response.body.info.title).toBe('ShopDesk API');
    });
  });

  describe('Unknown route', () => {
    it('returns 404', async () => {
      await request(context.app.getHttpServer())
        .get('/api/does-not-exist')
        .expect(404);
    });
  });
});
