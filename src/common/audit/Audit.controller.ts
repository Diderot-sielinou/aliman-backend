import { 
  Controller, 
  Get, 
  Query, 
  Param, 
  UseGuards, 
  ParseIntPipe,
} from '@nestjs/common';
import { AuditLogService, AuditAction, AuditSeverity } from './audit-log.service';
import { RequestContextService } from '../context/request-context/request-context.service';

/**
 * Audit Logs Controller
 * 
 * Endpoints for querying audit logs.
 * Access should be restricted to admin/manager roles in production.
 */
@Controller('audit-logs')
export class AuditController {
  constructor(
    private readonly auditLogService: AuditLogService,
    private readonly requestContext: RequestContextService,
  ) {}

  /**
   * Get audit logs for current store
   * 
   * GET /api/audit-logs?page=1&limit=50&action=PRODUCT_CREATED
   */
  @Get()
  async getLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: AuditAction,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('severity') severity?: AuditSeverity,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const context = this.requestContext.getContext();

    return this.auditLogService.queryLogs({
      storeId: context?.storeId as number | undefined,
      userId: context?.userId as number | undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
      action,
      entityType,
      entityId,
      severity,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  /**
   * Get logs for a specific entity
   * 
   * GET /api/audit-logs/entity/Product/123
   */
  @Get('entity/:entityType/:entityId')
  async getEntityLogs(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
  ) {
    const context = this.requestContext.getContext();

    return this.auditLogService.queryLogs({
      storeId: context?.storeId as number | undefined,
      entityType,
      entityId,
    });
  }

  /**
   * Get logs for current user
   * 
   * GET /api/audit-logs/my-actions
   */
  @Get('my-actions')
  async getMyLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const context = this.requestContext.getContext();

    return this.auditLogService.queryLogs({
      userId: context?.userId as number | undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }

  /**
   * Get critical actions (for monitoring)
   * 
   * GET /api/audit-logs/critical
   */
  @Get('critical')
  async getCriticalLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const context = this.requestContext.getContext();

    return this.auditLogService.queryLogs({
      storeId: context?.storeId as number | undefined,
      severity: AuditSeverity.CRITICAL,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }
}