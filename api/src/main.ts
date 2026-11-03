import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'node:path';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { EnvironmentVariables } from './config/environment.validation';

export const UPLOADS_URL_PREFIX = '/uploads';

/**
 * Starts the HTTP server: shared configuration, static files for uploaded images, then listen.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);

  const configService =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  const uploadDirectory = configService.get('UPLOAD_DIR', { infer: true });
  app.useStaticAssets(resolve(uploadDirectory), { prefix: UPLOADS_URL_PREFIX });

  await app.listen(configService.get('PORT', { infer: true }));
}

void bootstrap();
