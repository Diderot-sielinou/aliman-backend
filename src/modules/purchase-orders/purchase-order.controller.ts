import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { PurchaseOrderService } from './purchase-order.service';
import {
  CreatePurchaseOrderDto,
  UpdatePurchaseOrderDto,
  AddOrderItemsDto,
  ConfirmOrderDto,
  UpdateTransportInfoDto,
  MarkInTransitDto,
  ReceiveOrderDto,
  RecordPaymentDto,
  CancelOrderDto,
  ListPurchaseOrdersQueryDto,
} from './dto/purchase-order.dto';
import { StoreJwtGuard } from '../auth/guards/store-jwt.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PermissionKeys as Permissions } from '../auth/decorators/permissions.decorator';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';

// ═══════════════════════════════════════════════════════════════
// STORE PURCHASE ORDER ROUTES
// ═══════════════════════════════════════════════════════════════

@Controller('stores/:storeId/purchase-orders')
@UseGuards(StoreJwtGuard, PermissionsGuard, StoreAccessGuard)
export class StorePurchaseOrderController {
  constructor(private readonly purchaseOrderService: PurchaseOrderService) {}

  /**
   * Create a new purchase order
   * POST /api/stores/:storeId/purchase-orders
   */
  @Post()
  @Permissions('purchase_orders:create')
  async createOrder(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Body() dto: CreatePurchaseOrderDto,
  ) {
    return this.purchaseOrderService.createOrder(storeId, dto);
  }

  /**
   * Get all purchase orders for the store
   * GET /api/stores/:storeId/purchase-orders
   */
  @Get()
  @Permissions('purchase_orders:read')
  async getOrders(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Query() query: ListPurchaseOrdersQueryDto,
  ) {
    return this.purchaseOrderService.getStoreOrders(storeId, query);
  }

  /**
   * Get purchase order details
   * GET /api/stores/:storeId/purchase-orders/:orderId
   */
  @Get(':orderId')
  @Permissions('purchase_orders:read')
  async getOrder(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.purchaseOrderService.getOrderById(storeId, orderId);
  }

  /**
   * Update purchase order (only draft/pending)
   * PUT /api/stores/:storeId/purchase-orders/:orderId
   */
  @Put(':orderId')
  @Permissions('purchase_orders:update')
  async updateOrder(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: UpdatePurchaseOrderDto,
  ) {
    return this.purchaseOrderService.updateOrder(storeId, orderId, dto);
  }

  /**
   * Send order to supplier
   * POST /api/stores/:storeId/purchase-orders/:orderId/send
   */
  @Post(':orderId/send')
  @Permissions('purchase_orders:update')
  async sendOrder(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
  ) {
    return this.purchaseOrderService.sendOrder(storeId, orderId);
  }

  /**
   * Cancel order
   * POST /api/stores/:storeId/purchase-orders/:orderId/cancel
   */
  @Post(':orderId/cancel')
  @Permissions('purchase_orders:update')
  async cancelOrder(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: CancelOrderDto,
  ) {
    return this.purchaseOrderService.cancelOrder(storeId, orderId, dto);
  }

  /**
   * Receive and verify order items
   * POST /api/stores/:storeId/purchase-orders/:orderId/receive
   */
  @Post(':orderId/receive')
  @Permissions('purchase_orders:update')
  async receiveOrder(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: ReceiveOrderDto,
  ) {
    return this.purchaseOrderService.receiveOrder(storeId, orderId, dto);
  }

  /**
   * Record a payment for an order
   * POST /api/stores/:storeId/purchase-orders/:orderId/payments
   */
  @Post(':orderId/payments')
  @Permissions('purchase_orders:update')
  async recordPayment(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: RecordPaymentDto,
  ) {
    return this.purchaseOrderService.recordPayment(storeId, orderId, dto);
  }

  /**
   * Get order statistics for dashboard
   * GET /api/stores/:storeId/purchase-orders/stats/summary
   */
  @Get('stats/summary')
  @Permissions('purchase_orders:read')
  async getOrderStats(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.purchaseOrderService.getOrderStats(storeId, dateFrom, dateTo);
  }
}

// ═══════════════════════════════════════════════════════════════
// SUPPLIER PORTAL ROUTES (for suppliers managing orders)
// ═══════════════════════════════════════════════════════════════

@Controller('supplier/purchase-orders')
export class SupplierPurchaseOrderController {
  constructor(private readonly purchaseOrderService: PurchaseOrderService) {}

  /**
   * Supplier confirms an order
   * PUT /api/supplier/purchase-orders/:orderId/confirm
   */
  @Put(':orderId/confirm')
  async confirmOrder(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: ConfirmOrderDto,
  ) {
    return this.purchaseOrderService.confirmOrder(orderId, dto);
  }

  /**
   * Supplier updates transport info
   * PUT /api/supplier/purchase-orders/:orderId/transport
   */
  @Put(':orderId/transport')
  async updateTransportInfo(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: UpdateTransportInfoDto,
  ) {
    return this.purchaseOrderService.updateTransportInfo(orderId, dto);
  }

  /**
   * Supplier marks order as in transit
   * POST /api/supplier/purchase-orders/:orderId/dispatch
   */
  @Post(':orderId/dispatch')
  async markInTransit(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Body() dto: MarkInTransitDto,
  ) {
    return this.purchaseOrderService.markInTransit(orderId, dto);
  }

  /**
   * Supplier marks order as preparing
   * POST /api/supplier/purchase-orders/:orderId/preparing
   */
  @Post(':orderId/preparing')
  async markPreparing(@Param('orderId', ParseIntPipe) orderId: number) {
    return this.purchaseOrderService.markPreparing(orderId);
  }
}
