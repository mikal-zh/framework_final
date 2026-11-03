import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import {
  EnvironmentVariables,
  NodeEnvironment,
  validateEnvironment,
} from './config/environment.validation';
import { PrismaModule } from './prisma/prisma.module';

const AUTH_THROTTLE_WINDOW_MS = 60_000;
const AUTH_THROTTLE_MAX_REQUESTS = 10;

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
    PrismaModule,
    AuthModule,
    CategoriesModule,
  ],
})
export class AppModule {}
