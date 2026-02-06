import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MyLoggerService } from './my-logger/my-logger.service';
import { ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { HttpLoggingInterceptor } from './common/interceptors/http-logging.interceptor';
import { helmetConfig, corsConfig } from './common/security/security.module';
import { AppConfigService } from './config/config.service';
import * as cookieParser from 'cookie-parser';
import * as compression from 'compression';
import helmet from 'helmet';

async function bootstrap() {
  const logger = new MyLoggerService();
  const app = await NestFactory.create(AppModule, {
    logger,
    rawBody: true,
  });

  // ✅ Récupérer AppConfigService
  const configService = app.get(AppConfigService);

  // ✅ Valider les variables d'environnement critiques
  configService.validateCriticalEnvVars();

  app.enableShutdownHooks();
  logger.log('🚀 Starting Alimana POS backend application...', 'Bootstrap');
  logger.log(`📍 Environment: ${configService.nodeEnv}`, 'Bootstrap');
  logger.log(`💰 Currency: ${configService.defaultCurrency}`, 'Bootstrap');
  logger.log(`🌍 Timezone: ${configService.timezone}`, 'Bootstrap');

  // ═══════════════════════════════════════════════════════════════
  // SECURITY MIDDLEWARE
  // ═══════════════════════════════════════════════════════════════

  if (configService.isProduction) {
    app.use(helmet(helmetConfig as any)); // ✅ Type cast to avoid Helmet type issues
    logger.log('🔒 Helmet security headers enabled', 'Bootstrap');
  }

  // ═══════════════════════════════════════════════════════════════
  // CORS CONFIGURATION
  // ═══════════════════════════════════════════════════════════════

  app.enableCors(corsConfig);
  logger.log('🌐 CORS enabled', 'Bootstrap');

  // ═══════════════════════════════════════════════════════════════
  // MIDDLEWARE
  // ═══════════════════════════════════════════════════════════════

  app.use(cookieParser());
  app.use(compression());

  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', 1);

  // ═══════════════════════════════════════════════════════════════
  // GLOBAL CONFIGURATION
  // ═══════════════════════════════════════════════════════════════

  app.setGlobalPrefix('api');

  app.useGlobalFilters(new AllExceptionsFilter(logger));
  app.useGlobalInterceptors(new HttpLoggingInterceptor(logger));

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      disableErrorMessages: configService.isProduction,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // ═══════════════════════════════════════════════════════════════
  // START SERVER
  // ═══════════════════════════════════════════════════════════════

  const port = configService.appPort;
  await app.listen(port);

  logger.log(`✅ Application running: ${configService.appUrl}/api`, 'Bootstrap');
  logger.log(`🎨 Frontend URL: ${configService.frontendUrl}`, 'Bootstrap');

  // ═══════════════════════════════════════════════════════════════
  // GRACEFUL SHUTDOWN
  // ═══════════════════════════════════════════════════════════════

  const shutdown = async (signal: string) => {
    logger.log(`${signal} signal received: closing application...`, 'Shutdown');
    try {
      await app.close();
      logger.log('✅ Application closed gracefully.', 'Shutdown');
      process.exit(0);
    } catch (error) {
      // ✅ FIX: Proper error typing
      const errorStack = error instanceof Error ? error.stack : String(error);
      logger.error('❌ Error during shutdown:', errorStack, 'Shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error.stack, 'Bootstrap');
    void shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error(`Unhandled Rejection at: ${promise}, reason: ${reason}`, '', 'Bootstrap');
  });
}

bootstrap();