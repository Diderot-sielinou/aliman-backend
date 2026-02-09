/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { StoreUser, StoreUserStatus } from 'src/entities/store-user.entity';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { throwHttpError } from 'src/common/errors/http-exception.helper';
import { ErrorCode } from 'src/common/errors/error-codes.enum';
import { Permission } from 'src/entities/permission.entity';

export interface StoreJwtPayload {
  userId: number; // user_id global
  email: string;
  canCreateStore: boolean;
  storeUserId: number;
  storeId: number;
  roleId: number;
  roleName: string;
  permissions: string[];
  iat?: number;
  exp?: number;
}

/**
 * Store JWT Strategy
 * 
 * Validates JWT tokens for store-level access.
 * Extracts tokens from Authorization header OR cookies (fallback).
 * 
 * ✅ FIXED: Now reads cookies as well as Authorization header
 */
@Injectable()
export class StoreJwtStrategy extends PassportStrategy(Strategy, 'store-jwt') {
  constructor(
    private configService: ConfigService,
    @InjectRepository(StoreUser)
    private storeUsersRepository: Repository<StoreUser>,
  ) {
    const jwtSecret = configService.get<string>('JWT_SECRET');
    if (!jwtSecret) {
      throwHttpError(ErrorCode.INTERNAL_SERVER_ERROR, {
        reason: 'JWT_SECRET environment variable is not defined.',
      });
    }

    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: any) => {
          let token: string | null = null;

          // ✅ PRIORITY 1: Authorization header (for cross-domain and explicit token passing)
          const authHeader = req?.headers?.authorization;
          if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.slice(7);
            console.log('[StoreJwtStrategy] ✅ Token extracted from Authorization header');
            return token;
          }

          // ✅ PRIORITY 2: Cookie (for same-domain, automatic by browser)
          if (req?.cookies?.access_token) {
            token = req.cookies.access_token;
            console.log('[StoreJwtStrategy] ✅ Token extracted from cookie');
            return token;
          }

          // ❌ No token found
          console.warn(
            '[StoreJwtStrategy] ❌ No JWT token found in Authorization header or cookie',
          );
          return null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  /**
   * Validates the JWT payload specific to store access.
   * 
   * Checks:
   * 1. Payload contains required store fields (storeId, storeUserId, roleId, permissions)
   * 2. StoreUser exists in database
   * 3. StoreUser is associated with the userId in the token
   * 4. StoreUser status is ACTIVE
   * 
   * @param payload The payload extracted from the JWT
   * @returns The validated user object for req.user
   * @throws UnauthorizedException if validation fails
   */
  async validate(payload: StoreJwtPayload): Promise<StoreJwtPayload> {
    // ═══════════════════════════════════════════════════════════════
    // 1. VALIDATE PAYLOAD STRUCTURE
    // ═══════════════════════════════════════════════════════════════
    if (
      !payload.storeId ||
      !payload.storeUserId ||
      !payload.roleId ||
      !Array.isArray(payload.permissions)
    ) {
      throwHttpError(ErrorCode.UNAUTHORIZED, {
        reason: 'Store access token is missing required fields.',
        details: {
          hasStoreId: !!payload.storeId,
          hasStoreUserId: !!payload.storeUserId,
          hasRoleId: !!payload.roleId,
          hasPermissions: Array.isArray(payload.permissions),
          payload,
        },
      });
    }

    // ═══════════════════════════════════════════════════════════════
    // 2. VALIDATE STORE USER EXISTS
    // ═══════════════════════════════════════════════════════════════
    const storeUser = await this.storeUsersRepository.findOne({
      where: { id: payload.storeUserId, user: { id: payload.userId } },
      relations: ['user', 'store', 'role', 'role.permissions'],
    });

    if (!storeUser) {
      throwHttpError(ErrorCode.INVALID_CREDENTIALS, {
        reason: 'Store access token is invalid or not associated with the user.',
        details: { storeUserId: payload.storeUserId, userId: payload.userId },
      });
    }

    // ═══════════════════════════════════════════════════════════════
    // 3. VALIDATE STORE USER STATUS
    // ═══════════════════════════════════════════════════════════════
    if (storeUser.status !== StoreUserStatus.ACTIVE) {
      throwHttpError(ErrorCode.FORBIDDEN, {
        reason: 'Your access to this store has been disabled or is pending approval.',
        details: { storeUserId: storeUser.id, status: storeUser.status },
      });
    }

    // ═══════════════════════════════════════════════════════════════
    // 4. RETURN VALIDATED PAYLOAD
    // ═══════════════════════════════════════════════════════════════
    // Return fresh data from database (in case role/permissions changed)
    return {
      userId: payload.userId,
      email: storeUser.user.email,
      canCreateStore: storeUser.user.canCreateStore,
      storeUserId: payload.storeUserId,
      storeId: payload.storeId,
      roleId: storeUser.role.id,
      roleName: storeUser.role.name,
      permissions: storeUser.role.permissions.map((p: Permission) => p.key),
    };
  }
}