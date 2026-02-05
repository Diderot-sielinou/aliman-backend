import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { PurchaseOrder } from '../../entities/purchase-order.entity';
import { PurchaseOrderItem } from '../../entities/purchase-order-item.entity';
import { Supplier } from '../../entities/supplier.entity';
import { StoreSupplierLink } from '../../entities/store-supplier-link.entity';
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';
import { InventoryMovement } from '../../entities/inventory-movement.entity';

import { PurchaseOrderService } from './purchase-order.service';
import {
  StorePurchaseOrderController,
  SupplierPurchaseOrderController,
} from './purchase-order.controller';

import { RequestContextModule } from '../../common/context/request-context/request-context.module';
import { MyLoggerModule } from '../../my-logger/my-logger.module';
import { EmailModule } from '../../common/email/email.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseOrder,
      PurchaseOrderItem,
      Supplier,
      StoreSupplierLink,
      ProductSupplier,
      Product,
      InventoryMovement,
    ]),
    RequestContextModule,
    MyLoggerModule,
    EmailModule,
  ],
  controllers: [
    StorePurchaseOrderController,
    SupplierPurchaseOrderController,
  ],
  providers: [PurchaseOrderService],
  exports: [PurchaseOrderService],
})
export class PurchaseOrderModule {}
