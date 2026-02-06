import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, ILike, In } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { Supplier, SupplierType, SupplierVerificationStatus } from '../../entities/supplier.entity';
import { StoreSupplierLink, LinkType, LinkStatus } from '../../entities/store-supplier-link.entity';
import { ProductSupplier } from '../../entities/product-supplier.entity';
import { Product } from '../../entities/product.entity';
import { Store } from '../../entities/store.entity';

import { RequestContextService } from '../../common/context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';
import { EmailService } from '../../common/email/email.service';

import {
  CreateLinkedSupplierDto,
  RegisterSupplierDto,
  UpdateSupplierDto,
  LinkSupplierToStoreDto,
  UpdateStoreLinkDto,
  LinkProductToSupplierDto,
  UpdateProductSupplierLinkDto,
  ListSuppliersQueryDto,
  SearchSuppliersDto,
} from './dto/supplier.dto';

@Injectable()
export class SupplierService {
  private readonly ctx = SupplierService.name;

  constructor(
    @InjectRepository(Supplier)
    private readonly supplierRepo: Repository<Supplier>,
    @InjectRepository(StoreSupplierLink)
    private readonly storeLinkRepo: Repository<StoreSupplierLink>,
    @InjectRepository(ProductSupplier)
    private readonly productSupplierRepo: Repository<ProductSupplier>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(Store)
    private readonly storeRepo: Repository<Store>,
    private readonly dataSource: DataSource,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
    private readonly emailService: EmailService,
  ) {}

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER CREATION
  // ═══════════════════════════════════════════════════════════════

  /**
   * Create a linked-only supplier (added by store)
   */
  async createLinkedSupplier(
    storeId: number,
    dto: CreateLinkedSupplierDto,
  ): Promise<{ supplier: Supplier; link: StoreSupplierLink }> {
    const { storeUserId } = this.requestContext.getContext();

    this.logger.log(`Creating linked supplier for store ${storeId}`, this.ctx);

    return this.dataSource.transaction(async (manager) => {
      // Check if supplier with same name already exists globally
      const existingByName = await manager.findOne(Supplier, {
        where: { businessName: ILike(dto.businessName.trim()) },
      });

      let supplier: Supplier;

      if (existingByName) {
        // Supplier exists, just link to store
        this.logger.log(`Supplier ${dto.businessName} already exists, linking to store`, this.ctx);
        supplier = existingByName;

        // Check if already linked to this store
        const existingLink = await manager.findOne(StoreSupplierLink, {
          where: { storeId, supplierId: supplier.id },
        });

        if (existingLink) {
          throw new ConflictException({
            code: 'SUPPLIER_ALREADY_LINKED',
            message: `Ce fournisseur est déjà lié à votre boutique`,
            supplierId: supplier.id,
          });
        }
      } else {
        // Create new supplier
        supplier = manager.create(Supplier, {
          type: SupplierType.LINKED_ONLY,
          verificationStatus: SupplierVerificationStatus.PENDING,
          businessName: dto.businessName.trim(),
          tradingName: dto.tradingName?.trim(),
          email: dto.email,
          phone: dto.phone,
          alternatePhone: dto.alternatePhone,
          whatsappNumber: dto.whatsappNumber,
          city: dto.city,
          neighborhood: dto.neighborhood,
          detailedAddress: dto.detailedAddress,
          categories: dto.categories,
          deliveryZones: dto.deliveryZones,
          minimumOrderAmount: dto.minimumOrderAmount,
          defaultPaymentTerms: dto.defaultPaymentTerms,
          defaultDeliveryCost: dto.defaultDeliveryCost,
          defaultLeadTimeDays: dto.defaultLeadTimeDays,
          createdByStoreId: storeId,
          isActive: true,
        });

        supplier = await manager.save(Supplier, supplier);
        this.logger.log(`Created new linked supplier ID ${supplier.id}`, this.ctx);
      }

      // Create store-supplier link
      const link = manager.create(StoreSupplierLink, {
        storeId,
        supplierId: supplier.id,
        linkType: LinkType.STORE_INVITED,
        status: LinkStatus.ACTIVE,
        createdById: storeUserId ?? null!,
        privateNotes: dto.notes,
      } as any);

      const savedLink = await manager.save(StoreSupplierLink, link);

      // Update supplier stats
      await manager.increment(Supplier, { id: supplier.id }, 'totalStoresServed', 1);

      // Send invitation email if requested
      if (dto.sendInvitation && dto.email) {
        await this.sendSupplierInvitation(supplier);
      }

      return { supplier, link: savedLink };
    });
  }

