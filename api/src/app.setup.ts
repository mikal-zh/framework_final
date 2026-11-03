import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { EnvironmentVariables } from './config/environment.validation';

export const API_PREFIX = 'api';
export const SWAGGER_PATH = `${API_PREFIX}/docs`;

/**
 * Applies every cross-cutting setting of the application: route prefix, validation,
 * Prisma error mapping, security headers, cookies, CORS and Swagger.
 * It is shared by `main.ts` and the E2E tests so both run exactly the same configuration.
 *
 * @param app - The Nest application to configure.
 * @returns The same application, configured.
 */
export function configureApp(app: INestApplication): INestApplication {
  const configService =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);

  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const { httpAdapter } = app.get(HttpAdapterHost);
  app.useGlobalFilters(new PrismaExceptionFilter(httpAdapter));
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());
  app.enableCors({
    origin: configService.get('CORS_ORIGIN', { infer: true }),
    credentials: true,
  });
  setupSwagger(app);

  return app;
}

/**
 * Publishes the interactive OpenAPI documentation under `/api/docs`
 * and the raw JSON specification under `/api/docs-json`.
 *
 * @param app - The Nest application to document.
 */
function setupSwagger(app: INestApplication): void {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('ShopDesk API')
    .setDescription(
      'Multi-seller e-commerce API: catalogue, cart, orders, inventory and sales dashboard.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('refresh_token')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(SWAGGER_PATH, app, document);
}
