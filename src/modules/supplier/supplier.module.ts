import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Supplier } from '../../entities/supplier.entity';
import { StoreSupplierLink } from '../../entities/store-supplier-link.entity';
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';
import { Store } from '../../entities/store.entity';

import { SupplierService } from './supplier.service';
import {
  StoreSupplierController,
  ProductSupplierController,
  PublicSupplierController,
} from './supplier.controller';

import { RequestContextModule } from '../../common/context/request-context/request-context.module';
import { MyLoggerModule } from '../../my-logger/my-logger.module';
import { EmailModule } from '../../common/email/email.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Supplier,
      StoreSupplierLink,
      ProductSupplier,
      Product,
      Store,
    ]),
    RequestContextModule,
    MyLoggerModule,
    EmailModule,
  ],
  controllers: [
    StoreSupplierController,
    ProductSupplierController,
    PublicSupplierController,
  ],
  providers: [SupplierService],
  exports: [SupplierService],
})
export class SupplierModule {}