  /**
   * Register a new supplier (self-registration)
   */
  async registerSupplier(dto: RegisterSupplierDto): Promise<Supplier> {
    this.logger.log(`Registering new supplier: ${dto.businessName}`, this.ctx);

    // Check for existing email/username
    const existingEmail = await this.supplierRepo.findOne({
      where: { email: dto.email.toLowerCase() },
    });
    if (existingEmail) {
      throw new ConflictException({
        code: 'EMAIL_ALREADY_USED',
        message: 'Cette adresse email est déjà utilisée',
      });
    }

    const existingUsername = await this.supplierRepo.findOne({
      where: { username: dto.username.toLowerCase() },
    });
    if (existingUsername) {
      throw new ConflictException({
        code: 'USERNAME_ALREADY_USED',
        message: "Ce nom d'utilisateur est déjà pris",
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 12);

    const supplier = this.supplierRepo.create({
      type: SupplierType.REGISTERED,
      verificationStatus: SupplierVerificationStatus.PENDING,
      businessName: dto.businessName.trim(),
      tradingName: dto.tradingName?.trim(),
      email: dto.email.toLowerCase(),
      phone: dto.phone,
      username: dto.username.toLowerCase(),
      passwordHash,
      rccm: dto.rccm,
      nif: dto.nif,
      country: dto.country || 'Cameroun',
      region: dto.region,
      city: dto.city,
      neighborhood: dto.neighborhood,
      detailedAddress: dto.detailedAddress,
      categories: dto.categories,
      deliveryZones: dto.deliveryZones,
      minimumOrderAmount: dto.minimumOrderAmount,
      defaultPaymentTerms: dto.defaultPaymentTerms,
      isActive: true,
    });

    const savedSupplier = await this.supplierRepo.save(supplier);

    // Send welcome email
    await this.sendWelcomeEmail(savedSupplier);

    this.logger.log(`Supplier registered successfully: ID ${savedSupplier.id}`, this.ctx);

    // Remove sensitive data before returning
    savedSupplier.passwordHash = undefined!;
    return savedSupplier;
  }

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER RETRIEVAL
  // ═══════════════════════════════════════════════════════════════

  /**
   * Get suppliers for a store (linked suppliers)
   */
  async getStoreSuppliers(storeId: number, query: ListSuppliersQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const qb = this.storeLinkRepo
      .createQueryBuilder('link')
      .leftJoinAndSelect('link.supplier', 'supplier')
      .where('link.storeId = :storeId', { storeId })
      .andWhere('link.status = :status', { status: LinkStatus.ACTIVE });

    if (query.search) {
      qb.andWhere(
        '(supplier.businessName ILIKE :search OR supplier.tradingName ILIKE :search OR supplier.phone ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    if (query.category) {
      qb.andWhere(':category = ANY(supplier.categories)', { category: query.category });
    }

    if (query.city) {
      qb.andWhere('supplier.city ILIKE :city', { city: `%${query.city}%` });
    }

    if (query.isActive !== undefined) {
      qb.andWhere('supplier.isActive = :isActive', { isActive: query.isActive });
    }

    // Sorting
    const sortField = query.sortBy || 'link.createdAt';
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
   * Search all suppliers (for linking)
   */
  async searchSuppliers(dto: SearchSuppliersDto): Promise<Supplier[]> {
    const qb = this.supplierRepo
      .createQueryBuilder('supplier')
      .where('supplier.isActive = true')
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
   * Get supplier by ID
   */
  async getSupplierById(supplierId: number): Promise<Supplier> {
    const supplier = await this.supplierRepo.findOne({
      where: { id: supplierId },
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
   * Get supplier detail for a store (including link info)
   */
  async getStoreSupplierDetail(storeId: number, supplierId: number) {
    const link = await this.storeLinkRepo.findOne({
      where: { storeId, supplierId },
      relations: ['supplier'],
    });

    if (!link) {
      throw new NotFoundException({
        code: 'SUPPLIER_NOT_LINKED',
        message: "Ce fournisseur n'est pas lié à votre boutique",
      });
    }

    // Get products linked to this supplier for this store
    const productLinks = await this.productSupplierRepo.find({
      where: { storeId, supplierId },
      relations: ['product'],
    });

    return {
      supplier: link.supplier,
      linkInfo: link,
      products: productLinks,
      stats: {
        totalOrders: link.totalOrders,
        totalSpent: link.totalSpent,
        averageOrderValue: link.averageOrderValue,
        lastOrderDate: link.lastOrderDate,
      },
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER UPDATE
  // ═══════════════════════════════════════════════════════════════

  /**
   * Update supplier info
   */
  async updateSupplier(supplierId: number, dto: UpdateSupplierDto): Promise<Supplier> {
    const supplier = await this.getSupplierById(supplierId);

    this.logger.log(`Updating supplier ${supplierId}`, this.ctx);

    Object.assign(supplier, dto);
    return this.supplierRepo.save(supplier);
  }

  /**
   * Update store-supplier link
   */
  async updateStoreLink(
    storeId: number,
    supplierId: number,
    dto: UpdateStoreLinkDto,
  ): Promise<StoreSupplierLink> {
    const { storeUserId } = this.requestContext.getContext();

    const link = await this.storeLinkRepo.findOne({
      where: { storeId, supplierId },
    });

    if (!link) {
      throw new NotFoundException({
        code: 'LINK_NOT_FOUND',
        message: 'Relation boutique-fournisseur introuvable',
      });
    }

    this.logger.log(
      `Updating store-supplier link: store ${storeId}, supplier ${supplierId}`,
      this.ctx,
    );

    Object.assign(link, dto);
    link.updatedById = storeUserId ?? null!;

    return this.storeLinkRepo.save(link);
  }

  // ═══════════════════════════════════════════════════════════════
  // PRODUCT-SUPPLIER LINKING
  // ═══════════════════════════════════════════════════════════════

  /**
   * Link a product to a supplier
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

    // Verify product belongs to store
    const product = await this.productRepo.findOne({
      where: { id: dto.productId, storeId },
    });
    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: `Produit avec ID ${dto.productId} introuvable dans cette boutique`,
      });
    }

    // Verify supplier is linked to store
    const storeLink = await this.storeLinkRepo.findOne({
      where: { storeId, supplierId: dto.supplierId, status: LinkStatus.ACTIVE },
    });
    if (!storeLink) {
      throw new BadRequestException({
        code: 'SUPPLIER_NOT_LINKED',
        message: "Ce fournisseur n'est pas lié à votre boutique",
      });
    }

    // Check if link already exists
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
      // If setting as primary, unset other primaries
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
        createdById: storeUserId ?? null!,
        isActive: true,
        isAvailable: true,
        priceLastUpdated: new Date(),
      } as any);

      return manager.save(ProductSupplier, link);
    });
  }

  /**
   * Update product-supplier link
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
      // If setting as primary, unset other primaries
      if (dto.isPrimary && !link.isPrimary) {
        await manager.update(
          ProductSupplier,
          { productId: link.productId, isPrimary: true },
          { isPrimary: false },
        );
      }

      // Track price history
      if (dto.purchasePrice && dto.purchasePrice !== Number(link.purchasePrice)) {
        // Update price tracking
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
      link.updatedById = storeUserId ?? null!;

      return manager.save(ProductSupplier, link);
    });
  }

  /**
   * Get suppliers for a product
   */
  async getProductSuppliers(storeId: number, productId: number): Promise<ProductSupplier[]> {
    return this.productSupplierRepo.find({
      where: { storeId, productId, isActive: true },
      relations: ['supplier'],
      order: { isPrimary: 'DESC', priority: 'ASC' },
    });
  }

  /**
   * Remove product-supplier link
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

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER MANAGEMENT
  // ═══════════════════════════════════════════════════════════════

  /**
   * Remove supplier link from store
   */
  async unlinkSupplierFromStore(storeId: number, supplierId: number): Promise<void> {
    const link = await this.storeLinkRepo.findOne({
      where: { storeId, supplierId },
    });

    if (!link) {
      throw new NotFoundException({
        code: 'LINK_NOT_FOUND',
        message: "Ce fournisseur n'est pas lié à votre boutique",
      });
    }

    await this.dataSource.transaction(async (manager) => {
      // Remove all product-supplier links for this supplier in this store
      await manager.delete(ProductSupplier, { storeId, supplierId });

      // Remove the store-supplier link
      await manager.remove(StoreSupplierLink, link);

      // Update supplier stats
      await manager.decrement(Supplier, { id: supplierId }, 'totalStoresServed', 1);
    });

    this.logger.log(`Unlinked supplier ${supplierId} from store ${storeId}`, this.ctx);
  }

  /**
   * Rate a supplier
   */
  async rateSupplier(
    storeId: number,
    supplierId: number,
    rating: number,
    review?: string,
  ): Promise<StoreSupplierLink> {
    if (rating < 1 || rating > 5) {
      throw new BadRequestException({
        code: 'INVALID_RATING',
        message: 'La note doit être entre 1 et 5',
      });
    }

    const link = await this.storeLinkRepo.findOne({
      where: { storeId, supplierId },
    });

    if (!link) {
      throw new NotFoundException({
        code: 'LINK_NOT_FOUND',
        message: "Ce fournisseur n'est pas lié à votre boutique",
      });
    }

    // Update link rating
    link.storeRating = rating;
    link.storeReview = review ?? undefined!;
    await this.storeLinkRepo.save(link);

    // Update supplier average rating
    const avgResult = await this.storeLinkRepo
      .createQueryBuilder('link')
      .select('AVG(link.storeRating)', 'avg')
      .addSelect('COUNT(link.storeRating)', 'count')
      .where('link.supplierId = :supplierId', { supplierId })
      .andWhere('link.storeRating IS NOT NULL')
      .getRawOne();

    await this.supplierRepo.update(supplierId, {
      averageRating: parseFloat(avgResult.avg) || 0,
      totalRatings: parseInt(avgResult.count) || 0,
    });

    this.logger.log(`Store ${storeId} rated supplier ${supplierId}: ${rating}/5`, this.ctx);

    return link;
  }

  // ═══════════════════════════════════════════════════════════════
  // PRIVATE METHODS
  // ═══════════════════════════════════════════════════════════════

  private async sendSupplierInvitation(supplier: Supplier): Promise<void> {
    const token = crypto.randomBytes(32).toString('hex');

    await this.supplierRepo.update(supplier.id, {
      invitationToken: token,
      invitationSentAt: new Date(),
    });

    // TODO: Implement actual email sending
    this.logger.log(`Invitation sent to supplier ${supplier.id}`, this.ctx);
  }

  private async sendWelcomeEmail(supplier: Supplier): Promise<void> {
    // TODO: Implement actual email sending
    this.logger.log(`Welcome email sent to supplier ${supplier.id}`, this.ctx);
  }
}
