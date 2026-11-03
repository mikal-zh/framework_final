import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { SalesStatisticsService } from './sales-statistics.service';

@Module({
  imports: [ProductsModule],
  controllers: [DashboardController],
  providers: [DashboardService, SalesStatisticsService],
  exports: [SalesStatisticsService],
})
export class DashboardModule {}
