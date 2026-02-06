import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogs, AuditSeverity as EntityAuditSeverity } from '../../entities/audit-logs.entity';
import { RequestContextService } from '../context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';

/**
 * Types of auditable actions
 */
export enum AuditAction {
  // Authentication
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  LOGIN_FAILED = 'LOGIN_FAILED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  PASSWORD_RESET_REQUESTED = 'PASSWORD_RESET_REQUESTED',
  
  // User Management
  USER_CREATED = 'USER_CREATED',
  USER_UPDATED = 'USER_UPDATED',
  USER_DELETED = 'USER_DELETED',
  USER_ROLE_CHANGED = 'USER_ROLE_CHANGED',
  USER_INVITED = 'USER_INVITED',
  USER_ACTIVATED = 'USER_ACTIVATED',
  USER_DEACTIVATED = 'USER_DEACTIVATED',
  
  // Store Management
  STORE_CREATED = 'STORE_CREATED',
  STORE_UPDATED = 'STORE_UPDATED',
  STORE_DELETED = 'STORE_DELETED',
  STORE_SETTINGS_UPDATED = 'STORE_SETTINGS_UPDATED',
  
  // Products
  PRODUCT_CREATED = 'PRODUCT_CREATED',
  PRODUCT_UPDATED = 'PRODUCT_UPDATED',
  PRODUCT_DELETED = 'PRODUCT_DELETED',
  PRODUCT_STOCK_ADJUSTED = 'PRODUCT_STOCK_ADJUSTED',
  PRODUCT_PRICE_CHANGED = 'PRODUCT_PRICE_CHANGED',
  
  // Sales
  SALE_CREATED = 'SALE_CREATED',
  SALE_COMPLETED = 'SALE_COMPLETED',
  SALE_CANCELLED = 'SALE_CANCELLED',
  SALE_REFUNDED = 'SALE_REFUNDED',
  
  // Cash Register
  CASH_REGISTER_OPENED = 'CASH_REGISTER_OPENED',
  CASH_REGISTER_CLOSED = 'CASH_REGISTER_CLOSED',
  CASH_MOVEMENT = 'CASH_MOVEMENT',
  
  // Suppliers
  SUPPLIER_CREATED = 'SUPPLIER_CREATED',
  SUPPLIER_UPDATED = 'SUPPLIER_UPDATED',
  SUPPLIER_DELETED = 'SUPPLIER_DELETED',
  SUPPLIER_LINKED = 'SUPPLIER_LINKED',
  SUPPLIER_UNLINKED = 'SUPPLIER_UNLINKED',
  
  // Purchase Orders
  PURCHASE_ORDER_CREATED = 'PURCHASE_ORDER_CREATED',
  PURCHASE_ORDER_SENT = 'PURCHASE_ORDER_SENT',
  PURCHASE_ORDER_CONFIRMED = 'PURCHASE_ORDER_CONFIRMED',
  PURCHASE_ORDER_RECEIVED = 'PURCHASE_ORDER_RECEIVED',
  PURCHASE_ORDER_CANCELLED = 'PURCHASE_ORDER_CANCELLED',
  PURCHASE_ORDER_PAYMENT = 'PURCHASE_ORDER_PAYMENT',
  
  // Inventory
  INVENTORY_ADJUSTMENT = 'INVENTORY_ADJUSTMENT',
  INVENTORY_TRANSFER = 'INVENTORY_TRANSFER',
  DAMAGED_STOCK_REPORTED = 'DAMAGED_STOCK_REPORTED',
  EXPIRED_STOCK_REPORTED = 'EXPIRED_STOCK_REPORTED',
  
  // Reports
  REPORT_GENERATED = 'REPORT_GENERATED',
  REPORT_EXPORTED = 'REPORT_EXPORTED',
  
  // System
  SETTINGS_UPDATED = 'SETTINGS_UPDATED',
  PERMISSION_GRANTED = 'PERMISSION_GRANTED',
  PERMISSION_REVOKED = 'PERMISSION_REVOKED',
  API_KEY_CREATED = 'API_KEY_CREATED',
  API_KEY_REVOKED = 'API_KEY_REVOKED',
}

/**
 * Severity levels for audit logs
 */
export enum AuditSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical',
}

/**
 * Interface for audit log entry
 */
export interface AuditLogEntry {
  action: AuditAction;
  entityType: string;
  entityId?: number | string;
  description: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  metadata?: Record<string, any>;
  severity?: AuditSeverity;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Enhanced Audit Logging Service
 * 
 * Provides comprehensive audit trail for all critical business operations.
 * Logs are stored in database for compliance and can be queried for reporting.
 */
@Injectable()
export class AuditLogService {
  private readonly ctx = AuditLogService.name;

