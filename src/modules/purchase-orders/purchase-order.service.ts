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
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';
import {
  InventoryMovement,
  InventoryMovementType,
  InventorySourceType,
} from '../../entities/inventory-movement.entity';

import { RequestContextService } from '../../common/context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';
import { AuditLogService, AuditAction, AuditSeverity } from '../../common/audit/audit-log.service';

import {
  CreatePurchaseOrderDto,
  UpdatePurchaseOrderDto,
  AddOrderItemsDto,
  ReceiveOrderDto,
  RecordPaymentDto,
  CancelOrderDto,
  ListPurchaseOrdersQueryDto,
  RecordSupplierResponseDto,
} from './dto/purchase-order.dto';
import { WhatsAppService } from 'src/common/WHATSAPP/whatsapp.service';

@Injectable()
export class PurchaseOrderService {
  private readonly ctx = PurchaseOrderService.name;
  private readonly auditLog: AuditLogService;

  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orderRepo: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderItem)
    private readonly itemRepo: Repository<PurchaseOrderItem>,
    @InjectRepository(Supplier)
    private readonly supplierRepo: Repository<Supplier>,
    @InjectRepository(ProductSupplier)
    private readonly productSupplierRepo: Repository<ProductSupplier>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(InventoryMovement)
    private readonly inventoryMovementRepo: Repository<InventoryMovement>,
    private readonly dataSource: DataSource,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
    private readonly whatsappService: WhatsAppService,
  ) {}

  // ═══════════════════════════════════════════════════════════════
  // ORDER CREATION
  // ═══════════════════════════════════════════════════════════════

  /**
   * Créer un nouveau bon de commande
   */
  async createOrder(storeId: number, dto: CreatePurchaseOrderDto): Promise<PurchaseOrder> {
    const { storeUserId } = this.requestContext.getContext();

    this.logger.log(
      `Creating purchase order for store ${storeId} to supplier ${dto.supplierId}`,
      this.ctx,
    );

    // Vérifier que le fournisseur existe et appartient à ce store
    const supplier = await this.supplierRepo.findOne({
      where: { id: dto.supplierId, storeId, isActive: true },
    });

    if (!supplier) {
      throw new BadRequestException({
        code: 'SUPPLIER_NOT_FOUND',
        message: "Ce fournisseur n'existe pas dans votre boutique",
      });
    }

    return this.dataSource.transaction(async (manager) => {
      // Générer numéro de commande
      const orderNumber = await this.generateOrderNumber(storeId, manager);

      // Créer la commande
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
        paymentTerms: dto.paymentTerms || supplier.defaultPaymentTerms,
        storeNotes: dto.storeNotes,
        urgencyLevel: dto.urgencyLevel || 'normal',
        createdById: storeUserId ?? null,
        currency: 'XAF',
      } as any);

      // Traiter les articles
      let subtotal = 0;
      const orderItems: PurchaseOrderItem[] = [];

      for (const itemDto of dto.items) {
        // Récupérer le produit
        const product = await manager.findOne(Product, {
          where: { id: itemDto.productId, storeId },
        });

        if (!product) {
          throw new NotFoundException({
            code: 'PRODUCT_NOT_FOUND',
            message: `Produit avec ID ${itemDto.productId} introuvable`,
          });
        }

        // Obtenir le prix depuis ProductSupplier ou utiliser celui fourni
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

      // Calculer les totaux
      order.subtotal = subtotal;
      order.deliveryCost = supplier.defaultDeliveryCost ?? 0;

      // Vérifier seuil de livraison gratuite
      const freeDeliveryThreshold = supplier.freeDeliveryThreshold;
      if (freeDeliveryThreshold && subtotal >= freeDeliveryThreshold) {
        order.deliveryCost = 0;
      }

      // Appliquer remise (si défini au niveau supplier)
      if (supplier.defaultDiscountPercent) {
        order.discountPercent = Number(supplier.defaultDiscountPercent);
        order.discountAmount = subtotal * (order.discountPercent / 100);
      }

      order.totalAmount = subtotal + Number(order.deliveryCost) - Number(order.discountAmount || 0);

      // Sauvegarder la commande
      const savedOrder = await manager.save(PurchaseOrder, order);

      // Sauvegarder les articles
      for (const item of orderItems) {
        item.purchaseOrderId = savedOrder.id;
      }
      await manager.save(PurchaseOrderItem, orderItems);

      // Si envoi immédiat, marquer comme envoyée
      if (dto.sendImmediately && storeUserId) {
        savedOrder.sentAt = new Date();
        savedOrder.sentById = storeUserId;
        await manager.save(PurchaseOrder, savedOrder);
      }

      this.logger.log(`Purchase order ${orderNumber} created successfully`, this.ctx);

      // Charger les items pour la réponse
      savedOrder.items = orderItems;

      // Audit log
      await this.auditLog.log({
        action: AuditAction.PURCHASE_ORDER_CREATED,
        entityType: 'PurchaseOrder',
        entityId: savedOrder.id,
        description: `Commande ${savedOrder.orderNumber} créée pour ${supplier.businessName}`,
        newValues: {
          orderNumber: savedOrder.orderNumber,
          supplier: supplier.businessName,
          totalAmount: savedOrder.totalAmount,
          currency: savedOrder.currency,
          itemCount: orderItems.length,
          status: savedOrder.status,
        },
        metadata: {
          storeId,
          supplierId: supplier.id,
          orderType: dto.orderType,
          sendImmediately: dto.sendImmediately,
        },
        severity: AuditSeverity.INFO,
      });

      return savedOrder;
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // ORDER RETRIEVAL
  // ═══════════════════════════════════════════════════════════════

  /**
   * Obtenir les commandes d'une boutique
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

    // Tri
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
   * Obtenir une commande par ID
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
   * Mettre à jour une commande (draft ou pending uniquement)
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
   * Envoyer la commande au fournisseur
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

    // Audit log
    await this.auditLog.log({
      action: AuditAction.PURCHASE_ORDER_SENT,
      entityType: 'PurchaseOrder',
      entityId: orderId,
      description: `Commande ${order.orderNumber} envoyée au fournisseur ${order.supplierName}`,
      oldValues: {
        status: PurchaseOrderStatus.DRAFT,
        sentAt: null,
      },
      newValues: {
        status: PurchaseOrderStatus.PENDING,
        sentAt: new Date(),
        sentById: storeUserId,
      },
      metadata: {
        storeId,
        supplierId: order.supplierId,
        orderNumber: order.orderNumber,
      },
      severity: AuditSeverity.INFO,
    });

    this.logger.log(`Order ${order.orderNumber} sent to supplier`, this.ctx);

    return savedOrder;
  }

  /**
   * Annuler une commande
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

    // Audit log
    await this.auditLog.log({
      action: AuditAction.PURCHASE_ORDER_CANCELLED,
      entityType: 'PurchaseOrder',
      entityId: orderId,
      description: `Commande ${order.orderNumber} annulée : ${dto.reason}`,
      oldValues: {
        status: order.status,
        cancelledAt: null,
      },
      newValues: {
        status: PurchaseOrderStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelledById: storeUserId,
        cancellationReason: dto.reason,
      },
      metadata: {
        storeId,
        supplierId: order.supplierId,
        orderNumber: order.orderNumber,
        reason: dto.reason,
      },
      severity: AuditSeverity.WARNING,
    });

    this.logger.log(`Order ${order.orderNumber} cancelled`, this.ctx);

    return savedOrder;
  }

  // ═══════════════════════════════════════════════════════════════
  // ✅ NOUVELLES MÉTHODES - WHATSAPP
  // ═══════════════════════════════════════════════════════════════

  /**
   * Envoyer un bon de commande via WhatsApp
   * 
   * Génère un lien WhatsApp avec le message de commande pré-rempli.
   * Le frontend affiche un bouton "Envoyer via WhatsApp" qui ouvre ce lien.
   */
  async sendPurchaseOrderViaWhatsApp(
    storeId: number,
    purchaseOrderId: number,
  ): Promise<{
    whatsappLink: string;
    mobileLink: string;
    desktopLink: string;
    success: boolean;
  }> {
    this.logger.log(
      `Generating WhatsApp link for PO ${purchaseOrderId}`,
      'PurchaseOrderService',
    );

    // 1. Récupérer la commande avec relations
    const order = await this.orderRepo.findOne({
      where: { id: purchaseOrderId, storeId },
      relations: ['supplier', 'items', 'items.product'],
    });

    if (!order) {
      throw new NotFoundException({
        code: 'PURCHASE_ORDER_NOT_FOUND',
        message: `Bon de commande ${purchaseOrderId} introuvable`,
      });
    }

    const supplier = order.supplier;

    // 2. Vérifier numéro WhatsApp
    const whatsappNumber = supplier.whatsappNumber || supplier.phone;
    
    if (!whatsappNumber) {
      throw new BadRequestException({
        code: 'NO_WHATSAPP_NUMBER',
        message: `Le fournisseur "${supplier.businessName}" n'a pas de numéro WhatsApp configuré`,
        hint: 'Ajoutez un numéro dans les informations du fournisseur',
      });
    }

    // 3. Générer le lien WhatsApp
    const result = this.whatsappService.generatePurchaseOrderLink(
      supplier.businessName,
      whatsappNumber,
      order.orderNumber,
      Number(order.totalAmount),
      order.currency || 'FCFA',
      // pdfUrl: undefined,  // TODO: Ajouter URL PDF si généré
    );

    if (!result.success) {
      throw new BadRequestException({
        code: 'WHATSAPP_LINK_GENERATION_FAILED',
        message: 'Impossible de générer le lien WhatsApp',
        details: {
          phone: whatsappNumber,
          cleanedPhone: result.cleanPhoneNumber,
        },
      });
    }

    // 4. Mettre à jour la commande
    await this.orderRepo.update(purchaseOrderId, {
      whatsappLink: result.whatsappLink,
      sentViaWhatsappAt: new Date(),
    });

    // 5. Marquer fournisseur comme WhatsApp vérifié
    if (!supplier.whatsappVerified) {
      await this.supplierRepo.update(supplier.id, {
        whatsappVerified: true,
      });
      this.logger.log(
        `Supplier ${supplier.id} marked as WhatsApp verified`,
        'PurchaseOrderService',
      );
    }

    // 6. Obtenir les liens mobile et desktop
    const bothLinks = this.whatsappService.getBothLinks({
      phoneNumber: whatsappNumber,
      message: `Bon de commande ${order.orderNumber}`,
    });

    this.logger.log(
      `WhatsApp link generated for PO ${order.orderNumber}`,
      'PurchaseOrderService',
    );

    return {
      whatsappLink: result.whatsappLink,
      mobileLink: bothLinks.mobile,
      desktopLink: bothLinks.desktop,
      success: true,
    };
  }

  /**
   * Enregistrer la réponse du fournisseur
   * 
   * Après avoir reçu une réponse du fournisseur (par WhatsApp, Email, Phone),
   * le gérant enregistre la réponse dans l'application.
   */
  async recordSupplierResponse(
    storeId: number,
    purchaseOrderId: number,
    dto: RecordSupplierResponseDto,
  ): Promise<PurchaseOrder> {
    this.logger.log(
      `Recording supplier response for PO ${purchaseOrderId}`,
      'PurchaseOrderService',
    );

    const order = await this.orderRepo.findOne({
      where: { id: purchaseOrderId, storeId },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'PURCHASE_ORDER_NOT_FOUND',
        message: `Bon de commande ${purchaseOrderId} introuvable`,
      });
    }

    // Mettre à jour les informations de réponse
    order.supplierResponseMethod = dto.responseMethod;
    order.supplierRespondedAt = new Date();
    order.supplierResponseNotes = dto.notes;

    // Changer le statut si fourni
    if (dto.newStatus) {
      order.status = dto.newStatus as any;
      order.statusUpdatedAt = new Date();
    }

    await this.orderRepo.save(order);

    this.logger.log(
      `Supplier response recorded: ${dto.responseMethod} - ${order.orderNumber}`,
      'PurchaseOrderService',
    );

    return order;
  }

  /**
   * Envoyer un rappel au fournisseur (si commande en retard)
   */
  async sendReminder(
    storeId: number,
    purchaseOrderId: number,
  ): Promise<{
    whatsappLink: string;
    success: boolean;
  }> {
    const order = await this.orderRepo.findOne({
      where: { id: purchaseOrderId, storeId },
      relations: ['supplier'],
    });

    if (!order) {
      throw new NotFoundException('Bon de commande introuvable');
    }

    const supplier = order.supplier;
    const whatsappNumber = supplier.whatsappNumber || supplier.phone;

    if (!whatsappNumber) {
      throw new BadRequestException('Pas de numéro WhatsApp configuré');
    }

    // Calculer jours de retard
    const expectedDate = order.expectedDeliveryDate;
    const today = new Date();
    const daysOverdue = Math.floor(
      (today.getTime() - expectedDate.getTime()) / (1000 * 60 * 60 * 24),
    );

    const result = this.whatsappService.generateOrderReminderLink(
      whatsappNumber,
      supplier.businessName,
      order.orderNumber,
      daysOverdue > 0 ? daysOverdue : 0,
    );

    this.logger.log(
      `Reminder link generated for PO ${order.orderNumber}`,
      'PurchaseOrderService',
    );

    return {
      whatsappLink: result.whatsappLink,
      success: result.success,
    };
  }

  /**
   * Confirmer la réception et envoyer message au fournisseur
   */
  async sendDeliveryConfirmation(
    storeId: number,
    purchaseOrderId: number,
  ): Promise<{
    whatsappLink: string;
    success: boolean;
  }> {
    const order = await this.orderRepo.findOne({
      where: { id: purchaseOrderId, storeId },
      relations: ['supplier'],
    });

    if (!order) {
      throw new NotFoundException('Bon de commande introuvable');
    }

    const supplier = order.supplier;
    const whatsappNumber = supplier.whatsappNumber || supplier.phone;

    if (!whatsappNumber) {
      throw new BadRequestException('Pas de numéro WhatsApp configuré');
    }

    const result = this.whatsappService.generateDeliveryConfirmationLink(
      whatsappNumber,
      supplier.businessName,
      order.orderNumber,
    );

    // Mettre à jour le statut
    await this.orderRepo.update(purchaseOrderId, {
      status: PurchaseOrderStatus.COMPLETED as any,
    });

    this.logger.log(
      `Delivery confirmation sent for PO ${order.orderNumber}`,
      'PurchaseOrderService',
    );

    return {
      whatsappLink: result.whatsappLink,
      success: result.success,
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // RECEPTION
  // ═══════════════════════════════════════════════════════════════

  /**
   * Réceptionner et vérifier les articles d'une commande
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

      // Traiter chaque article
      for (const itemDto of dto.items) {
        const item = order.items.find((i) => i.id === itemDto.itemId);
        if (!item) continue;

        // Mettre à jour réception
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

        // Déterminer statut de réception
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

        // Mettre à jour le stock si articles acceptés
        if (item.quantityAccepted > 0 && item.productId) {
          const product = await manager.findOne(Product, {
            where: { id: item.productId },
          });

          if (product) {
            const previousStock = product.quantityInStock;
            const newStock = previousStock + item.quantityAccepted;

            await manager.update(Product, { id: item.productId }, { quantityInStock: newStock });

            // Créer mouvement inventaire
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

      // Mettre à jour statut commande
      order.status = allReceived ? PurchaseOrderStatus.COMPLETED : PurchaseOrderStatus.PARTIAL;
      order.receivedAt = new Date();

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

      // Mettre à jour stats fournisseur
      await this.updateSupplierStats(order.storeId, order.supplierId, order, manager);

      this.logger.log(`Order ${order.orderNumber} received`, this.ctx);

      // Audit log
      const totalReceived = dto.items.reduce((sum, i) => sum + i.quantityReceived, 0);
      const totalOrdered = order.items.reduce((sum, i) => sum + i.quantityOrdered, 0);

      await this.auditLog.log({
        action: AuditAction.PURCHASE_ORDER_RECEIVED,
        entityType: 'PurchaseOrder',
        entityId: orderId,
        description: `Commande ${order.orderNumber} réceptionnée (${totalReceived}/${totalOrdered} articles)`,
        oldValues: {
          status: order.status,
          receivedAt: null,
        },
        newValues: {
          status: allReceived ? PurchaseOrderStatus.COMPLETED : PurchaseOrderStatus.PARTIAL,
          receivedAt: new Date(),
          receivedById: storeUserId,
          receivedByName: dto.receivedByName,
          hasDiscrepancies,
        },
        metadata: {
          storeId,
          supplierId: order.supplierId,
          orderNumber: order.orderNumber,
          totalReceived,
          totalOrdered,
          completionRate: ((totalReceived / totalOrdered) * 100).toFixed(1) + '%',
          hasDiscrepancies,
          receptionCondition: dto.receptionCondition,
        },
        severity: hasDiscrepancies ? AuditSeverity.WARNING : AuditSeverity.INFO,
      });

      return savedOrder;
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // PAYMENT
  // ═══════════════════════════════════════════════════════════════

  /**
   * Enregistrer un paiement pour une commande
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

    // Mettre à jour statut paiement
    if (order.amountPaid >= order.totalAmount) {
      order.paymentStatus = PaymentStatus.PAID;
    } else if (order.amountPaid > 0) {
      order.paymentStatus = PaymentStatus.PARTIAL;
    }

    const updatedOrder = await this.orderRepo.save(order);

    // Audit log
    await this.auditLog.log({
      action: AuditAction.PURCHASE_ORDER_PAYMENT,
      entityType: 'PurchaseOrder',
      entityId: orderId,
      description: `Paiement enregistré pour commande ${order.orderNumber} : ${dto.amount} ${order.currency}`,
      oldValues: {
        amountPaid: Number(order.amountPaid || 0),
        paymentStatus: order.paymentStatus,
      },
      newValues: {
        amountPaid: Number(order.amountPaid || 0) + dto.amount,
        paymentStatus: updatedOrder.paymentStatus,
        lastPaymentDate: new Date(),
      },
      metadata: {
        storeId,
        supplierId: order.supplierId,
        orderNumber: order.orderNumber,
        paymentAmount: dto.amount,
        paymentMethod: dto.paymentMethod,
        paymentReference: dto.paymentReference,
        totalAmount: order.totalAmount,
        remainingBalance: updatedOrder.remainingBalance,
      },
      severity: AuditSeverity.INFO,
    });

    return updatedOrder;
  }

  // ═══════════════════════════════════════════════════════════════
  // STATISTICS & ANALYTICS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Obtenir les statistiques de commandes
   */
  async getOrderStats(storeId: number, dateFrom?: string, dateTo?: string) {
    const startDate = dateFrom
      ? new Date(dateFrom)
      : new Date(new Date().setDate(new Date().getDate() - 30));
    const endDate = dateTo ? new Date(dateTo) : new Date();

    // Total par statut
    const statusCounts = await this.orderRepo
      .createQueryBuilder('order')
      .select('order.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .addSelect('SUM(order.totalAmount)', 'totalAmount')
      .where('order.storeId = :storeId', { storeId })
      .andWhere('order.createdAt BETWEEN :startDate AND :endDate', { startDate, endDate })
      .groupBy('order.status')
      .getRawMany();

    // Dépenses par fournisseur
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

    // Commandes en attente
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

    // Paiements en retard
    const overduePayments = await this.orderRepo
      .createQueryBuilder('order')
      .select('COUNT(*)', 'count')
      .addSelect('SUM(order.totalAmount - COALESCE(order.amountPaid, 0))', 'totalOverdue')
      .where('order.storeId = :storeId', { storeId })
      .andWhere('order.paymentStatus != :paidStatus', { paidStatus: PaymentStatus.PAID })
      .andWhere('order.paymentDueDate < :now', { now: new Date() })
      .getRawOne();

    // Tendance mensuelle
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
    // Mettre à jour les stats du fournisseur
    await manager.increment(Supplier, { id: supplierId }, 'totalOrders', 1);
    
    await manager
      .createQueryBuilder()
      .update(Supplier)
      .set({
        totalRevenue: () => `"totalRevenue" + ${order.totalAmount}`,
        lastOrderDate: new Date(),
      })
      .where('id = :id', { id: supplierId })
      .execute();
  }
}