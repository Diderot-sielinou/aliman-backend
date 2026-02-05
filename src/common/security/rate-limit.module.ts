import { Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

/**
 * Rate Limiting Configuration
 * 
 * Protects the API from:
 * - Brute force attacks
 * - DDoS attempts
 * - Excessive API usage
 * 
 * Different limits for different endpoint types:
 * - Default: 100 requests per minute
 * - Auth endpoints: 5 attempts per minute (stricter for login)
 * - Public endpoints: 30 requests per minute
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            // Default rate limit: 100 requests per minute
            name: 'default',
            ttl: 60000, // 1 minute in milliseconds
            limit: config.get<number>('THROTTLE_LIMIT', 100),
          },
          {
            // Strict rate limit for auth: 5 requests per minute
            name: 'auth',
            ttl: 60000,
            limit: config.get<number>('THROTTLE_AUTH_LIMIT', 5),
          },
          {
            // Short burst limit: 10 requests per second
            name: 'short',
            ttl: 1000,
            limit: config.get<number>('THROTTLE_SHORT_LIMIT', 10),
          },
        ],
        // Skip rate limiting in development if configured
        skipIf: () => {
          const env = config.get<string>('NODE_ENV');
          const skip = config.get<boolean>('SKIP_THROTTLE', false);
          return env === 'development' && skip;
        },
        // Custom error message
        errorMessage: 'Trop de requêtes. Veuillez réessayer dans quelques instants.',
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
export class RateLimitModule {}