  constructor(
    @InjectRepository(AuditLogs)
    private readonly auditLogRepo: Repository<AuditLogs>,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
  ) {}

  /**
   * Create an audit log entry
   */
  async log(entry: AuditLogEntry): Promise<AuditLogs> {
    const context = this.requestContext.getContext();

    const auditLog = new AuditLogs();
    auditLog.action = entry.action as string;
    auditLog.entityType = entry.entityType;
    auditLog.entityId = entry.entityId?.toString() ?? null as unknown as string;
    auditLog.oldValue = entry.oldValues ? JSON.stringify(entry.oldValues) : null as unknown as string;
    auditLog.newValue = entry.newValues ? JSON.stringify(entry.newValues) : null as unknown as string;
    auditLog.metadata = entry.metadata 
      ? JSON.stringify({ ...entry.metadata, description: entry.description }) 
      : JSON.stringify({ description: entry.description });
    auditLog.severity = (entry.severity || AuditSeverity.INFO) as EntityAuditSeverity;
    auditLog.userId = context?.userId ?? null;
    auditLog.storeId = context?.storeId ?? null;
    auditLog.storeUserId = context?.storeUserId ?? null;
    auditLog.ipAddress = entry.ipAddress ?? null;
    auditLog.userAgent = entry.userAgent ?? null;
    auditLog.timestamp = new Date();

    const savedLog = await this.auditLogRepo.save(auditLog);

    // Also log to console for immediate visibility
    const logLevel = entry.severity === AuditSeverity.CRITICAL ? 'warn' : 'log';
    this.logger[logLevel](
      `[AUDIT] ${entry.action}: ${entry.description} (entity: ${entry.entityType}/${entry.entityId || 'N/A'})`,
      this.ctx,
    );

    return savedLog;
  }

  /**
   * Log authentication event
   */
  async logAuth(
    action: AuditAction.LOGIN | AuditAction.LOGOUT | AuditAction.LOGIN_FAILED,
    userId: number,
    success: boolean,
    ipAddress?: string,
    userAgent?: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    await this.log({
      action,
      entityType: 'User',
      entityId: userId,
      description: `User ${action.toLowerCase().replace('_', ' ')} ${success ? 'successful' : 'failed'}`,
      severity: success ? AuditSeverity.INFO : AuditSeverity.WARNING,
      ipAddress,
      userAgent,
      metadata,
    });
  }

  /**
   * Log entity creation
   */
  async logCreate(
    entityType: string,
    entityId: number | string,
    entityName: string,
    newValues?: Record<string, any>,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const action = this.getCreateAction(entityType);
    await this.log({
      action,
      entityType,
      entityId,
      description: `Created ${entityType.toLowerCase()}: ${entityName}`,
      newValues: this.sanitizeValues(newValues),
      metadata,
    });
  }

  /**
   * Log entity update
   */
  async logUpdate(
    entityType: string,
    entityId: number | string,
    entityName: string,
    oldValues: Record<string, any>,
    newValues: Record<string, any>,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const action = this.getUpdateAction(entityType);
    const changes = this.getChangedFields(oldValues, newValues);

    if (Object.keys(changes.old).length === 0) {
      return; // No actual changes
    }

    await this.log({
      action,
      entityType,
      entityId,
      description: `Updated ${entityType.toLowerCase()}: ${entityName}`,
      oldValues: this.sanitizeValues(changes.old),
      newValues: this.sanitizeValues(changes.new),
      metadata: {
        ...metadata,
        changedFields: Object.keys(changes.old),
      },
    });
  }

  /**
   * Log entity deletion
   */
  async logDelete(
    entityType: string,
    entityId: number | string,
    entityName: string,
    oldValues?: Record<string, any>,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const action = this.getDeleteAction(entityType);
    await this.log({
      action,
      entityType,
      entityId,
      description: `Deleted ${entityType.toLowerCase()}: ${entityName}`,
      oldValues: this.sanitizeValues(oldValues),
      severity: AuditSeverity.WARNING,
      metadata,
    });
  }

  /**
   * Log financial transaction
   */
  async logTransaction(
    type: 'sale' | 'refund' | 'payment' | 'cash_movement',
    transactionId: number | string,
    amount: number,
    description: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const actionMap: Record<string, AuditAction> = {
      sale: AuditAction.SALE_CREATED,
      refund: AuditAction.SALE_REFUNDED,
      payment: AuditAction.PURCHASE_ORDER_PAYMENT,
      cash_movement: AuditAction.CASH_MOVEMENT,
    };

    await this.log({
      action: actionMap[type] || AuditAction.CASH_MOVEMENT,
      entityType: 'Transaction',
      entityId: transactionId,
      description,
      metadata: {
        ...metadata,
        amount,
        transactionType: type,
      },
      severity: AuditSeverity.INFO,
    });
  }

