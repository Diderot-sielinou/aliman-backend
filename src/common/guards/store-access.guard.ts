import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequestContextService } from '../context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';

export const STORE_ID_PARAM = 'storeIdParam';
export const SKIP_STORE_ACCESS = 'skipStoreAccess';

/**
 * Decorator to specify the route parameter name containing the store ID
 * @param paramName - The name of the route parameter (default: 'storeId')
 */
export const StoreIdParam = (paramName: string = 'storeId') =>
  Reflector.createDecorator<string>().KEY
    ? Reflect.metadata(STORE_ID_PARAM, paramName)
    : (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => {
        Reflect.defineMetadata(STORE_ID_PARAM, paramName, descriptor?.value ?? target);
      };

/**
 * Decorator to skip store access validation for specific endpoints
 */
export const SkipStoreAccess = () =>
  (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => {
    Reflect.defineMetadata(SKIP_STORE_ACCESS, true, descriptor?.value ?? target);
  };

/**
 * Guard that validates store access based on the authenticated user's context.
 * Replaces duplicated validateStoreAccess() logic across services.
 *
 * Usage:
 * 1. Apply guard at controller or route level
 * 2. Use @StoreIdParam('paramName') if the param is not named 'storeId'
 * 3. Use @SkipStoreAccess() to skip validation for specific routes
 *
 * @example
 * ```typescript
 * @Controller('stores/:storeId/products')
 * @UseGuards(StoreAccessGuard)
 * export class ProductsController {
 *   // All routes will validate storeId from URL against context
 * }
 * ```
 */
@Injectable()
export class StoreAccessGuard implements CanActivate {
  private readonly ctx = StoreAccessGuard.name;

  constructor(
    private readonly reflector: Reflector,
    private readonly requestContextService: RequestContextService,
    private readonly logger: MyLoggerService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Check if store access validation should be skipped
    const skipValidation = this.reflector.getAllAndOverride<boolean>(SKIP_STORE_ACCESS, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipValidation) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const { storeId: contextStoreId, userId, storeUserId } = this.requestContextService.getContext();

    // Get the parameter name from metadata or use default
    const storeIdParamName =
      this.reflector.getAllAndOverride<string>(STORE_ID_PARAM, [
        context.getHandler(),
        context.getClass(),
      ]) || 'storeId';

    // Extract store ID from route params
    const routeStoreId = parseInt(request.params[storeIdParamName], 10);

    // If no storeId in route, skip validation (might be a different type of endpoint)
    if (isNaN(routeStoreId)) {
      this.logger.debug(
        `No store ID found in route param '${storeIdParamName}', skipping validation`,
        this.ctx,
      );
      return true;
    }

    // Validate context has required information
    if (!contextStoreId) {
      this.logger.warn(
        `User ${userId} attempted to access store ${routeStoreId} without store context`,
        this.ctx,
      );
      throw new ForbiddenException({
        code: 'CONTEXT_INFO_NOTFOUND',
        message: 'No store context found. Please select a store first.',
      });
    }

    // Validate store access
    if (contextStoreId !== routeStoreId) {
      this.logger.warn(
        `User ${userId} (StoreUser: ${storeUserId}) attempted unauthorized access to store ${routeStoreId} from context store ${contextStoreId}`,
        this.ctx,
      );
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Access denied. You can only access resources from your current store.',
        details: {
          requestedStore: routeStoreId,
          currentStore: contextStoreId,
        },
      });
    }

    this.logger.debug(
      `Store access validated for user ${userId} to store ${routeStoreId}`,
      this.ctx,
    );
    return true;
  }
}

/**
 * Helper function to validate store access programmatically (for services that need manual validation)
 * @deprecated Use StoreAccessGuard instead when possible
 */
export function assertStoreAccess(
  contextStoreId: number | null,
  targetStoreId: number,
  logger?: MyLoggerService,
): void {
  if (!contextStoreId) {
    logger?.warn(`Store access denied: no context store ID`);
    throw new BadRequestException({
      code: 'CONTEXT_INFO_NOTFOUND',
      message: 'No store context found. Please select a store first.',
    });
  }

  if (contextStoreId !== targetStoreId) {
    logger?.warn(
      `Store access denied: context store ${contextStoreId} !== target store ${targetStoreId}`,
    );
    throw new ForbiddenException({
      code: 'FORBIDDEN',
      message: 'Access denied. You can only access resources from your current store.',
    });
  }
}
