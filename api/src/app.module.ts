import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CartModule } from './cart/cart.module';
import { CategoriesModule } from './categories/categories.module';
import { DashboardModule } from './dashboard/dashboard.module';
import {
  EnvironmentVariables,
  NodeEnvironment,
  validateEnvironment,
} from './config/environment.validation';
import { OrdersModule } from './orders/orders.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';

const AUTH_THROTTLE_WINDOW_MS = 60_000;
const AUTH_THROTTLE_MAX_REQUESTS = 10;

/**
 * Root module: global configuration (env validation, rate limiting, events, scheduler)
 * and every feature module of the API.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
      validate: validateEnvironment,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (
        configService: ConfigService<EnvironmentVariables, true>,
      ) => ({
        throttlers: [
          {
            ttl: AUTH_THROTTLE_WINDOW_MS,
            limit: AUTH_THROTTLE_MAX_REQUESTS,
          },
        ],
        skipIf: () =>
          configService.get('NODE_ENV', { infer: true }) ===
          NodeEnvironment.Test,
      }),
    }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    CategoriesModule,
    ProductsModule,
    CartModule,
    OrdersModule,
    DashboardModule,
    NotificationsModule,
    AdminModule,
  ],
})
export class AppModule {}