  /**
   * Log inventory change
   */
  async logInventoryChange(
    productId: number,
    productName: string,
    previousQty: number,
    newQty: number,
    reason: string,
    sourceType?: string,
    sourceId?: number,
  ): Promise<void> {
    await this.log({
      action: AuditAction.INVENTORY_ADJUSTMENT,
      entityType: 'Product',
      entityId: productId,
      description: `Stock adjusted for ${productName}: ${previousQty} → ${newQty} (${reason})`,
      oldValues: { quantityInStock: previousQty },
      newValues: { quantityInStock: newQty },
      metadata: {
        change: newQty - previousQty,
        reason,
        sourceType,
        sourceId,
      },
    });
  }

  /**
   * Query audit logs
   */
  async queryLogs(params: {
    storeId?: number;
    userId?: number;
    action?: AuditAction;
    entityType?: string;
    entityId?: string;
    severity?: AuditSeverity;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
  }) {
    const page = params.page || 1;
    const limit = params.limit || 50;
    const skip = (page - 1) * limit;

    const qb = this.auditLogRepo
      .createQueryBuilder('log')
      .orderBy('log.createdAt', 'DESC');

    if (params.storeId) {
      qb.andWhere('log.storeId = :storeId', { storeId: params.storeId });
    }
    if (params.userId) {
      qb.andWhere('log.userId = :userId', { userId: params.userId });
    }
    if (params.action) {
      qb.andWhere('log.action = :action', { action: params.action });
    }
    if (params.entityType) {
      qb.andWhere('log.entityType = :entityType', { entityType: params.entityType });
    }
    if (params.entityId) {
      qb.andWhere('log.entityId = :entityId', { entityId: params.entityId });
    }
    if (params.severity) {
      qb.andWhere('log.severity = :severity', { severity: params.severity });
    }
    if (params.startDate) {
      qb.andWhere('log.createdAt >= :startDate', { startDate: params.startDate });
    }
    if (params.endDate) {
      qb.andWhere('log.createdAt <= :endDate', { endDate: params.endDate });
    }

    const [logs, total] = await qb.skip(skip).take(limit).getManyAndCount();

    return {
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // PRIVATE HELPERS
  // ═══════════════════════════════════════════════════════════════

  private getCreateAction(entityType: string): AuditAction {
    const actionMap: Record<string, AuditAction> = {
      User: AuditAction.USER_CREATED,
      Store: AuditAction.STORE_CREATED,
      Product: AuditAction.PRODUCT_CREATED,
      Sale: AuditAction.SALE_CREATED,
      Supplier: AuditAction.SUPPLIER_CREATED,
      PurchaseOrder: AuditAction.PURCHASE_ORDER_CREATED,
    };
    return actionMap[entityType] || AuditAction.SETTINGS_UPDATED;
  }

  private getUpdateAction(entityType: string): AuditAction {
    const actionMap: Record<string, AuditAction> = {
      User: AuditAction.USER_UPDATED,
      Store: AuditAction.STORE_UPDATED,
      Product: AuditAction.PRODUCT_UPDATED,
      Supplier: AuditAction.SUPPLIER_UPDATED,
    };
    return actionMap[entityType] || AuditAction.SETTINGS_UPDATED;
  }

  private getDeleteAction(entityType: string): AuditAction {
    const actionMap: Record<string, AuditAction> = {
      User: AuditAction.USER_DELETED,
      Store: AuditAction.STORE_DELETED,
      Product: AuditAction.PRODUCT_DELETED,
      Supplier: AuditAction.SUPPLIER_DELETED,
    };
    return actionMap[entityType] || AuditAction.SETTINGS_UPDATED;
  }

  private getChangedFields(
    oldValues: Record<string, any>,
    newValues: Record<string, any>,
  ): { old: Record<string, any>; new: Record<string, any> } {
    const old: Record<string, any> = {};
    const newV: Record<string, any> = {};

    for (const key of Object.keys(newValues)) {
      if (oldValues[key] !== newValues[key]) {
        old[key] = oldValues[key];
        newV[key] = newValues[key];
      }
    }

    return { old, new: newV };
  }

  private sanitizeValues(values?: Record<string, any>): Record<string, any> | undefined {
    if (!values) return undefined;

    const sensitiveFields = [
      'password',
      'passwordHash',
      'token',
      'refreshToken',
      'apiKey',
      'secret',
      'creditCard',
      'bankAccount',
    ];

    const sanitized = { ...values };
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    return sanitized;
  }
}