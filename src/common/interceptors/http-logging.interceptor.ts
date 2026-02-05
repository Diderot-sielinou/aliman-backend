import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';
import { MyLoggerService } from '../../my-logger/my-logger.service';

export interface RequestLog {
  requestId: string;
  method: string;
  url: string;
  userAgent: string;
  ip: string;
  userId?: number;
  storeId?: number;
  timestamp: Date;
  duration?: number;
  statusCode?: number;
  contentLength?: number;
  error?: {
    message: string;
    code?: string;
    stack?: string;
  };
}

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  private readonly ctx = 'HTTP';

  constructor(private readonly logger: MyLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const startTime = Date.now();

    // Generate unique request ID
    const requestId = this.generateRequestId();
    request['requestId'] = requestId;

    // Extract user info from request if available
    const user = request['user'] as any;
    const userId = user?.userId || user?.id;
    const storeId = user?.storeId || request.params?.storeId;

    // Log incoming request
    const requestLog: RequestLog = {
      requestId,
      method: request.method,
      url: request.originalUrl || request.url,
      userAgent: request.get('user-agent') || 'Unknown',
      ip: this.getClientIp(request),
      userId,
      storeId: storeId ? parseInt(storeId, 10) : undefined,
      timestamp: new Date(),
    };

    this.logger.log(
      `→ ${request.method} ${request.url} [${requestId}] ${userId ? `User:${userId}` : 'Anonymous'} ${storeId ? `Store:${storeId}` : ''}`,
      this.ctx,
    );

    // Log request body for POST/PUT/PATCH (excluding sensitive data)
    if (['POST', 'PUT', 'PATCH'].includes(request.method) && request.body) {
      const sanitizedBody = this.sanitizeBody(request.body);
      this.logger.debug(`Request body: ${JSON.stringify(sanitizedBody)}`, this.ctx);
    }

    return next.handle().pipe(
      tap((data) => {
        const duration = Date.now() - startTime;
        const statusCode = response.statusCode;

        requestLog.duration = duration;
        requestLog.statusCode = statusCode;
        requestLog.contentLength = this.getContentLength(data);

        const logLevel = statusCode >= 400 ? 'warn' : 'log';
        this.logger[logLevel](
          `← ${request.method} ${request.url} [${requestId}] ${statusCode} ${duration}ms`,
          this.ctx,
        );
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;
        const statusCode = error.status || 500;

        requestLog.duration = duration;
        requestLog.statusCode = statusCode;
        requestLog.error = {
          message: error.message,
          code: error.code || error.response?.code,
          stack: process.env.NODE_ENV !== 'production' ? error.stack : undefined,
        };

        this.logger.error(
          `← ${request.method} ${request.url} [${requestId}] ${statusCode} ${duration}ms - ${error.message}`,
          error.stack,
          this.ctx,
        );

        throw error;
      }),
    );
  }

  private generateRequestId(): string {
    return `req_${Date.now().toString(36)}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getClientIp(request: Request): string {
    const forwarded = request.headers['x-forwarded-for'];
    if (forwarded) {
      return Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0];
    }
    return request.ip || request.socket?.remoteAddress || 'Unknown';
  }

  private sanitizeBody(body: any): any {
    if (!body || typeof body !== 'object') return body;

    const sensitiveKeys = [
      'password',
      'passwordHash',
      'token',
      'accessToken',
      'refreshToken',
      'secret',
      'apiKey',
      'creditCard',
      'cardNumber',
      'cvv',
      'pin',
    ];

    const sanitized = { ...body };
    for (const key of Object.keys(sanitized)) {
      if (sensitiveKeys.some((sk) => key.toLowerCase().includes(sk.toLowerCase()))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
        sanitized[key] = this.sanitizeBody(sanitized[key]);
      }
    }
    return sanitized;
  }

  private getContentLength(data: any): number {
    try {
      return JSON.stringify(data).length;
    } catch {
      return 0;
    }
  }
}
