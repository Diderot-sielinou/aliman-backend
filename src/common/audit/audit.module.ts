import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogs } from '../../entities/audit-logs.entity';
import { AuditService } from './audit.service';
import { AuditLogService } from './audit-log.service';
import { RequestContextModule } from '../context/request-context/request-context.module';
import { MyLoggerModule } from '../../my-logger/my-logger.module';
import { AuditController } from './Audit.controller';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([AuditLogs]),
    RequestContextModule,
    MyLoggerModule,
  ],
  controllers: [AuditController],
  providers: [AuditService, AuditLogService],
  exports: [AuditService, AuditLogService],
})
export class AuditModule {}
