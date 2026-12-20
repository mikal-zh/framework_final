import { Controller, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import type { AuthUser } from '../common/current-user.decorator';
import { RemindersService } from './reminders.service';

@Controller('reminders')
@UseGuards(AuthGuard)
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  /** POST /reminders/send-now — sends my reminder and summary emails right away (for the demo). */
  @Post('send-now')
  async sendNow(@CurrentUser() user: AuthUser) {
    const reminders = await this.remindersService.sendDueTomorrowReminders(
      user.id,
    );
    const summaries = await this.remindersService.sendDailySummaries(user.id);
    return { reminders, summaries };
  }
}
