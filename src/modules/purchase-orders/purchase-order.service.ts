import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Between, In, ILike } from 'typeorm';

import {
  PurchaseOrder,
  PurchaseOrderStatus,
  PurchaseOrderType,
  PaymentStatus,
} from '../../entities/purchase-order.entity';
import {
  PurchaseOrderItem,
  ItemReceptionStatus,
  OrderItemReason,
} from '../../entities/purchase-order-item.entity';
import { Supplier } from '../../entities/supplier.entity';
import { StoreSupplierLink, LinkStatus } from '../../entities/store-supplier-link.entity';
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';
import {
  InventoryMovement,
  InventoryMovementType,
  InventorySourceType,
} from '../../entities/inventory-movement.entity';

import { RequestContextService } from '../../common/context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';
import { EmailService } from '../../common/email/email.service';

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

@Injectable()
export class PurchaseOrderService {
  private readonly ctx = PurchaseOrderService.name;

  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orderRepo: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderItem)
    private readonly itemRepo: Repository<PurchaseOrderItem>,
    @InjectRepository(Supplier)
    private readonly supplierRepo: Repository<Supplier>,
    @InjectRepository(StoreSupplierLink)
    private readonly storeLinkRepo: Repository<StoreSupplierLink>,
    @InjectRepository(ProductSupplier)
    private readonly productSupplierRepo: Repository<ProductSupplier>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(InventoryMovement)
    private readonly inventoryMovementRepo: Repository<InventoryMovement>,
    private readonly dataSource: DataSource,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
    private readonly emailService: EmailService,
  ) {}

  // ═══════════════════════════════════════════════════════════════
  // ORDER CREATION
  // ═══════════════════════════════════════════════════════════════

  /**
   * Create a new purchase order
   */
  async createOrder(storeId: number, dto: CreatePurchaseOrderDto): Promise<PurchaseOrder> {
    const { storeUserId } = this.requestContext.getContext();

    this.logger.log(
      `Creating purchase order for store ${storeId} to supplier ${dto.supplierId}`,
      this.ctx,
    );

    // Verify supplier is linked to store
    const supplierLink = await this.storeLinkRepo.findOne({
      where: { storeId, supplierId: dto.supplierId, status: LinkStatus.ACTIVE },
      relations: ['supplier'],
    });

    if (!supplierLink) {
      throw new BadRequestException({
        code: 'SUPPLIER_NOT_LINKED',
        message: "Ce fournisseur n'est pas lié à votre boutique",
      });
    }

    const supplier = supplierLink.supplier;

    return this.dataSource.transaction(async (manager) => {
      // Generate order number
      const orderNumber = await this.generateOrderNumber(storeId, manager);

      // Create order
      const order = manager.create(PurchaseOrder, {
        orderNumber,
        orderType: dto.orderType || PurchaseOrderType.MANUAL,
        storeId,
        supplierId: supplier.id,
        supplierName: supplier.businessName,
        supplierPhone: supplier.phone ?? undefined,
        supplierEmail: supplier.email ?? undefined,
        status: dto.sendImmediately ? PurchaseOrderStatus.PENDING : PurchaseOrderStatus.DRAFT,
        expectedDeliveryDate: dto.expectedDeliveryDate ? new Date(dto.expectedDeliveryDate) : null,
        deliveryAddress: dto.deliveryAddress,
        deliveryInstructions: dto.deliveryInstructions,
        paymentMethod: dto.paymentMethod,
        paymentTerms:
          dto.paymentTerms || supplierLink.customPaymentTerms || supplier.defaultPaymentTerms,
        storeNotes: dto.storeNotes,
        urgencyLevel: dto.urgencyLevel || 'normal',
        createdById: storeUserId ?? null,
        currency: 'XAF',
      } as any); // ✅ Cast temporaire

      // Process items
      let subtotal = 0;
      const orderItems: PurchaseOrderItem[] = [];

      for (const itemDto of dto.items) {
        // Get product
        const product = await manager.findOne(Product, {
          where: { id: itemDto.productId, storeId },
        });

        if (!product) {
          throw new NotFoundException({
            code: 'PRODUCT_NOT_FOUND',
            message: `Produit avec ID ${itemDto.productId} introuvable`,
          });
        }

        // Get product-supplier link for pricing
        let unitPrice = itemDto.unitPrice;
        if (!unitPrice) {
          const productSupplier = await manager.findOne(ProductSupplier, {
            where: { productId: itemDto.productId, supplierId: supplier.id, isActive: true },
          });

          if (productSupplier) {
            unitPrice = Number(productSupplier.purchasePrice);
          } else {
            throw new BadRequestException({
              code: 'NO_PRICE_DEFINED',
              message: `Aucun prix défini pour le produit ${product.name} chez ce fournisseur`,
            });
          }
        }

        const totalPrice = unitPrice * itemDto.quantity;
        subtotal += totalPrice;

        const orderItem = manager.create(PurchaseOrderItem, {
          productId: product.id,
          productName: product.name,
          productSku: product.sku || undefined,
          productBarcode: product.barcode || undefined,
          unit: product.unit,
          quantityOrdered: itemDto.quantity,
          unitPrice,
          totalPrice,
          finalTotal: totalPrice,
          orderReason: OrderItemReason.MANUAL,
          stockAtOrderTime: product.quantityInStock,
          reorderPoint: product.lowStockThreshold || undefined,
          receptionStatus: ItemReceptionStatus.PENDING,
          notes: itemDto.notes,
        });

        orderItems.push(orderItem);
      }

      // Calculate totals
      order.subtotal = subtotal;
      order.deliveryCost = supplierLink.customDeliveryCost ?? supplier.defaultDeliveryCost ?? 0;

      // Check for free delivery threshold
      const freeDeliveryThreshold =
        supplierLink.customFreeDeliveryThreshold ?? supplier.freeDeliveryThreshold;
      if (freeDeliveryThreshold && subtotal >= freeDeliveryThreshold) {
        order.deliveryCost = 0;
      }

      // Apply discount
      if (supplierLink.discountPercent) {
        order.discountPercent = Number(supplierLink.discountPercent);
        order.discountAmount = subtotal * (order.discountPercent / 100);
      }

      order.totalAmount = subtotal + Number(order.deliveryCost) - Number(order.discountAmount || 0);

      // Save order
      const savedOrder = await manager.save(PurchaseOrder, order);

      // Save items with order reference
      for (const item of orderItems) {
        item.purchaseOrderId = savedOrder.id;
      }
      await manager.save(PurchaseOrderItem, orderItems);

      // If sending immediately, notify supplier
      if (dto.sendImmediately && storeUserId) {
        savedOrder.sentAt = new Date();
        savedOrder.sentById = storeUserId;
        await manager.save(PurchaseOrder, savedOrder);
        await this.notifySupplierNewOrder(savedOrder, supplier);
      }

      this.logger.log(`Purchase order ${orderNumber} created successfully`, this.ctx);

      // Load items for response
      savedOrder.items = orderItems;
      return savedOrder;
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // ORDER RETRIEVAL
  // ═══════════════════════════════════════════════════════════════

  /**
   * Get orders for a store
   */
  async getStoreOrders(storeId: number, query: ListPurchaseOrdersQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.supplier', 'supplier')
      .leftJoinAndSelect('order.items', 'items')
      .where('order.storeId = :storeId', { storeId });

    if (query.status) {
      qb.andWhere('order.status = :status', { status: query.status });
    }

    if (query.supplierId) {
      qb.andWhere('order.supplierId = :supplierId', { supplierId: query.supplierId });
    }

    if (query.dateFrom) {
      qb.andWhere('order.createdAt >= :dateFrom', { dateFrom: new Date(query.dateFrom) });
    }

    if (query.dateTo) {
      qb.andWhere('order.createdAt <= :dateTo', { dateTo: new Date(query.dateTo) });
    }

    if (query.search) {
      qb.andWhere('(order.orderNumber ILIKE :search OR supplier.businessName ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    // Sorting
    const sortField = query.sortBy || 'order.createdAt';
    const sortOrder = query.sortOrder || 'DESC';
    qb.orderBy(sortField, sortOrder);

    const [items, total] = await qb.skip(skip).take(limit).getManyAndCount();

    return {
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get order by ID
   */
  async getOrderById(storeId: number, orderId: number): Promise<PurchaseOrder> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId, storeId },
      relations: ['supplier', 'items', 'items.product', 'createdBy', 'receivedBy'],
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: `Commande avec ID ${orderId} introuvable`,
      });
    }

    return order;
  }

  // ═══════════════════════════════════════════════════════════════
  // ORDER UPDATES (STORE SIDE)
  // ═══════════════════════════════════════════════════════════════

  /**
   * Update order details (only if draft or pending)
   */
  async updateOrder(
    storeId: number,
    orderId: number,
    dto: UpdatePurchaseOrderDto,
  ): Promise<PurchaseOrder> {
    const order = await this.getOrderById(storeId, orderId);

    if (!order.canBeModified()) {
      throw new BadRequestException({
        code: 'ORDER_CANNOT_BE_MODIFIED',
        message: 'Cette commande ne peut plus être modifiée',
      });
    }

    Object.assign(order, {
      ...dto,
      expectedDeliveryDate: dto.expectedDeliveryDate
        ? new Date(dto.expectedDeliveryDate)
        : order.expectedDeliveryDate,
    });

    return this.orderRepo.save(order);
  }

  /**
   * Send order to supplier
   */
  async sendOrder(storeId: number, orderId: number): Promise<PurchaseOrder> {
    const { storeUserId } = this.requestContext.getContext();

    if (!storeUserId) {
      throw new BadRequestException({
        code: 'USER_NOT_FOUND',
        message: 'Utilisateur non identifié',
      });
    }

    const order = await this.getOrderById(storeId, orderId);

    if (order.status !== PurchaseOrderStatus.DRAFT) {
      throw new BadRequestException({
        code: 'ORDER_ALREADY_SENT',
        message: 'Cette commande a déjà été envoyée',
      });
    }

    order.status = PurchaseOrderStatus.PENDING;
    order.sentAt = new Date();
    order.sentById = storeUserId;
    order.statusUpdatedAt = new Date();

    const savedOrder = await this.orderRepo.save(order);

    // Notify supplier
    await this.notifySupplierNewOrder(savedOrder, order.supplier);

    this.logger.log(`Order ${order.orderNumber} sent to supplier`, this.ctx);

    return savedOrder;
  }

  /**
   * Cancel order
   */
  async cancelOrder(storeId: number, orderId: number, dto: CancelOrderDto): Promise<PurchaseOrder> {
    const { storeUserId } = this.requestContext.getContext();

    if (!storeUserId) {
      throw new BadRequestException({
        code: 'USER_NOT_FOUND',
        message: 'Utilisateur non identifié',
      });
    }

    const order = await this.getOrderById(storeId, orderId);

    if (!order.canBeCancelled()) {
      throw new BadRequestException({
        code: 'ORDER_CANNOT_BE_CANCELLED',
        message: 'Cette commande ne peut pas être annulée',
      });
    }

    order.status = PurchaseOrderStatus.CANCELLED;
    order.cancelledAt = new Date();
    order.cancelledById = storeUserId;
    order.cancellationReason = dto.reason;
    order.statusUpdatedAt = new Date();

    const savedOrder = await this.orderRepo.save(order);

    // Notify supplier if order was already sent
    if (order.sentAt) {
      await this.notifySupplierOrderCancelled(savedOrder);
    }

    this.logger.log(`Order ${order.orderNumber} cancelled`, this.ctx);

    return savedOrder;
  }

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER ACTIONS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Supplier confirms an order
   */
  async confirmOrder(orderId: number, dto: ConfirmOrderDto): Promise<PurchaseOrder> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId },
      relations: ['items'],
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Commande introuvable',
      });
    }

    if (order.status !== PurchaseOrderStatus.PENDING) {
      throw new BadRequestException({
        code: 'INVALID_ORDER_STATUS',
        message: 'Cette commande ne peut pas être confirmée',
      });
    }

    order.status = PurchaseOrderStatus.CONFIRMED;
    order.confirmedAt = new Date();
    order.statusUpdatedAt = new Date();

    // ✅ Vérifier avant d'assigner
    if (dto.supplierNotes) {
      order.supplierNotes = dto.supplierNotes;
    }

    if (dto.estimatedDeliveryDate) {
      order.expectedDeliveryDate = new Date(dto.estimatedDeliveryDate);
    }

    const savedOrder = await this.orderRepo.save(order);

    // Notify store
    await this.notifyStoreOrderConfirmed(savedOrder);

    this.logger.log(`Order ${order.orderNumber} confirmed by supplier`, this.ctx);

    return savedOrder;
  }

  /**
   * Supplier updates transport info
   */
  async updateTransportInfo(orderId: number, dto: UpdateTransportInfoDto): Promise<PurchaseOrder> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Commande introuvable',
      });
    }

    Object.assign(order, {
      courierName: dto.courierName,
      courierPhone: dto.courierPhone,
      vehicleType: dto.vehicleType,
      vehiclePlate: dto.vehiclePlate,
      estimatedDepartureTime: dto.estimatedDepartureTime
        ? new Date(dto.estimatedDepartureTime)
        : order.estimatedDepartureTime,
      estimatedArrivalTime: dto.estimatedArrivalTime
        ? new Date(dto.estimatedArrivalTime)
        : order.estimatedArrivalTime,
      trackingNotes: dto.trackingNotes,
    });

    return this.orderRepo.save(order);
  }

  /**
   * Supplier marks order as in transit
   */
  async markInTransit(orderId: number, dto: MarkInTransitDto): Promise<PurchaseOrder> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Commande introuvable',
      });
    }

    if (![PurchaseOrderStatus.CONFIRMED, PurchaseOrderStatus.PREPARING].includes(order.status)) {
      throw new BadRequestException({
        code: 'INVALID_ORDER_STATUS',
        message: 'Cette commande ne peut pas être marquée en transit',
      });
    }

    order.status = PurchaseOrderStatus.IN_TRANSIT;
    order.actualDepartureTime = new Date();
    order.statusUpdatedAt = new Date();

    if (dto.courierName) order.courierName = dto.courierName;
    if (dto.courierPhone) order.courierPhone = dto.courierPhone;
    if (dto.estimatedArrivalTime) order.estimatedArrivalTime = new Date(dto.estimatedArrivalTime);
    if (dto.trackingNotes) order.trackingNotes = dto.trackingNotes;

    const savedOrder = await this.orderRepo.save(order);

    // Notify store
    await this.notifyStoreOrderInTransit(savedOrder);

    this.logger.log(`Order ${order.orderNumber} marked as in transit`, this.ctx);

    return savedOrder;
  }

  // ═══════════════════════════════════════════════════════════════
  // RECEPTION
  // ═══════════════════════════════════════════════════════════════

  /**
   * Receive and verify order items
   */
  async receiveOrder(
    storeId: number,
    orderId: number,
    dto: ReceiveOrderDto,
  ): Promise<PurchaseOrder> {
    const { storeUserId } = this.requestContext.getContext();

    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(PurchaseOrder, {
        where: { id: orderId, storeId },
        relations: ['items', 'items.product'],
      });

      if (!order) {
        throw new NotFoundException({
          code: 'ORDER_NOT_FOUND',
          message: 'Commande introuvable',
        });
      }

      if (![PurchaseOrderStatus.IN_TRANSIT, PurchaseOrderStatus.DELIVERED].includes(order.status)) {
        throw new BadRequestException({
          code: 'INVALID_ORDER_STATUS',
          message: 'Cette commande ne peut pas être réceptionnée',
        });
      }

      let hasDiscrepancies = false;
      let allReceived = true;

      // Process each item
      for (const itemDto of dto.items) {
        const item = order.items.find((i) => i.id === itemDto.itemId);
        if (!item) continue;

        // Update item reception
        item.quantityReceived = itemDto.quantityReceived;
        item.quantityAccepted =
          itemDto.quantityReceived -
          (itemDto.quantityDamaged || 0) -
          (itemDto.quantityRejected || 0);
        item.quantityDamaged = itemDto.quantityDamaged || 0;
        item.quantityRejected = itemDto.quantityRejected || 0;
        item.quantityMissing = Math.max(0, item.quantityOrdered - itemDto.quantityReceived);
        item.condition = itemDto.condition as string;
        item.batchNumber = itemDto.batchNumber as string;
        item.lotNumber = itemDto.lotNumber as string;
        item.receptionNotes = itemDto.notes as string;
        item.expiryDate = itemDto.expiryDate ? new Date(itemDto.expiryDate) : null!;
        item.receptionPhotos = itemDto.photos as string[];
        item.receivedAt = new Date();

        // Determine reception status
        if (itemDto.quantityReceived === 0) {
          item.receptionStatus = ItemReceptionStatus.NOT_RECEIVED;
          allReceived = false;
        } else if (itemDto.quantityReceived >= item.quantityOrdered) {
          item.receptionStatus = ItemReceptionStatus.RECEIVED;
        } else {
          item.receptionStatus = ItemReceptionStatus.PARTIAL;
          allReceived = false;
        }

        if (item.hasDiscrepancy) {
          hasDiscrepancies = true;
        }

        await manager.save(PurchaseOrderItem, item);

        // Update product stock if item accepted
        if (item.quantityAccepted > 0 && item.productId) {
          // ✅ Récupérer le produit pour avoir previousStock
          const product = await manager.findOne(Product, {
            where: { id: item.productId },
          });

          if (product) {
            const previousStock = product.quantityInStock;
            const newStock = previousStock + item.quantityAccepted;

            // Mettre à jour le stock
            await manager.update(Product, { id: item.productId }, { quantityInStock: newStock });

            // Create inventory movement
            const movement = manager.create(InventoryMovement, {
              storeId,
              productId: item.productId,
              type: 'IN',
              movementType: InventoryMovementType.PURCHASE,
              sourceType: InventorySourceType.PURCHASE_ORDER,
              sourceId: order.id,
              sourceDescription: `Réception commande ${order.orderNumber}`,
              quantity: item.quantityAccepted,
              previousStock,
              newStock,
              reason: `Réception commande fournisseur ${order.supplierName}`,
              batchNumber: item.batchNumber || null,
              expiryDate: item.expiryDate || null,
              unitPrice: item.unitPrice,
              totalValue: item.quantityAccepted * item.unitPrice,
              createdById: storeUserId || null,
            });

            await manager.save(InventoryMovement, movement);
          }
        }
      }

      // Update order status
      order.status = allReceived ? PurchaseOrderStatus.COMPLETED : PurchaseOrderStatus.PARTIAL;
      order.receivedAt = new Date();

      // ✅ Vérifier storeUserId avant d'assigner
      if (storeUserId) {
        order.receivedById = storeUserId;
      }
      order.receivedByName = dto.receivedByName ?? '';
      order.receptionNotes = dto.receptionNotes ?? null!;
      order.receptionPhotos = dto.receptionPhotos ?? null!;
      order.digitalSignature = dto.digitalSignature ?? null!;
      order.hasDiscrepancies = hasDiscrepancies;
      order.statusUpdatedAt = new Date();
      order.actualDeliveryDate = new Date();

      const savedOrder = await manager.save(PurchaseOrder, order);

      // Update supplier statistics
      await this.updateSupplierStats(order.storeId, order.supplierId, order, manager);

      this.logger.log(`Order ${order.orderNumber} received`, this.ctx);

      return savedOrder;
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // PAYMENT
  // ═══════════════════════════════════════════════════════════════

  /**
   * Record a payment for an order
   */
  async recordPayment(
    storeId: number,
    orderId: number,
    dto: RecordPaymentDto,
  ): Promise<PurchaseOrder> {
    const order = await this.getOrderById(storeId, orderId);

    order.amountPaid = Number(order.amountPaid || 0) + dto.amount;
    order.lastPaymentDate = new Date();

    if (dto.paymentMethod) {
      order.paymentMethod = dto.paymentMethod;
    }
    if (dto.paymentReference) {
      order.paymentReference = dto.paymentReference;
    }

    // Update payment status
    if (order.amountPaid >= order.totalAmount) {
      order.paymentStatus = PaymentStatus.PAID;
    } else if (order.amountPaid > 0) {
      order.paymentStatus = PaymentStatus.PARTIAL;
    }

    return this.orderRepo.save(order);
  }

  // ═══════════════════════════════════════════════════════════════
  // PRIVATE METHODS
  // ═══════════════════════════════════════════════════════════════

  private async generateOrderNumber(storeId: number, manager: any): Promise<string> {
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');

    const lastOrder = await manager.findOne(PurchaseOrder, {
      where: {
        storeId,
        createdAt: Between(
          new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0),
          new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59),
        ),
      },
      order: { id: 'DESC' },
    });

    let sequence = 1;
    if (lastOrder?.orderNumber) {
      const parts = lastOrder.orderNumber.split('-');
      if (parts.length === 3 && parts[1] === dateStr) {
        sequence = parseInt(parts[2], 10) + 1;
      }
    }

    return `PO-${dateStr}-${sequence.toString().padStart(4, '0')}`;
  }

  private async updateSupplierStats(
    storeId: number,
    supplierId: number,
    order: PurchaseOrder,
    manager: any,
  ): Promise<void> {
    // Update StoreSupplierLink stats
    await manager.increment(StoreSupplierLink, { storeId, supplierId }, 'totalOrders', 1);

    await manager
      .createQueryBuilder()
      .update(StoreSupplierLink)
      .set({
        totalSpent: () => `"totalSpent" + ${order.totalAmount}`,
        lastOrderDate: new Date(),
      })
      .where('storeId = :storeId AND supplierId = :supplierId', { storeId, supplierId })
      .execute();

    // Update Supplier stats
    await manager.increment(Supplier, { id: supplierId }, 'totalOrders', 1);
    await manager
      .createQueryBuilder()
      .update(Supplier)
      .set({
        totalRevenue: () => `"totalRevenue" + ${order.totalAmount}`,
      })
      .where('id = :id', { id: supplierId })
      .execute();
  }

  private async notifySupplierNewOrder(order: PurchaseOrder, supplier: Supplier): Promise<void> {
    // TODO: Implement email/SMS notification
    this.logger.log(
      `Notification sent to supplier ${supplier.id} for new order ${order.orderNumber}`,
      this.ctx,
    );
  }

  private async notifySupplierOrderCancelled(order: PurchaseOrder): Promise<void> {
    this.logger.log(
      `Notification sent to supplier for cancelled order ${order.orderNumber}`,
      this.ctx,
    );
  }

  private async notifyStoreOrderConfirmed(order: PurchaseOrder): Promise<void> {
    this.logger.log(
      `Notification sent to store for confirmed order ${order.orderNumber}`,
      this.ctx,
    );
  }

  private async notifyStoreOrderInTransit(order: PurchaseOrder): Promise<void> {
    this.logger.log(
      `Notification sent to store for order ${order.orderNumber} in transit`,
      this.ctx,
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // ADDITIONAL SUPPLIER ACTIONS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Supplier marks order as preparing
   */
  async markPreparing(orderId: number): Promise<PurchaseOrder> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Commande introuvable',
      });
    }

    if (order.status !== PurchaseOrderStatus.CONFIRMED) {
      throw new BadRequestException({
        code: 'INVALID_ORDER_STATUS',
        message: 'Cette commande ne peut pas être marquée en préparation',
      });
    }

    order.status = PurchaseOrderStatus.PREPARING;
    order.statusUpdatedAt = new Date();

    this.logger.log(`Order ${order.orderNumber} marked as preparing`, this.ctx);

    return this.orderRepo.save(order);
  }

  // ═══════════════════════════════════════════════════════════════
  // STATISTICS & ANALYTICS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Get order statistics for dashboard
   */
  async getOrderStats(storeId: number, dateFrom?: string, dateTo?: string) {
    const startDate = dateFrom
      ? new Date(dateFrom)
      : new Date(new Date().setDate(new Date().getDate() - 30));
    const endDate = dateTo ? new Date(dateTo) : new Date();

    // Total orders by status
    const statusCounts = await this.orderRepo
      .createQueryBuilder('order')
      .select('order.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .addSelect('SUM(order.totalAmount)', 'totalAmount')
      .where('order.storeId = :storeId', { storeId })
      .andWhere('order.createdAt BETWEEN :startDate AND :endDate', { startDate, endDate })
      .groupBy('order.status')
      .getRawMany();

    // Total spending by supplier
    const supplierSpending = await this.orderRepo
      .createQueryBuilder('order')
      .select('order.supplierId', 'supplierId')
      .addSelect('order.supplierName', 'supplierName')
      .addSelect('COUNT(*)', 'orderCount')
      .addSelect('SUM(order.totalAmount)', 'totalSpent')
      .where('order.storeId = :storeId', { storeId })
      .andWhere('order.createdAt BETWEEN :startDate AND :endDate', { startDate, endDate })
      .andWhere('order.status NOT IN (:...excludedStatuses)', {
        excludedStatuses: [PurchaseOrderStatus.CANCELLED, PurchaseOrderStatus.DRAFT],
      })
      .groupBy('order.supplierId')
      .addGroupBy('order.supplierName')
      .orderBy('SUM(order.totalAmount)', 'DESC')
      .limit(10)
      .getRawMany();

    // Pending orders summary
    const pendingOrders = await this.orderRepo.count({
      where: {
        storeId,
        status: In([
          PurchaseOrderStatus.PENDING,
          PurchaseOrderStatus.CONFIRMED,
          PurchaseOrderStatus.PREPARING,
          PurchaseOrderStatus.IN_TRANSIT,
        ]),
      },
    });

    // Overdue payments
    const overduePayments = await this.orderRepo
      .createQueryBuilder('order')
      .select('COUNT(*)', 'count')
      .addSelect('SUM(order.totalAmount - COALESCE(order.amountPaid, 0))', 'totalOverdue')
      .where('order.storeId = :storeId', { storeId })
      .andWhere('order.paymentStatus != :paidStatus', { paidStatus: PaymentStatus.PAID })
      .andWhere('order.paymentDueDate < :now', { now: new Date() })
      .getRawOne();

    // Monthly trend
    const monthlyTrend = await this.orderRepo
      .createQueryBuilder('order')
      .select("TO_CHAR(order.createdAt, 'YYYY-MM')", 'month')
      .addSelect('COUNT(*)', 'orderCount')
      .addSelect('SUM(order.totalAmount)', 'totalAmount')
      .where('order.storeId = :storeId', { storeId })
      .andWhere('order.createdAt >= :sixMonthsAgo', {
        sixMonthsAgo: new Date(new Date().setMonth(new Date().getMonth() - 6)),
      })
      .groupBy("TO_CHAR(order.createdAt, 'YYYY-MM')")
      .orderBy("TO_CHAR(order.createdAt, 'YYYY-MM')", 'ASC')
      .getRawMany();

    return {
      statusCounts,
      supplierSpending,
      pendingOrders,
      overduePayments: {
        count: parseInt(overduePayments?.count || '0'),
        totalAmount: parseFloat(overduePayments?.totalOverdue || '0'),
      },
      monthlyTrend,
      period: { startDate, endDate },
    };
  }
}
