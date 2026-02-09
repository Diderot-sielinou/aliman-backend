import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Supplier } from '../../entities/supplier.entity';
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';
import { Store } from '../../entities/store.entity';

import { SupplierService } from './supplier.service';


import { RequestContextModule } from '../../common/context/request-context/request-context.module';
import { MyLoggerModule } from '../../my-logger/my-logger.module';
import { EmailModule } from '../../common/email/email.module';
import { WhatsAppModule } from 'src/common/WHATSAPP/Whatsapp.module';
import { SupplierController } from './supplier.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Supplier,
      ProductSupplier,
      Product,
      Store,
    ]),
    RequestContextModule,
    MyLoggerModule,
    EmailModule,
    WhatsAppModule,
    AuthModule
  ],
  controllers: [
    SupplierController
  ],
  providers: [SupplierService],
  exports: [SupplierService],
})
export class SupplierModule {}
