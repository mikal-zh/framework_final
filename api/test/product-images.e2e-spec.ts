import { Product, Role } from '@prisma/client';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import request from 'supertest';
import { bearer, createUserAndLogin, LoggedInUser } from './utils/auth-helpers';
import { createTestApp, TestContext } from './utils/create-test-app';
import { createCategory, createProduct } from './utils/factories';
import { resetDatabase } from './utils/reset-database';

const FIXTURES_DIRECTORY = join(__dirname, 'fixtures');
const PNG_IMAGE = readFileSync(join(FIXTURES_DIRECTORY, 'pixel.png'));
const JPEG_IMAGE = readFileSync(join(FIXTURES_DIRECTORY, 'pixel.jpg'));
const WEBP_IMAGE = readFileSync(join(FIXTURES_DIRECTORY, 'pixel.webp'));
const TEXT_FILE = readFileSync(join(FIXTURES_DIRECTORY, 'not-an-image.txt'));
const THREE_MEGABYTES = 3 * 1024 * 1024;

describe('Product images (e2e)', () => {
  let context: TestContext;
  let seller: LoggedInUser;
  let otherSeller: LoggedInUser;
  let product: Product;

  const storedFilePath = (imageUrl: string) =>
    resolve(
      process.env.UPLOAD_DIR ?? 'uploads-test',
      'products',
      imageUrl.split('/').pop() ?? '',
    );

  beforeAll(async () => {
    context = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
    seller = await createUserAndLogin(context, Role.SELLER);
    otherSeller = await createUserAndLogin(context, Role.SELLER);
    const category = await createCategory(context.prisma);
    product = await createProduct(context.prisma, seller.user.id, category.id);
  });

  afterAll(async () => {
    await resetDatabase(context.prisma);
    await context.app.close();
  });

  const uploadAs = (accessToken: string) =>
    request(context.app.getHttpServer())
      .post(`/api/products/${product.id}/images`)
      .set('Authorization', bearer(accessToken));

  describe('POST /api/products/:id/images', () => {
    it('uploads JPEG, PNG and WEBP images and stores them on disk', async () => {
      const response = await uploadAs(seller.accessToken)
        .attach('images', JPEG_IMAGE, {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        })
        .attach('images', PNG_IMAGE, {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .attach('images', WEBP_IMAGE, {
          filename: 'photo.webp',
          contentType: 'image/webp',
        })
        .expect(201);

      expect(response.body).toHaveLength(3);
      expect(response.body[0]).toMatchObject({
        originalFilename: 'photo.jpg',
        position: 0,
      });
      expect(response.body[0].url).toMatch(
        /^http:\/\/localhost:3000\/uploads\/products\/[0-9a-f-]+\.jpg$/,
      );
      for (const image of response.body) {
        expect(existsSync(storedFilePath(image.url))).toBe(true);
      }
    });

    it('returns the images on the product detail', async () => {
      await uploadAs(seller.accessToken)
        .attach('images', PNG_IMAGE, {
          filename: 'cover.png',
          contentType: 'image/png',
        })
        .expect(201);

      const response = await request(context.app.getHttpServer())
        .get(`/api/products/${product.id}`)
        .expect(200);

      expect(response.body.images).toHaveLength(1);
    });

    it('returns 401 without token', async () => {
      await request(context.app.getHttpServer())
        .post(`/api/products/${product.id}/images`)
        .attach('images', PNG_IMAGE, {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(401);
    });

    it('returns 403 for another seller', async () => {
      await uploadAs(otherSeller.accessToken)
        .attach('images', PNG_IMAGE, {
          filename: 'photo.png',
          contentType: 'image/png',
        })
        .expect(403);
    });

    it('returns 400 when no file is sent', async () => {
      await uploadAs(seller.accessToken).expect(400);
    });

    it('returns 400 for a text file', async () => {
      await uploadAs(seller.accessToken)
        .attach('images', TEXT_FILE, {
          filename: 'notes.txt',
          contentType: 'text/plain',
        })
        .expect(400);
    });

    it('returns 400 for a text file renamed to .png', async () => {
      const response = await uploadAs(seller.accessToken)
        .attach('images', TEXT_FILE, {
          filename: 'fake.png',
          contentType: 'image/png',
        })
        .expect(400);

      expect(response.body.message).toContain('does not match');
    });

    it('returns 413 for an image larger than 2 MB', async () => {
      const largeImage = Buffer.concat([
        PNG_IMAGE,
        Buffer.alloc(THREE_MEGABYTES),
      ]);

      await uploadAs(seller.accessToken)
        .attach('images', largeImage, {
          filename: 'huge.png',
          contentType: 'image/png',
        })
        .expect(413);
    });

    it('returns 400 when the product would have more than 5 images', async () => {
      let uploadRequest = uploadAs(seller.accessToken);
      for (let i = 0; i < 5; i++) {
        uploadRequest = uploadRequest.attach('images', PNG_IMAGE, {
          filename: `photo-${i}.png`,
          contentType: 'image/png',
        });
      }
      await uploadRequest.expect(201);

      await uploadAs(seller.accessToken)
        .attach('images', PNG_IMAGE, {
          filename: 'sixth.png',
          contentType: 'image/png',
        })
        .expect(400);
    });
  });

  describe('DELETE /api/products/:id/images/:imageId', () => {
    it('deletes the image row and its file, then compacts positions', async () => {
      const uploadResponse = await uploadAs(seller.accessToken)
        .attach('images', PNG_IMAGE, {
          filename: 'first.png',
          contentType: 'image/png',
        })
        .attach('images', JPEG_IMAGE, {
          filename: 'second.jpg',
          contentType: 'image/jpeg',
        })
        .expect(201);
      const [firstImage, secondImage] = uploadResponse.body;

      const response = await request(context.app.getHttpServer())
        .delete(`/api/products/${product.id}/images/${firstImage.id}`)
        .set('Authorization', bearer(seller.accessToken))
        .expect(200);

      expect(response.body).toEqual([
        expect.objectContaining({ id: secondImage.id, position: 0 }),
      ]);
      expect(existsSync(storedFilePath(firstImage.url))).toBe(false);
    });

    it('returns 404 for an image of another product', async () => {
      await request(context.app.getHttpServer())
        .delete(
          `/api/products/${product.id}/images/00000000-0000-4000-8000-000000000000`,
        )
        .set('Authorization', bearer(seller.accessToken))
        .expect(404);
    });
  });

  describe('PATCH /api/products/:id/images/order', () => {
    it('reorders the images', async () => {
      const uploadResponse = await uploadAs(seller.accessToken)
        .attach('images', PNG_IMAGE, {
          filename: 'first.png',
          contentType: 'image/png',
        })
        .attach('images', JPEG_IMAGE, {
          filename: 'second.jpg',
          contentType: 'image/jpeg',
        })
        .expect(201);
      const [firstImage, secondImage] = uploadResponse.body;

      const response = await request(context.app.getHttpServer())
        .patch(`/api/products/${product.id}/images/order`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ imageIds: [secondImage.id, firstImage.id] })
        .expect(200);

      expect(response.body.map((image: { id: string }) => image.id)).toEqual([
        secondImage.id,
        firstImage.id,
      ]);
    });

    it('returns 400 when the ids do not match the product images', async () => {
      await uploadAs(seller.accessToken)
        .attach('images', PNG_IMAGE, {
          filename: 'first.png',
          contentType: 'image/png',
        })
        .expect(201);

      await request(context.app.getHttpServer())
        .patch(`/api/products/${product.id}/images/order`)
        .set('Authorization', bearer(seller.accessToken))
        .send({ imageIds: ['00000000-0000-4000-8000-000000000000'] })
        .expect(400);
    });
  });
});
