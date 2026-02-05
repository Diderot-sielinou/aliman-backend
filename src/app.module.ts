import { MiddlewareConsumer, Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigModule } from './config/config.module';
import { AppConfigService } from './config/config.service';
import { MyLoggerModule } from './my-logger/my-logger.module';
import { AuthModule } from './modules/auth/auth.module';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { RolesModule } from './modules/roles/roles.module';
import { PermissionsModule } from './modules/permissions/permissions.module';

// Context Modules
import { ClsModule } from 'nestjs-cls';
import { RequestContextModule } from './common/context/request-context/request-context.module';
import { PayloadContextMiddleware } from './common/middleware/payload-context.middleware';

// Security & Audit Modules
import { SecurityModule } from './common/security/security.module';
import { AuditModule } from './common/audit/audit.module';

// Feature Modules
import { StoreModule } from './modules/store/store.module';
import { CashRegisterModule } from './modules/cash-register/cash-register.module';
import { StoreSettingModule } from './modules/store-setting/store-setting.module';
import { CashRegisterSessionsModule } from './modules/cash-register-sessions/cash-register-sessions.module';
import { CashMovementModule } from './modules/cash-movement/cash-movement.module';
import { ProductsModule } from './modules/products/products.module';
import { CategoryModule } from './modules/category/category.module';
import { SalesModule } from './modules/sales/sales.module';
import { InvitationModule } from './modules/invitation/invitation.module';
import { PaymentMethodModule } from './modules/payment-method/payment-method.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ReportsModule } from './modules/reports/reports.module';
import { PaymentAnalyticsModule } from './modules/payment-analytics/payment-analytics.module';
import { CloudinaryModule } from './common/cloudinary/cloudinary.module';

// New Feature Modules
import { SupplierModule } from './modules/supplier/supplier.module';
import { PurchaseOrderModule } from './modules/purchase-orders/purchase-order.module';

@Module({
  imports: [
    // ═══════════════════════════════════════════════════════════════
    // CORE MODULES
    // ═══════════════════════════════════════════════════════════════
    MyLoggerModule,
    AppConfigModule,
    
    // ═══════════════════════════════════════════════════════════════
    // CONTEXT & SECURITY
    // ═══════════════════════════════════════════════════════════════
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: (req: Request) =>
          req.headers['x-request-id'] || 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 10),
      },
    }),
    RequestContextModule,
    SecurityModule,
    AuditModule,
    
    // ═══════════════════════════════════════════════════════════════
    // DATABASE
    // ═══════════════════════════════════════════════════════════════
    TypeOrmModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (configService: AppConfigService) => ({
        type: 'postgres',
        host: configService.dbHost,
        port: configService.dbPort,
        username: configService.dbUsername,
        password: configService.dbPassword,
        database: configService.dbName,
        autoLoadEntities: true,
        synchronize: false,
        namingStrategy: new SnakeNamingStrategy(),
        entities: [__dirname + '/entities/**/*.entity{.ts,.js}'],
        logging: configService.typeormLogging,
        // Connection pool settings for production
        extra: {
          max: 20,
          connectionTimeoutMillis: 5000,
          idleTimeoutMillis: 30000,
        },
      }),
    }),
    
    // ═══════════════════════════════════════════════════════════════
    // AUTHENTICATION & AUTHORIZATION
    // ═══════════════════════════════════════════════════════════════
    AuthModule,
    RolesModule,
    PermissionsModule,
    
    // ═══════════════════════════════════════════════════════════════
    // STORE MANAGEMENT
    // ═══════════════════════════════════════════════════════════════
    StoreModule,
    StoreSettingModule,
    InvitationModule,
    
    // ═══════════════════════════════════════════════════════════════
    // CASH REGISTER & PAYMENTS
    // ═══════════════════════════════════════════════════════════════
    CashRegisterModule,
    CashRegisterSessionsModule,
    CashMovementModule,
    PaymentMethodModule,
    
    // ═══════════════════════════════════════════════════════════════
    // PRODUCTS & INVENTORY
    // ═══════════════════════════════════════════════════════════════
    ProductsModule,
    CategoryModule,
    
    // ═══════════════════════════════════════════════════════════════
    // SALES
    // ═══════════════════════════════════════════════════════════════
    SalesModule,
    
    // ═══════════════════════════════════════════════════════════════
    // SUPPLIERS & PURCHASE ORDERS (NEW)
    // ═══════════════════════════════════════════════════════════════
    SupplierModule,
    PurchaseOrderModule,
    
    // ═══════════════════════════════════════════════════════════════
    // ANALYTICS & REPORTS
    // ═══════════════════════════════════════════════════════════════
    AnalyticsModule,
    ReportsModule,
    PaymentAnalyticsModule,
    
    // ═══════════════════════════════════════════════════════════════
    // EXTERNAL SERVICES
    // ═══════════════════════════════════════════════════════════════
    CloudinaryModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(PayloadContextMiddleware).forRoutes('*');
  }
}
