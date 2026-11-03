import { Module } from '@nestjs/common';
import { DashboardModule } from '../dashboard/dashboard.module';
import { MailModule } from '../mail/mail.module';
import { OrderNotificationsListener } from './order-notifications.listener';
import { StockNotificationsListener } from './stock-notifications.listener';
import { WeeklySalesReportJob } from './weekly-sales-report.job';

/**
 * Everything that reacts to domain events or runs on a schedule to notify users.
 * Business modules (orders, products) never import this module: they only emit events.
 */
@Module({
  imports: [MailModule, DashboardModule],
  providers: [
    OrderNotificationsListener,
    StockNotificationsListener,
    WeeklySalesReportJob,
  ],
})
export class NotificationsModule {}
