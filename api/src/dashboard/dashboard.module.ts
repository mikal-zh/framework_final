import { Module } from '@nestjs/common';
import { SalesStatisticsService } from './sales-statistics.service';

@Module({
  providers: [SalesStatisticsService],
  exports: [SalesStatisticsService],
})
export class DashboardModule {}
