import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { RemindersService } from '../src/reminders/reminders.service';
import { createTestApp, registerAndLogin, resetDatabase } from './utils';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** Returns midnight UTC, the given number of days from today. */
function daysFromToday(days: number) {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) +
      days * ONE_DAY_MS,
  );
}

describe('Reminders', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let mailMock: { send: jest.Mock };
  let remindersService: RemindersService;
  let aliceToken: string;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    ({ app, prisma, mailMock } = await createTestApp());
    remindersService = app.get(RemindersService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    const alice = await registerAndLogin(app, 'Alice');
    const bob = await registerAndLogin(app, 'Bob');
    aliceToken = alice.accessToken;
    aliceId = alice.user.id;
    bobId = bob.user.id;
    mailMock.send.mockClear();
  });

  afterAll(async () => {
    await resetDatabase(prisma);
    await app.close();
  });

  describe('sendDueTomorrowReminders', () => {
    it('emails a pending task due tomorrow', async () => {
      await prisma.task.create({
        data: { title: 'Pay rent', dueDate: daysFromToday(1), userId: aliceId },
      });

      const sent = await remindersService.sendDueTomorrowReminders();

      expect(sent).toBe(1);
      expect(mailMock.send).toHaveBeenCalledWith(
        'alice@test.local',
        'Reminder: "Pay rent" is due tomorrow',
        expect.any(String),
      );
    });

    it('ignores completed tasks and tasks due later', async () => {
      await prisma.task.createMany({
        data: [
          {
            title: 'Done',
            dueDate: daysFromToday(1),
            isCompleted: true,
            userId: aliceId,
          },
          { title: 'Later', dueDate: daysFromToday(3), userId: aliceId },
        ],
      });

      const sent = await remindersService.sendDueTomorrowReminders();

      expect(sent).toBe(0);
      expect(mailMock.send).not.toHaveBeenCalled();
    });
  });

  describe('sendDailySummaries', () => {
    it('emails one summary per user with pending tasks', async () => {
      await prisma.task.createMany({
        data: [
          { title: 'First', userId: aliceId },
          { title: 'Second', dueDate: daysFromToday(2), userId: aliceId },
          { title: 'Finished', isCompleted: true, userId: bobId },
        ],
      });

      const sent = await remindersService.sendDailySummaries();

      expect(sent).toBe(1);
      expect(mailMock.send).toHaveBeenCalledWith(
        'alice@test.local',
        'You have 2 pending tasks',
        expect.stringContaining('- First (MEDIUM, no due date)'),
      );
    });
  });

  describe('runDailyEmails', () => {
    it('sends the reminders and the summaries', async () => {
      await prisma.task.create({
        data: { title: 'Pay rent', dueDate: daysFromToday(1), userId: aliceId },
      });

      await remindersService.runDailyEmails();

      expect(mailMock.send).toHaveBeenCalledTimes(2);
    });
  });

  describe('POST /api/reminders/send-now', () => {
    it('sends only my emails', async () => {
      await prisma.task.createMany({
        data: [
          { title: 'Mine', dueDate: daysFromToday(1), userId: aliceId },
          { title: 'Bob task', dueDate: daysFromToday(1), userId: bobId },
        ],
      });

      const response = await request(app.getHttpServer())
        .post('/api/reminders/send-now')
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(201);

      expect(response.body).toEqual({ reminders: 1, summaries: 1 });
      for (const [recipient] of mailMock.send.mock.calls) {
        expect(recipient).toBe('alice@test.local');
      }
    });

    it('returns 401 without a token', async () => {
      await request(app.getHttpServer())
        .post('/api/reminders/send-now')
        .expect(401);
    });
  });
});
