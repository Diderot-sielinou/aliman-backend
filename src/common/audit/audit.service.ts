import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogs } from '../../entities/audit-logs.entity';
import { RequestContextService } from '../context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';

/**
 * Types of auditable actions
 */
export enum AuditAction {
  // Authentication
  LOGIN = 'auth.login',
  LOGOUT = 'auth.logout',
  LOGIN_FAILED = 'auth.login_failed',
  PASSWORD_CHANGED = 'auth.password_changed',
  PASSWORD_RESET_REQUESTED = 'auth.password_reset_requested',
  
  // Store Management
  STORE_CREATED = 'store.created',
  STORE_UPDATED = 'store.updated',
  STORE_DELETED = 'store.deleted',
  STORE_SETTINGS_UPDATED = 'store.settings_updated',
  
  // User Management
  USER_INVITED = 'user.invited',
  USER_JOINED = 'user.joined',
  USER_ROLE_CHANGED = 'user.role_changed',
  USER_DEACTIVATED = 'user.deactivated',
  USER_REACTIVATED = 'user.reactivated',
  
  // Products
  PRODUCT_CREATED = 'product.created',
  PRODUCT_UPDATED = 'product.updated',
  PRODUCT_DELETED = 'product.deleted',
  PRODUCT_STOCK_ADJUSTED = 'product.stock_adjusted',
  
  // Sales
  SALE_COMPLETED = 'sale.completed',
  SALE_REFUNDED = 'sale.refunded',
  SALE_CANCELLED = 'sale.cancelled',
  
  // Purchase Orders
  PURCHASE_ORDER_CREATED = 'purchase_order.created',
  PURCHASE_ORDER_SENT = 'purchase_order.sent',
  PURCHASE_ORDER_RECEIVED = 'purchase_order.received',
  PURCHASE_ORDER_CANCELLED = 'purchase_order.cancelled',
  
  // Suppliers
  SUPPLIER_LINKED = 'supplier.linked',
  SUPPLIER_UNLINKED = 'supplier.unlinked',
  SUPPLIER_RATED = 'supplier.rated',
  
  // Cash Register
  CASH_REGISTER_OPENED = 'cash_register.opened',
  CASH_REGISTER_CLOSED = 'cash_register.closed',
  CASH_MOVEMENT_RECORDED = 'cash_register.movement',
  
  // Inventory
  INVENTORY_ADJUSTED = 'inventory.adjusted',
  STOCK_TAKE_COMPLETED = 'inventory.stock_take',
  
  // Reports
  DAMAGED_REPORT_CREATED = 'report.damaged_created',
  EXPENSE_RECORDED = 'report.expense_recorded',
}

/**
 * Severity levels for audit events
 */
export enum AuditSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical',
}

export interface AuditLogData {
  action: AuditAction | string;
  entityType: string;
  entityId?: number | string;
  storeId?: number;
  userId?: number;
  storeUserId?: number;
  oldValue?: Record<string, any>;
  newValue?: Record<string, any>;
  metadata?: Record<string, any>;
  severity?: AuditSeverity;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  private readonly ctx = AuditService.name;

  constructor(
    @InjectRepository(AuditLogs)
    private readonly auditRepo: Repository<AuditLogs>,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
  ) {}

  /**
   * Log an audit event
   */
  async log(data: AuditLogData): Promise<AuditLogs> {
    try {
      // Get context info
      const context = this.requestContext.getContext();
      
      const audit = this.auditRepo.create({
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId?.toString(),
        storeId: data.storeId || context.storeId,
        userId: data.userId || context.userId,
        storeUserId: data.storeUserId || context.storeUserId,
        oldValue: data.oldValue ? JSON.stringify(data.oldValue) : null,
        newValue: data.newValue ? JSON.stringify(data.newValue) : null,
        metadata: data.metadata ? JSON.stringify(data.metadata) : null,
        severity: data.severity || AuditSeverity.INFO,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        createdAt: new Date(),
      });

      const saved = await this.auditRepo.save(audit);

      // Also log to console for immediate visibility
      this.logger.log(
        `[AUDIT] ${data.action} - ${data.entityType}${data.entityId ? `:${data.entityId}` : ''} by User:${audit.userId}`,
        this.ctx,
      );

      return saved;
    } catch (error) {
      // Don't fail the main operation if audit logging fails
      this.logger.error(`Failed to log audit event: ${error.message}`, error.stack, this.ctx);
      return null;
    }
  }

  /**
   * Log authentication event
   */
  async logAuth(
    action: AuditAction.LOGIN | AuditAction.LOGOUT | AuditAction.LOGIN_FAILED,
    userId: number,
    metadata?: Record<string, any>,
  ): Promise<void> {
    await this.log({
      action,
      entityType: 'User',
      entityId: userId,
      userId,
      metadata,
      severity: action === AuditAction.LOGIN_FAILED ? AuditSeverity.WARNING : AuditSeverity.INFO,
    });
  }

  /**
   * Log entity change (create, update, delete)
   */
  async logEntityChange(
    action: AuditAction | string,
    entityType: string,
    entityId: number | string,
    options?: {
      oldValue?: Record<string, any>;
      newValue?: Record<string, any>;
      storeId?: number;
      metadata?: Record<string, any>;
    },
  ): Promise<void> {
    await this.log({
      action,
      entityType,
      entityId,
      storeId: options?.storeId,
      oldValue: options?.oldValue,
      newValue: options?.newValue,
      metadata: options?.metadata,
    });
  }

  /**
   * Log business event
   */
  async logBusinessEvent(
    action: AuditAction | string,
    description: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    await this.log({
      action,
      entityType: 'BusinessEvent',
      metadata: { description, ...metadata },
    });
  }

  /**
   * Get audit logs for an entity
   */
  async getEntityAuditLogs(
    entityType: string,
    entityId: number | string,
    options?: { limit?: number; offset?: number },
  ): Promise<{ logs: AuditLogs[]; total: number }> {
    const [logs, total] = await this.auditRepo.findAndCount({
      where: { entityType, entityId: entityId.toString() },
      order: { createdAt: 'DESC' },
      take: options?.limit || 50,
      skip: options?.offset || 0,
    });

    return { logs, total };
  }

  /**
   * Get audit logs for a store
   */
  async getStoreAuditLogs(
    storeId: number,
    options?: {
      action?: string;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ logs: AuditLogs[]; total: number }> {
    const qb = this.auditRepo
      .createQueryBuilder('audit')
      .where('audit.storeId = :storeId', { storeId });

    if (options?.action) {
      qb.andWhere('audit.action = :action', { action: options.action });
    }

    if (options?.startDate) {
      qb.andWhere('audit.createdAt >= :startDate', { startDate: options.startDate });
    }

    if (options?.endDate) {
      qb.andWhere('audit.createdAt <= :endDate', { endDate: options.endDate });
    }

    qb.orderBy('audit.createdAt', 'DESC')
      .take(options?.limit || 100)
      .skip(options?.offset || 0);

    const [logs, total] = await qb.getManyAndCount();

    return { logs, total };
  }
}
