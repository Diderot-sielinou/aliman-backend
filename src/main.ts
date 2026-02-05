import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MyLoggerService } from './my-logger/my-logger.service';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { HttpLoggingInterceptor } from './common/interceptors/http-logging.interceptor';
import { helmetConfig, corsConfig } from './common/security/security.module';
import * as cookieParser from 'cookie-parser';
import * as compression from 'compression';
import helmet from 'helmet';

async function bootstrap() {
  const logger = new MyLoggerService();
  const app = await NestFactory.create(AppModule, {
    logger,
    // Enable raw body for webhooks
    rawBody: true,
  });

  app.enableShutdownHooks();
  logger.log('🚀 Starting Alimana POS backend application...', 'Bootstrap');
  logger.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`, 'Bootstrap');

  // ═══════════════════════════════════════════════════════════════
  // SECURITY MIDDLEWARE
  // ═══════════════════════════════════════════════════════════════

  // Helmet for security headers
  if (process.env.NODE_ENV === 'production') {
    app.use(helmet(helmetConfig));
    logger.log('🔒 Helmet security headers enabled', 'Bootstrap');
  }

  // ═══════════════════════════════════════════════════════════════
  // CORS CONFIGURATION
  // ═══════════════════════════════════════════════════════════════

  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://alimana-gules.vercel.app',
      'https://www.alimana.cc',
      'https://alimana.cc',
      /\.vercel\.app$/,
    ],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'Origin',
      'X-Store-Id',
      'X-Request-Id',
    ],
    exposedHeaders: ['X-Total-Count', 'X-Request-Id'],
    maxAge: 86400,
  });

  // ═══════════════════════════════════════════════════════════════
  // MIDDLEWARE
  // ═══════════════════════════════════════════════════════════════

  // Cookie parser
  app.use(cookieParser());

  // Compression for responses
  app.use(compression());

  // Trust proxy (for rate limiting behind reverse proxy)
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', 1);

  // ═══════════════════════════════════════════════════════════════
  // GLOBAL CONFIGURATION
  // ═══════════════════════════════════════════════════════════════

  // API prefix
  app.setGlobalPrefix('api');

  // API versioning (optional - enable when needed)
  // app.enableVersioning({
  //   type: VersioningType.URI,
  //   defaultVersion: '1',
  // });

  // Global exception filter
  app.useGlobalFilters(new AllExceptionsFilter(logger));

  // Global HTTP logging interceptor
  app.useGlobalInterceptors(new HttpLoggingInterceptor(logger));

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      disableErrorMessages: process.env.NODE_ENV === 'production',
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // ═══════════════════════════════════════════════════════════════
  // START SERVER
  // ═══════════════════════════════════════════════════════════════

  const port = process.env.PORT || 3000;
  await app.listen(port);

  logger.log(`✅ Application is running on: http://localhost:${port}/api`, 'Bootstrap');
  logger.log(`📚 API Documentation: http://localhost:${port}/api/docs (if enabled)`, 'Bootstrap');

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
      logger.error('❌ Error during shutdown:', error.stack, 'Shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error.stack, 'Bootstrap');
    void shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error(`Unhandled Rejection at: ${promise}, reason: ${reason}`, '', 'Bootstrap');
  });
}

// eslint-disable-next-line @typescript-eslint/no-floating-promises
bootstrap();
