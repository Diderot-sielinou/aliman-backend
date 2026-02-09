import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { PurchaseOrder } from '../../entities/purchase-order.entity';
import { PurchaseOrderItem } from '../../entities/purchase-order-item.entity';
import { Supplier } from '../../entities/supplier.entity';
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';
import { InventoryMovement } from '../../entities/inventory-movement.entity';

import { PurchaseOrderService } from './purchase-order.service';
import {
  StorePurchaseOrderController,
} from './purchase-order.controller';

import { RequestContextModule } from '../../common/context/request-context/request-context.module';
import { MyLoggerModule } from '../../my-logger/my-logger.module';
import { EmailModule } from '../../common/email/email.module';
import { WhatsAppModule } from 'src/common/WHATSAPP/Whatsapp.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseOrder,
      PurchaseOrderItem,
      Supplier,
      ProductSupplier,
      Product,
      InventoryMovement,
      WhatsAppModule
    ]),
    RequestContextModule,
    MyLoggerModule,
    EmailModule,
    AuthModule
  ],
  controllers: [
    StorePurchaseOrderController,
  ],
  providers: [PurchaseOrderService],
  exports: [PurchaseOrderService],
})
export class PurchaseOrderModule {}
