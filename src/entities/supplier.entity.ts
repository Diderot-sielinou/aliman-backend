import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import { StoreSupplierLink } from './store-supplier-link.entity';
import { ProductSupplier } from './product-supplier.entity';
import { PurchaseOrder } from './purchase-order.entity';

/**
 * Type of supplier account
 */
export enum SupplierType {
  /** Supplier has created their own account and can access the portal */
  REGISTERED = 'registered',
  /** Supplier was added by a store but has no account (managed externally) */
  LINKED_ONLY = 'linked_only',
}

/**
 * Supplier verification status
 */
export enum SupplierVerificationStatus {
  PENDING = 'pending',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
  SUSPENDED = 'suspended',
}

/**
 * Payment terms offered by supplier
 */
export enum PaymentTerms {
  CASH = 'cash',
  DAYS_7 = '7_days',
  DAYS_15 = '15_days',
  DAYS_30 = '30_days',
  DAYS_60 = '60_days',
  CUSTOM = 'custom',
}

/**
 * Supplier entity - represents a business that supplies products to stores.
 * 
 * Suppliers can be:
 * 1. REGISTERED: Have their own account and can access the supplier portal
 * 2. LINKED_ONLY: Added by stores for record-keeping but managed externally
 * 
 * A single supplier can serve multiple stores through StoreSupplierLink.
 */
@Entity('suppliers')
export class Supplier {
  @PrimaryGeneratedColumn()
  id: number;

  // ═══════════════════════════════════════════════════════════════
  // ACCOUNT TYPE & STATUS
  // ═══════════════════════════════════════════════════════════════

  @Column({
    type: 'enum',
    enum: SupplierType,
    default: SupplierType.LINKED_ONLY,
  })
  type: SupplierType;

  @Column({
    type: 'enum',
    enum: SupplierVerificationStatus,
    default: SupplierVerificationStatus.PENDING,
  })
  verificationStatus: SupplierVerificationStatus;

  @Column({ default: true })
  isActive: boolean;

  // ═══════════════════════════════════════════════════════════════
  // BUSINESS INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Index()
  @Column({ type: 'varchar', length: 255 })
  businessName: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  tradingName: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  rccm: string; // Registre du Commerce et du Crédit Mobilier

  @Column({ type: 'varchar', length: 50, nullable: true })
  nif: string; // Numéro d'Identification Fiscale

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  logoUrl: string;

  // ═══════════════════════════════════════════════════════════════
  // CONTACT INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Index()
  @Column({ type: 'varchar', length: 150, nullable: true })
  email: string;

  @Index()
  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  alternatePhone: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  website: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  whatsappNumber: string;

  // ═══════════════════════════════════════════════════════════════
  // ADDRESS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 100, nullable: true })
  country: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  region: string;

  @Index()
  @Column({ type: 'varchar', length: 100, nullable: true })
  city: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  neighborhood: string;

  @Column({ type: 'text', nullable: true })
  detailedAddress: string;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  latitude: number;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  longitude: number;

  // ═══════════════════════════════════════════════════════════════
  // ACCOUNT CREDENTIALS (only for REGISTERED suppliers)
  // ═══════════════════════════════════════════════════════════════

  @Index({ unique: true, where: '"username" IS NOT NULL' })
  @Column({ type: 'varchar', length: 100, nullable: true })
  username: string;

  @Column({ type: 'varchar', length: 255, nullable: true, select: false })
  passwordHash: string;

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  passwordResetToken: string;

  @Column({ type: 'timestamp', nullable: true })
  passwordResetExpires: Date;

  // ═══════════════════════════════════════════════════════════════
  // COMMERCIAL INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'simple-array', nullable: true })
  categories: string[]; // Product categories supplied

  @Column({ type: 'simple-array', nullable: true })
  deliveryZones: string[]; // Cities/regions they deliver to

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  minimumOrderAmount: number; // Minimum order value in FCFA

  @Column({
    type: 'enum',
    enum: PaymentTerms,
    default: PaymentTerms.CASH,
  })
  defaultPaymentTerms: PaymentTerms;

  @Column({ type: 'int', nullable: true })
  customPaymentDays: number; // If PaymentTerms.CUSTOM

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  defaultDeliveryCost: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  freeDeliveryThreshold: number; // Order amount for free delivery

  @Column({ type: 'int', default: 3 })
  defaultLeadTimeDays: number; // Average delivery time in days

  // ═══════════════════════════════════════════════════════════════
  // BANKING INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 100, nullable: true })
  bankName: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  bankAccountNumber: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  bankAccountName: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  mobileMoneyNumber: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  mobileMoneyProvider: string; // MTN, Orange, etc.

  // ═══════════════════════════════════════════════════════════════
  // STATISTICS (denormalized for performance)
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'int', default: 0 })
  totalStoresServed: number;

  @Column({ type: 'int', default: 0 })
  totalOrders: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalRevenue: number;

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 0 })
  averageRating: number;

  @Column({ type: 'int', default: 0 })
  totalRatings: number;

  // ═══════════════════════════════════════════════════════════════
  // METADATA
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'int', nullable: true })
  createdByStoreId: number; // If LINKED_ONLY, which store created it

  @Column({ type: 'varchar', length: 255, nullable: true })
  invitationToken: string; // Token for store invitation to join

  @Column({ type: 'timestamp', nullable: true })
  invitationSentAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONS
  // ═══════════════════════════════════════════════════════════════

  @OneToMany(() => StoreSupplierLink, (link) => link.supplier)
  storeLinks: StoreSupplierLink[];

  @OneToMany(() => ProductSupplier, (ps) => ps.supplier)
  productLinks: ProductSupplier[];

  @OneToMany(() => PurchaseOrder, (order) => order.supplier)
  purchaseOrders: PurchaseOrder[];

  // ═══════════════════════════════════════════════════════════════
  // HOOKS
  // ═══════════════════════════════════════════════════════════════

  @BeforeInsert()
  @BeforeUpdate()
  normalizeData() {
    if (this.email) {
      this.email = this.email.toLowerCase().trim();
    }
    if (this.businessName) {
      this.businessName = this.businessName.trim();
    }
    if (this.phone) {
      this.phone = this.phone.replace(/\s+/g, '').trim();
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════

  get hasAccount(): boolean {
    return this.type === SupplierType.REGISTERED && !!this.username;
  }

  get isVerified(): boolean {
    return this.verificationStatus === SupplierVerificationStatus.VERIFIED;
  }

  get displayName(): string {
    return this.tradingName || this.businessName;
  }

  get fullAddress(): string {
    const parts = [this.detailedAddress, this.neighborhood, this.city, this.region, this.country]
      .filter(Boolean);
    return parts.join(', ');
  }
}
