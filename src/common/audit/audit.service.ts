import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogs, AuditSeverity as EntityAuditSeverity } from '../../entities/audit-logs.entity';
import { RequestContextService } from '../context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';

/**
 * Alternative Audit Service
 */

export interface AuditData {
  action: string;
  entityType: string;
  entityId?: number | string;
  description: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  metadata?: Record<string, any>;
  severity?: 'info' | 'warning' | 'critical';
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  private readonly ctx = AuditService.name;

  constructor(
    @InjectRepository(AuditLogs)
    private readonly auditLogRepo: Repository<AuditLogs>,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
  ) {}

  /**
   * Log an audit event
   */
  async log(data: AuditData): Promise<AuditLogs | null> {
    try {
      const context = this.requestContext.getContext();

      // ✅ SOLUTION DÉFINITIVE : Construire l'objet directement sans create()
      const auditLog = new AuditLogs();
      auditLog.action = data.action;
      auditLog.entityType = data.entityType;
      auditLog.entityId = data.entityId?.toString() ?? null as unknown as string;
      auditLog.oldValue = data.oldValues ? JSON.stringify(data.oldValues) : null as unknown as string;
      auditLog.newValue = data.newValues ? JSON.stringify(data.newValues) : null as unknown as string;
      auditLog.metadata = data.metadata 
        ? JSON.stringify({ ...data.metadata, description: data.description }) 
        : JSON.stringify({ description: data.description });
      auditLog.severity = (data.severity || 'info') as EntityAuditSeverity;
      auditLog.userId = context?.userId ?? null;
      auditLog.storeId = context?.storeId ?? null;
      auditLog.storeUserId = context?.storeUserId ?? null;
      auditLog.ipAddress = data.ipAddress ?? null;
      auditLog.userAgent = data.userAgent ?? null;
      auditLog.timestamp = new Date();

      const saved = await this.auditLogRepo.save(auditLog);

      // Log to console
      const logLevel = data.severity === 'critical' ? 'warn' : 'log';
      this.logger[logLevel](
        `[AUDIT] ${data.action}: ${data.description}`,
        this.ctx,
      );

      return saved;
    } catch (error) {
      // ✅ Proper error typing
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;
      
      this.logger.error(
        `Failed to log audit event: ${errorMessage}`,
        errorStack,
        this.ctx
      );
      
      return null;
    }
  }

  /**
   * Batch log multiple audit events
   */
  async logBatch(events: AuditData[]): Promise<void> {
    for (const event of events) {
      await this.log(event);
    }
  }

  /**
   * Log authentication events
   */
  async logAuth(
    action: string,
    userId: number,
    success: boolean,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.log({
      action,
      entityType: 'User',
      entityId: userId,
      description: `User ${action} ${success ? 'successful' : 'failed'}`,
      severity: success ? 'info' : 'warning',
      ipAddress,
      userAgent,
    });
  }

  /**
   * Log CRUD operations
   */
  async logCRUD(
    operation: 'CREATE' | 'UPDATE' | 'DELETE',
    entityType: string,
    entityId: number | string,
    entityName: string,
    oldValues?: Record<string, any>,
    newValues?: Record<string, any>,
  ): Promise<void> {
    const descriptions = {
      CREATE: `Created ${entityType.toLowerCase()}: ${entityName}`,
      UPDATE: `Updated ${entityType.toLowerCase()}: ${entityName}`,
      DELETE: `Deleted ${entityType.toLowerCase()}: ${entityName}`,
    };

    await this.log({
      action: `${entityType.toUpperCase()}_${operation}`,
      entityType,
      entityId,
      description: descriptions[operation],
      oldValues,
      newValues,
      severity: operation === 'DELETE' ? 'warning' : 'info',
    });
  }

  /**
   * Query audit logs
   */
  async queryLogs(params: {
    storeId?: number;
    userId?: number;
    action?: string;
    entityType?: string;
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
}