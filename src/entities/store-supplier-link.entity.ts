import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from 'typeorm';
import { Store } from './store.entity';
import { Supplier } from './supplier.entity';
import { StoreUser } from './store-user.entity';

/**
 * How the store-supplier relationship was established
 */
export enum LinkType {
  /** Store invited/added the supplier */
  STORE_INVITED = 'store_invited',
  /** Supplier requested to work with the store */
  SUPPLIER_REQUESTED = 'supplier_requested',
  /** Both parties registered independently and connected */
  MUTUAL_CONNECTION = 'mutual_connection',
}

/**
 * Status of the store-supplier relationship
 */
export enum LinkStatus {
  /** Awaiting approval from the other party */
  PENDING = 'pending',
  /** Active working relationship */
  ACTIVE = 'active',
  /** Temporarily paused */
  SUSPENDED = 'suspended',
  /** Relationship ended */
  TERMINATED = 'terminated',
}

/**
 * StoreSupplierLink - Junction entity managing the relationship between stores and suppliers.
 *
 * Features:
 * - Tracks how the relationship was established
 * - Stores custom terms negotiated between store and supplier
 * - Maintains statistics for the relationship
 * - Allows private notes from the store's perspective
 */
@Entity('store_supplier_links')
@Unique(['storeId', 'supplierId'])
export class StoreSupplierLink {
  @PrimaryGeneratedColumn()
  id: number;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONSHIP
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => Store, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'store_id' })
  store: Store;

  @Index()
  @Column({ name: 'store_id' })
  storeId: number;

  @ManyToOne(() => Supplier, (supplier) => supplier.storeLinks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplier_id' })
  supplier: Supplier;

  @Index()
  @Column({ name: 'supplier_id' })
  supplierId: number;

  @Column({ default: false })
  isBlacklisted: boolean;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONSHIP STATUS
  // ═══════════════════════════════════════════════════════════════

  @Column({
    type: 'enum',
    enum: LinkType,
    default: LinkType.STORE_INVITED,
  })
  linkType: LinkType;

  @Index()
  @Column({
    type: 'enum',
    enum: LinkStatus,
    default: LinkStatus.ACTIVE,
  })
  status: LinkStatus;

  @Column({ type: 'text', nullable: true })
  statusReason: string; // Reason for suspension/termination

  // ═══════════════════════════════════════════════════════════════
  // CUSTOM TERMS (negotiated between store and supplier)
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 50, nullable: true })
  customPaymentTerms: string; // Override supplier default

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  discountPercent: number; // Negotiated discount for this store

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  customMinimumOrderAmount: number; // Override supplier default

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  customDeliveryCost: number; // Override supplier default

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  customFreeDeliveryThreshold: number; // Override supplier default

  @Column({ type: 'int', nullable: true })
  customLeadTimeDays: number; // Override supplier default

  @Column({ type: 'int', nullable: true })
  creditLimitAmount: number; // Credit limit extended to this store

  // ═══════════════════════════════════════════════════════════════
  // PERMISSIONS & PREFERENCES
  // ═══════════════════════════════════════════════════════════════

  @Column({ default: false })
  autoReorderEnabled: boolean; // Allow automatic reorder suggestions

  @Column({ default: false })
  shareInventoryData: boolean; // Allow supplier to see store's stock levels

  @Column({ default: true })
  receivePromotions: boolean; // Receive promotional notifications

  @Column({ default: true })
  isPrimarySupplier: boolean; // Is this a primary supplier for the store

  @Column({ type: 'int', default: 1 })
  priority: number; // Order priority (1 = highest)

  // ═══════════════════════════════════════════════════════════════
  // STATISTICS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'int', default: 0 })
  totalOrders: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalSpent: number; // Total amount spent with this supplier

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  outstandingBalance: number; // Unpaid balance

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  averageOrderValue: number;

  @Column({ type: 'timestamp', nullable: true })
  lastOrderDate: Date;

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  storeRating: number; // Store's rating of this supplier (1-5)

  @Column({ type: 'text', nullable: true })
  storeReview: string; // Store's review of the supplier

  // ═══════════════════════════════════════════════════════════════
  // CONTACT PREFERENCES
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 100, nullable: true })
  primaryContactName: string; // Store's contact person at supplier

  @Column({ type: 'varchar', length: 30, nullable: true })
  primaryContactPhone: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  primaryContactEmail: string;

  // ═══════════════════════════════════════════════════════════════
  // PRIVATE NOTES (only visible to the store)
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'text', nullable: true })
  privateNotes: string; // Internal notes about this supplier

  @Column({ type: 'simple-array', nullable: true })
  tags: string[]; // Custom tags for organizing suppliers

  // ═══════════════════════════════════════════════════════════════
  // METADATA
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => StoreUser, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: StoreUser;

  @Column({ name: 'created_by_id', nullable: true })
  createdById: number;

  @ManyToOne(() => StoreUser, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by_id' })
  updatedBy: StoreUser;

  @Column({ name: 'updated_by_id', nullable: true })
  updatedById: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // ═══════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Get effective payment terms (custom or supplier default)
   */
  getEffectivePaymentTerms(supplierDefault: string): string {
    return this.customPaymentTerms || supplierDefault;
  }

  /**
   * Get effective minimum order amount
   */
  getEffectiveMinOrderAmount(supplierDefault: number): number {
    return this.customMinimumOrderAmount ?? supplierDefault;
  }

  /**
   * Get effective delivery cost
   */
  getEffectiveDeliveryCost(supplierDefault: number): number {
    return this.customDeliveryCost ?? supplierDefault;
  }

  /**
   * Calculate if order qualifies for free delivery
   */
  qualifiesForFreeDelivery(orderAmount: number, supplierThreshold: number): boolean {
    const threshold = this.customFreeDeliveryThreshold ?? supplierThreshold;
    return threshold != null && orderAmount >= threshold;
  }
}
