import { INestApplication } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { MAX_FILE_SIZE_BYTES } from '../src/constants';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp, registerAndLogin, resetDatabase } from './utils';

const FIXTURES = join(__dirname, 'fixtures');

function storedFilePath(storedName: string) {
  return join(process.env.UPLOAD_DIR ?? 'uploads-test', storedName);
}

describe('Attachments', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let aliceToken: string;
  let bobToken: string;
  let taskId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    const alice = await registerAndLogin(app, 'Alice');
    const bob = await registerAndLogin(app, 'Bob');
    aliceToken = alice.accessToken;
    bobToken = bob.accessToken;
    const task = await prisma.task.create({
      data: { title: 'Task with files', userId: alice.user.id },
    });
    taskId = task.id;
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  function upload(token: string, targetTaskId: string, fileName: string) {
    return request(app.getHttpServer())
      .post(`/api/tasks/${targetTaskId}/attachments`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', join(FIXTURES, fileName));
  }

  describe('POST /api/tasks/:id/attachments', () => {
    it('uploads a PNG image and stores it on disk', async () => {
      const response = await upload(aliceToken, taskId, 'sample.png').expect(
        201,
      );

      expect(response.body).toMatchObject({
        originalName: 'sample.png',
        mimeType: 'image/png',
        taskId,
      });
      expect(response.body.url).toBe(`/uploads/${response.body.storedName}`);
      expect(existsSync(storedFilePath(response.body.storedName))).toBe(true);
    });

    it('uploads a PDF document', async () => {
      const response = await upload(aliceToken, taskId, 'sample.pdf').expect(
        201,
      );

      expect(response.body.mimeType).toBe('application/pdf');
    });

    it('serves the uploaded file', async () => {
      const uploaded = await upload(aliceToken, taskId, 'sample.png');

      await request(app.getHttpServer()).get(uploaded.body.url).expect(200);
    });

    it('returns 401 without a token', async () => {
      await request(app.getHttpServer())
        .post(`/api/tasks/${taskId}/attachments`)
        .attach('file', join(FIXTURES, 'sample.png'))
        .expect(401);
    });

    it('rejects a text file with 400', async () => {
      await upload(aliceToken, taskId, 'sample.txt').expect(400);
    });

    it('rejects a file above the size limit with 413', async () => {
      const bigFile = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1);

      await request(app.getHttpServer())
        .post(`/api/tasks/${taskId}/attachments`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .attach('file', bigFile, {
          filename: 'big.png',
          contentType: 'image/png',
        })
        .expect(413);
    });

    it('rejects a request without a file with 400', async () => {
      await request(app.getHttpServer())
        .post(`/api/tasks/${taskId}/attachments`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(400);
    });

    it("returns 403 on another user's task and does not keep the file", async () => {
      await upload(bobToken, taskId, 'sample.png').expect(403);

      expect(await prisma.attachment.count()).toBe(0);
    });

    it('returns 404 for a task that does not exist', async () => {
      await upload(aliceToken, randomUUID(), 'sample.png').expect(404);
    });
  });

  describe('DELETE /api/tasks/:id/attachments/:attachmentId', () => {
    it('deletes the attachment and its file', async () => {
      const uploaded = await upload(aliceToken, taskId, 'sample.png');

      await request(app.getHttpServer())
        .delete(`/api/tasks/${taskId}/attachments/${uploaded.body.id}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      expect(existsSync(storedFilePath(uploaded.body.storedName))).toBe(false);
    });

    it('returns 403 for a non-owner', async () => {
      const uploaded = await upload(aliceToken, taskId, 'sample.png');

      await request(app.getHttpServer())
        .delete(`/api/tasks/${taskId}/attachments/${uploaded.body.id}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(403);
    });

    it('returns 404 for an attachment that does not exist', async () => {
      await request(app.getHttpServer())
        .delete(`/api/tasks/${taskId}/attachments/${randomUUID()}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(404);
    });

    it('also deletes the files when the task is deleted', async () => {
      const uploaded = await upload(aliceToken, taskId, 'sample.png');

      await request(app.getHttpServer())
        .delete(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);

      expect(existsSync(storedFilePath(uploaded.body.storedName))).toBe(false);
    });
  });
});
