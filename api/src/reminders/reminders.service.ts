import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** Returns midnight UTC of today plus the given number of days. */
function startOfDayUtc(daysFromToday: number) {
  const now = new Date();
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return new Date(today + daysFromToday * ONE_DAY_MS);
}

/** Formats a due date as YYYY-MM-DD, or "no due date". */
function formatDueDate(dueDate: Date | null) {
  return dueDate ? dueDate.toISOString().slice(0, 10) : 'no due date';
}

@Injectable()
export class RemindersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  /** Runs every morning: reminders for tomorrow, then the daily summaries. */
  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async runDailyEmails() {
    await this.sendDueTomorrowReminders();
    await this.sendDailySummaries();
  }

  /** Sends one email per pending task due tomorrow. Returns the number of emails sent. */
  async sendDueTomorrowReminders(userId?: string) {
    const tasks = await this.prisma.task.findMany({
      where: {
        userId,
        isCompleted: false,
        dueDate: { gte: startOfDayUtc(1), lt: startOfDayUtc(2) },
      },
      include: { user: true },
    });

    for (const task of tasks) {
      await this.mailService.send(
        task.user.email,
        `Reminder: "${task.title}" is due tomorrow`,
        `Hi ${task.user.name},\n\nYour task "${task.title}" is due tomorrow.\n\nTodoShare`,
      );
    }
    return tasks.length;
  }

  /** Sends one summary per user who still has pending tasks. Returns the number of emails sent. */
  async sendDailySummaries(userId?: string) {
    const users = await this.prisma.user.findMany({
      where: { id: userId, tasks: { some: { isCompleted: false } } },
      include: {
        tasks: { where: { isCompleted: false }, orderBy: { dueDate: 'asc' } },
      },
    });

    for (const user of users) {
      const lines = user.tasks.map(
        (task) =>
          `- ${task.title} (${task.priority}, ${formatDueDate(task.dueDate)})`,
      );
      await this.mailService.send(
        user.email,
        `You have ${user.tasks.length} pending tasks`,
        `Hi ${user.name},\n\nHere are your pending tasks:\n${lines.join('\n')}\n\nTodoShare`,
      );
    }
    return users.length;
  }
}
