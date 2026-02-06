import { Module, Global } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppConfigModule } from '../../config/config.module';
import { AppConfigService } from '../../config/config.service';

/**
 * Security configuration for the application
 * 
 * Includes:
 * - Rate limiting (Throttler)
 * - Security headers (configured in main.ts via Helmet)
 */
@Global()
@Module({
  imports: [
    // Rate Limiting Configuration
    ThrottlerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        throttlers: [
          {
            name: 'short',
            ttl: 1000, // 1 second
            limit: config.throttleShortLimit,
          },
          {
            name: 'auth',
            ttl: 60000, // 1 minute
            limit: config.throttleAuthLimit,
          },
          {
            name: 'long',
            ttl: 60000, // 1 minute
            limit: config.throttleLimit,
          },
        ],
        skipIf: () => config.skipThrottle,
      }),
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class SecurityModule {}

/**
 * Helmet configuration for security headers
 */
export const helmetConfig = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:', 'https://res.cloudinary.com'],
      scriptSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: 'same-origin' as const }, // ✅ Fix: Type assertion
  crossOriginResourcePolicy: { policy: 'same-site' as const }, // ✅ Fix: Type assertion
  dnsPrefetchControl: { allow: false },
  frameguard: { action: 'deny' as const }, // ✅ Fix: Type assertion
  hidePoweredBy: true,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  ieNoOpen: true,
  noSniff: true,
  originAgentCluster: true,
  permittedCrossDomainPolicies: { permittedPolicies: 'none' as const }, // ✅ Fix
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' as const }, // ✅ Fix
  xssFilter: true,
};

/**
 * CORS configuration
 */
export const corsConfig = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://alimana.cc',
      'https://www.alimana.cc',
      'https://alimana-gules.vercel.app',
      /\.vercel\.app$/,
    ];

    if (!origin) {
      return callback(null, true);
    }

    const isAllowed = allowedOrigins.some((allowed) => {
      if (allowed instanceof RegExp) {
        return allowed.test(origin);
      }
      return allowed === origin;
    });

    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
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
};