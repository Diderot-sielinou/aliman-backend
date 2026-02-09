import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, ILike, In } from 'typeorm';

import { Supplier, PreferredContactMethod, PaymentTerms } from '../../entities/supplier.entity';
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';

import { RequestContextService } from '../../common/context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';

import {
  CreateSupplierDto,
  UpdateSupplierDto,
  LinkProductToSupplierDto,
  UpdateProductSupplierLinkDto,
  ListSuppliersQueryDto,
  SearchSuppliersDto,
} from './dto/supplier.dto';
import { WhatsAppService } from 'src/common/WHATSAPP/whatsapp.service';

@Injectable()
export class SupplierService {
  private readonly ctx = SupplierService.name;

  constructor(
    @InjectRepository(Supplier)
    private readonly supplierRepo: Repository<Supplier>,
    @InjectRepository(ProductSupplier)
    private readonly productSupplierRepo: Repository<ProductSupplier>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    private readonly dataSource: DataSource,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
    private readonly whatsappService: WhatsAppService,
  ) {}

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER CREATION (Modèle Carnet d'adresses)
  // ═══════════════════════════════════════════════════════════════

  /**
   * Créer un nouveau fournisseur (simple contact)
   */
  async createSupplier(storeId: number, dto: CreateSupplierDto): Promise<Supplier> {
    this.logger.log(`Creating supplier for store ${storeId}`, this.ctx);

    // 1. Vérifier doublon par nom dans CE store
    const existing = await this.supplierRepo.findOne({
      where: {
        storeId,
        businessName: ILike(dto.businessName.trim()),
      },
    });

    if (existing) {
      throw new ConflictException({
        code: 'SUPPLIER_ALREADY_EXISTS',
        message: 'Un fournisseur avec ce nom existe déjà dans votre boutique',
      });
    }

    // 2. Créer le fournisseur (simple !)
    const supplier = this.supplierRepo.create({
      storeId, // ✅ Chaque fournisseur appartient à 1 boutique
      businessName: dto.businessName.trim(),
      tradingName: dto.tradingName?.trim(),
      contactPerson: dto.contactPerson,
      phone: dto.phone,
      alternatePhone: dto.alternatePhone,
      whatsappNumber: dto.whatsappNumber || dto.phone, // Par défaut = phone
      email: dto.email,
      preferredContactMethod: dto.preferredContactMethod || PreferredContactMethod.WHATSAPP,
      city: dto.city,
      neighborhood: dto.neighborhood,
      detailedAddress: dto.detailedAddress,
      categories: dto.categories,
      deliveryZones: dto.deliveryZones,
      minimumOrderAmount: dto.minimumOrderAmount,
      defaultPaymentTerms: dto.defaultPaymentTerms || PaymentTerms.CASH_ON_DELIVERY, // ✅ Enum
      customPaymentDays: dto.customPaymentDays,
      defaultDeliveryCost: dto.defaultDeliveryCost || 0,
      defaultLeadTimeDays: dto.defaultLeadTimeDays || 3,
      freeDeliveryThreshold: dto.freeDeliveryThreshold,
      notes: dto.notes,
      tags: dto.tags,
      isFavorite: dto.isFavorite || false,
      isActive: true,
    });

    const savedSupplier = await this.supplierRepo.save(supplier);
    this.logger.log(`Supplier created: ID ${savedSupplier.id}`, this.ctx);
    return savedSupplier;
  }

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER RETRIEVAL
  // ═══════════════════════════════════════════════════════════════

  /**
   * Obtenir tous les fournisseurs d'une boutique
   */
  async getStoreSuppliers(storeId: number, query: ListSuppliersQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    // ✅ Requête directe sur Supplier (plus de join complexe)
    const qb = this.supplierRepo
      .createQueryBuilder('supplier')
      .where('supplier.storeId = :storeId', { storeId });

    // Recherche
    if (query.search) {
      qb.andWhere(
        '(supplier.businessName ILIKE :search OR supplier.tradingName ILIKE :search OR supplier.phone ILIKE :search OR supplier.whatsappNumber ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    // Filtres
    if (query.category) {
      qb.andWhere(':category = ANY(supplier.categories)', { category: query.category });
    }

    if (query.city) {
      qb.andWhere('supplier.city ILIKE :city', { city: `%${query.city}%` });
    }

    if (query.isActive !== undefined) {
      qb.andWhere('supplier.isActive = :isActive', { isActive: query.isActive });
    }

    if (query.isFavorite) {
      qb.andWhere('supplier.isFavorite = true');
    }

    if (query.preferredContactMethod) {
      qb.andWhere('supplier.preferredContactMethod = :method', {
        method: query.preferredContactMethod,
      });
    }

    // Tri
    const sortField = query.sortBy || 'supplier.businessName';
    const sortOrder = query.sortOrder || 'ASC';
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
   * Rechercher des fournisseurs
   */
  async searchSuppliers(storeId: number, dto: SearchSuppliersDto): Promise<Supplier[]> {
    const qb = this.supplierRepo
      .createQueryBuilder('supplier')
      .where('supplier.storeId = :storeId', { storeId })
      .andWhere('supplier.isActive = true')
      .andWhere('(supplier.businessName ILIKE :query OR supplier.tradingName ILIKE :query)', {
        query: `%${dto.query}%`,
      });

    if (dto.city) {
      qb.andWhere('supplier.city ILIKE :city', { city: `%${dto.city}%` });
    }

    if (dto.categories && dto.categories.length > 0) {
      qb.andWhere('supplier.categories && :categories', { categories: dto.categories });
    }

    const limit = dto.limit || 10;
    qb.take(limit);

    return qb.getMany();
  }

  /**
   * Obtenir un fournisseur par ID
   */
  async getSupplierById(storeId: number, supplierId: number): Promise<Supplier> {
    const supplier = await this.supplierRepo.findOne({
      where: { id: supplierId, storeId },
    });

    if (!supplier) {
      throw new NotFoundException({
        code: 'SUPPLIER_NOT_FOUND',
        message: `Fournisseur avec ID ${supplierId} introuvable`,
      });
    }

    return supplier;
  }

  /**
   * Obtenir les détails complets d'un fournisseur
   */
  async getStoreSupplierDetail(storeId: number, supplierId: number) {
    const supplier = await this.getSupplierById(storeId, supplierId);

    // Obtenir les produits liés
    const productLinks = await this.productSupplierRepo.find({
      where: { storeId, supplierId },
      relations: ['product'],
    });

    // Obtenir les statistiques depuis PurchaseOrder
    const ordersStats = await this.dataSource
      .getRepository('PurchaseOrder')
      .createQueryBuilder('order')
      .select('COUNT(*)', 'totalOrders')
      .addSelect('SUM(order.totalAmount)', 'totalSpent')
      .addSelect('AVG(order.totalAmount)', 'averageOrderValue')
      .addSelect('MAX(order.createdAt)', 'lastOrderDate')
      .where('order.storeId = :storeId', { storeId })
      .andWhere('order.supplierId = :supplierId', { supplierId })
      .andWhere('order.status NOT IN (:...excludedStatuses)', {
        excludedStatuses: ['CANCELLED', 'DRAFT'],
      })
      .getRawOne();

    return {
      supplier,
      products: productLinks,
      stats: {
        totalOrders: parseInt(ordersStats?.totalOrders || '0'),
        totalSpent: parseFloat(ordersStats?.totalSpent || '0'),
        averageOrderValue: parseFloat(ordersStats?.averageOrderValue || '0'),
        lastOrderDate: ordersStats?.lastOrderDate || null,
      },
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER UPDATE
  // ═══════════════════════════════════════════════════════════════

  /**
   * Mettre à jour un fournisseur
   */
  async updateSupplier(
    storeId: number,
    supplierId: number,
    dto: UpdateSupplierDto,
  ): Promise<Supplier> {
    const supplier = await this.getSupplierById(storeId, supplierId);

    this.logger.log(`Updating supplier ${supplierId}`, this.ctx);

    Object.assign(supplier, dto);
    return this.supplierRepo.save(supplier);
  }

  /**
   * Noter un fournisseur
   */
  async rateSupplier(
    storeId: number,
    supplierId: number,
    rating: number,
    review?: string,
  ): Promise<Supplier> {
    if (rating < 1 || rating > 5) {
      throw new BadRequestException({
        code: 'INVALID_RATING',
        message: 'La note doit être entre 1 et 5',
      });
    }

    const supplier = await this.getSupplierById(storeId, supplierId);

    // Calculer nouvelle moyenne
    const totalRatings = supplier.totalRatings || 0;
    const currentAvg = supplier.averageRating || 0;
    const newAvg = (currentAvg * totalRatings + rating) / (totalRatings + 1);

    supplier.averageRating = newAvg;
    supplier.totalRatings = totalRatings + 1;

    // Stocker le review dans les notes
    if (review) {
      const timestamp = new Date().toISOString();
      const reviewNote = `[${timestamp}] Note: ${rating}/5 - ${review}`;
      supplier.notes = (supplier.notes || '') + '\n' + reviewNote;
    }

    await this.supplierRepo.save(supplier);

    this.logger.log(`Supplier ${supplierId} rated: ${rating}/5`, this.ctx);

    return supplier;
  }

  /**
   * Archiver/Supprimer un fournisseur
   */
  async deleteSupplier(storeId: number, supplierId: number): Promise<void> {
    const supplier = await this.getSupplierById(storeId, supplierId);

    // Soft delete (archiver)
    supplier.isActive = false;
    await this.supplierRepo.save(supplier);

    this.logger.log(`Supplier ${supplierId} archived from store ${storeId}`, this.ctx);
  }

  // ═══════════════════════════════════════════════════════════════
  // PRODUCT-SUPPLIER LINKING
  // ═══════════════════════════════════════════════════════════════

  /**
   * Lier un produit à un fournisseur
   */
  async linkProductToSupplier(
    storeId: number,
    dto: LinkProductToSupplierDto,
  ): Promise<ProductSupplier> {
    const { storeUserId } = this.requestContext.getContext();

    this.logger.log(
      `Linking product ${dto.productId} to supplier ${dto.supplierId} for store ${storeId}`,
      this.ctx,
    );

    // Vérifier que le produit appartient au store
    const product = await this.productRepo.findOne({
      where: { id: dto.productId, storeId },
    });
    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: `Produit avec ID ${dto.productId} introuvable dans cette boutique`,
      });
    }

    // Vérifier que le fournisseur appartient au store
    const supplier = await this.supplierRepo.findOne({
      where: { id: dto.supplierId, storeId, isActive: true },
    });
    if (!supplier) {
      throw new BadRequestException({
        code: 'SUPPLIER_NOT_FOUND',
        message: "Ce fournisseur n'existe pas dans votre boutique",
      });
    }

    // Vérifier si le lien existe déjà
    const existingLink = await this.productSupplierRepo.findOne({
      where: { productId: dto.productId, supplierId: dto.supplierId },
    });
    if (existingLink) {
      throw new ConflictException({
        code: 'LINK_ALREADY_EXISTS',
        message: 'Ce produit est déjà lié à ce fournisseur',
      });
    }

    return this.dataSource.transaction(async (manager) => {
      // Si primary, retirer les autres primaries
      if (dto.isPrimary) {
        await manager.update(
          ProductSupplier,
          { productId: dto.productId, isPrimary: true },
          { isPrimary: false },
        );
      }

      const link = manager.create(ProductSupplier, {
        productId: dto.productId,
        supplierId: dto.supplierId,
        storeId,
        purchasePrice: dto.purchasePrice,
        minimumOrderQuantity: dto.minimumOrderQuantity || 1,
        leadTimeDays: dto.leadTimeDays || 3,
        isPrimary: dto.isPrimary ?? false,
        priority: dto.priority || 1,
        supplierSku: dto.supplierSku,
        supplierProductName: dto.supplierProductName,
        bulkDiscountPercent: dto.bulkDiscountPercent,
        bulkDiscountThreshold: dto.bulkDiscountThreshold,
        notes: dto.notes,
        createdById: storeUserId ?? null,
        isActive: true,
        isAvailable: true,
        priceLastUpdated: new Date(),
      } as any);

      return manager.save(ProductSupplier, link);
    });
  }

  /**
   * Mettre à jour un lien produit-fournisseur
   */
  async updateProductSupplierLink(
    storeId: number,
    linkId: number,
    dto: UpdateProductSupplierLinkDto,
  ): Promise<ProductSupplier> {
    const { storeUserId } = this.requestContext.getContext();

    const link = await this.productSupplierRepo.findOne({
      where: { id: linkId, storeId },
    });

    if (!link) {
      throw new NotFoundException({
        code: 'LINK_NOT_FOUND',
        message: 'Lien produit-fournisseur introuvable',
      });
    }

    return this.dataSource.transaction(async (manager) => {
      // Si primary, retirer les autres primaries
      if (dto.isPrimary && !link.isPrimary) {
        await manager.update(
          ProductSupplier,
          { productId: link.productId, isPrimary: true },
          { isPrimary: false },
        );
      }

      // Tracking du prix
      if (dto.purchasePrice && dto.purchasePrice !== Number(link.purchasePrice)) {
        if (!link.lowestPrice || dto.purchasePrice < Number(link.lowestPrice)) {
          link.lowestPrice = dto.purchasePrice;
          link.lowestPriceDate = new Date();
        }
        if (!link.highestPrice || dto.purchasePrice > Number(link.highestPrice)) {
          link.highestPrice = dto.purchasePrice;
          link.highestPriceDate = new Date();
        }
        link.priceLastUpdated = new Date();
      }

      Object.assign(link, dto);
      link.updatedById = storeUserId as number;
      return manager.save(ProductSupplier, link);
    });
  }

  /**
   * Obtenir les fournisseurs d'un produit
   */
  async getProductSuppliers(storeId: number, productId: number): Promise<ProductSupplier[]> {
    return this.productSupplierRepo.find({
      where: { storeId, productId, isActive: true },
      relations: ['supplier'],
      order: { isPrimary: 'DESC', priority: 'ASC' },
    });
  }

  /**
   * Supprimer un lien produit-fournisseur
   */
  async removeProductSupplierLink(storeId: number, linkId: number): Promise<void> {
    const link = await this.productSupplierRepo.findOne({
      where: { id: linkId, storeId },
    });

    if (!link) {
      throw new NotFoundException({
        code: 'LINK_NOT_FOUND',
        message: 'Lien produit-fournisseur introuvable',
      });
    }

    await this.productSupplierRepo.remove(link);
    this.logger.log(`Removed product-supplier link ${linkId}`, this.ctx);
  }
}
