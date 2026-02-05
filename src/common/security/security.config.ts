import { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

/**
 * Security Configuration
 * 
 * Configures various security headers and middleware for the application.
 * Should be called during application bootstrap.
 */
export function configureSecurityMiddleware(app: INestApplication): void {
  // ═══════════════════════════════════════════════════════════════
  // HELMET - Security Headers
  // ═══════════════════════════════════════════════════════════════
  
  app.use(
    helmet({
      // Content Security Policy
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      
      // X-DNS-Prefetch-Control: off
      dnsPrefetchControl: { allow: false },
      
      // X-Frame-Options: DENY (prevent clickjacking)
      frameguard: { action: 'deny' },
      
      // Strict-Transport-Security (HSTS)
      // max-age=31536000 (1 year); includeSubDomains
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      
      // X-Content-Type-Options: nosniff
      noSniff: true,
      
      // Referrer-Policy: strict-origin-when-cross-origin
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      
      // X-XSS-Protection: 0 (disabled as CSP handles this better)
      xssFilter: true,
      
      // X-Powered-By: removed
      hidePoweredBy: true,
      
      // X-Permitted-Cross-Domain-Policies: none
      permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    }),
  );
}

/**
 * Security-related constants and configurations
 */
export const SecurityConfig = {
  // Password requirements
  password: {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumber: true,
    requireSpecialChar: false, // Optional for MVP
    maxLength: 128,
  },
  
  // JWT configuration
  jwt: {
    accessTokenExpiry: '15m',
    refreshTokenExpiry: '7d',
    algorithm: 'HS256' as const,
  },
  
  // Session limits
  session: {
    maxConcurrentSessions: 5,
    sessionTimeout: 30 * 60 * 1000, // 30 minutes
  },
  
  // Rate limiting defaults
  rateLimit: {
    defaultLimit: 100,
    authLimit: 5,
    windowMs: 60000, // 1 minute
  },
  
  // CORS origins (should be moved to environment variables)
  cors: {
    allowedOrigins: [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://alimana.cc',
      'https://www.alimana.cc',
      'https://*.vercel.app',
    ],
    allowedMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Store-Id'],
    exposedHeaders: ['X-Total-Count', 'X-Page', 'X-Limit'],
    credentials: true,
    maxAge: 86400, // 24 hours
  },
  
  // File upload limits
  upload: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedMimeTypes: [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
  },
};

/**
 * Validate password against security requirements
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const config = SecurityConfig.password;
  
  if (password.length < config.minLength) {
    errors.push(`Le mot de passe doit contenir au moins ${config.minLength} caractères`);
  }
  
  if (password.length > config.maxLength) {
    errors.push(`Le mot de passe ne doit pas dépasser ${config.maxLength} caractères`);
  }
  
  if (config.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Le mot de passe doit contenir au moins une lettre majuscule');
  }
  
  if (config.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Le mot de passe doit contenir au moins une lettre minuscule');
  }
  
  if (config.requireNumber && !/[0-9]/.test(password)) {
    errors.push('Le mot de passe doit contenir au moins un chiffre');
  }
  
  if (config.requireSpecialChar && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Le mot de passe doit contenir au moins un caractère spécial');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Sanitize user input to prevent XSS
 */
export function sanitizeInput(input: string): string {
  if (typeof input !== 'string') return input;
  
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Check if IP is in allowed range (for admin endpoints)
 */
export function isAllowedIP(ip: string, allowedRanges: string[]): boolean {
  // Simple implementation - in production, use proper CIDR matching
  if (allowedRanges.length === 0) return true;
  return allowedRanges.some(range => ip.startsWith(range) || ip === range);
}
