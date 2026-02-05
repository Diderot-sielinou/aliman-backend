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
import { Product } from './product.entity';
import { Supplier } from './supplier.entity';
import { StoreUser } from './store-user.entity';

/**
 * ProductSupplier - Junction entity linking products to their suppliers.
 * 
 * Allows a single product to have multiple suppliers with different:
 * - Purchase prices
 * - Minimum order quantities (MOQ)
 * - Lead times
 * - Priority levels
 * 
 * This enables:
 * - Price comparison between suppliers
 * - Fallback suppliers when primary is unavailable
 * - Automated reorder suggestions based on best conditions
 */
@Entity('product_suppliers')
@Unique(['productId', 'supplierId'])
export class ProductSupplier {
  @PrimaryGeneratedColumn()
  id: number;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONSHIPS
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Index()
  @Column({ name: 'product_id' })
  productId: number;

  @ManyToOne(() => Supplier, (supplier) => supplier.productLinks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'supplier_id' })
  supplier: Supplier;

  @Index()
  @Column({ name: 'supplier_id' })
  supplierId: number;

  // Store ID for efficient querying (denormalized from product)
  @Index()
  @Column()
  storeId: number;

  // ═══════════════════════════════════════════════════════════════
  // PRICING & CONDITIONS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  purchasePrice: number; // Unit purchase price from this supplier

  @Column({ type: 'varchar', length: 10, default: 'XAF' })
  currency: string;

  @Column({ type: 'int', default: 1 })
  minimumOrderQuantity: number; // MOQ

  @Column({ type: 'int', nullable: true })
  orderIncrements: number; // Must order in multiples of this

  @Column({ type: 'int', default: 3 })
  leadTimeDays: number; // Expected delivery time

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  bulkDiscountPercent: number; // Discount for bulk orders

  @Column({ type: 'int', nullable: true })
  bulkDiscountThreshold: number; // Minimum qty for bulk discount

  // ═══════════════════════════════════════════════════════════════
  // PRIORITY & STATUS
  // ═══════════════════════════════════════════════════════════════

  @Column({ default: false })
  isPrimary: boolean; // Is this the primary supplier for this product?

  @Column({ type: 'int', default: 1 })
  priority: number; // Order priority (1 = highest, used when isPrimary is false)

  @Column({ default: true })
  isActive: boolean; // Is this supplier currently supplying this product?

  @Column({ default: true })
  isAvailable: boolean; // Is the product currently available from this supplier?

  @Column({ type: 'text', nullable: true })
  unavailabilityReason: string;

  @Column({ type: 'timestamp', nullable: true })
  expectedAvailabilityDate: Date;

  // ═══════════════════════════════════════════════════════════════
  // SUPPLIER'S PRODUCT INFO
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 100, nullable: true })
  supplierSku: string; // Supplier's SKU/reference for this product

  @Column({ type: 'varchar', length: 255, nullable: true })
  supplierProductName: string; // Supplier's name for the product (may differ)

  @Column({ type: 'varchar', length: 13, nullable: true })
  supplierBarcode: string; // Supplier's barcode (may differ from store's)

  @Column({ type: 'varchar', length: 50, nullable: true })
  supplierUnit: string; // How supplier sells (e.g., "case of 12")

  @Column({ type: 'int', nullable: true })
  unitsPerSupplierUnit: number; // How many store units per supplier unit

  // ═══════════════════════════════════════════════════════════════
  // PURCHASE HISTORY
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'timestamp', nullable: true })
  lastPurchaseDate: Date;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  lastPurchasePrice: number;

  @Column({ type: 'int', nullable: true })
  lastPurchaseQuantity: number;

  @Column({ type: 'int', default: 0 })
  totalQuantityPurchased: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalAmountSpent: number;

  @Column({ type: 'int', default: 0 })
  totalOrders: number;

  // ═══════════════════════════════════════════════════════════════
  // PRICE TRACKING
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  lowestPrice: number; // Historical lowest price

  @Column({ type: 'timestamp', nullable: true })
  lowestPriceDate: Date;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  highestPrice: number; // Historical highest price

  @Column({ type: 'timestamp', nullable: true })
  highestPriceDate: Date;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  averagePrice: number; // Historical average price

  @Column({ type: 'timestamp', nullable: true })
  priceLastUpdated: Date;

  // ═══════════════════════════════════════════════════════════════
  // QUALITY & RELIABILITY
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'decimal', precision: 3, scale: 2, nullable: true })
  qualityRating: number; // Product quality from this supplier (1-5)

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  onTimeDeliveryRate: number; // Percentage of on-time deliveries

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  defectRate: number; // Percentage of defective items received

  @Column({ type: 'int', default: 0 })
  deliveryIssuesCount: number;

  @Column({ type: 'int', default: 0 })
  qualityIssuesCount: number;

  // ═══════════════════════════════════════════════════════════════
  // NOTES
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'text', nullable: true })
  notes: string; // Store's internal notes about this product-supplier combo

  @Column({ type: 'text', nullable: true })
  orderingInstructions: string; // Special instructions when ordering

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
   * Calculate effective price for a given quantity (considering bulk discounts)
   */
  calculateEffectivePrice(quantity: number): number {
    if (
      this.bulkDiscountPercent &&
      this.bulkDiscountThreshold &&
      quantity >= this.bulkDiscountThreshold
    ) {
      return this.purchasePrice * (1 - this.bulkDiscountPercent / 100);
    }
    return this.purchasePrice;
  }

  /**
   * Calculate total cost for a given quantity
   */
  calculateTotalCost(quantity: number): number {
    return this.calculateEffectivePrice(quantity) * quantity;
  }

  /**
   * Get the minimum orderable quantity (considering MOQ and increments)
   */
  getMinimumOrderableQuantity(): number {
    return this.minimumOrderQuantity;
  }

  /**
   * Round up quantity to valid order increment
   */
  roundToValidQuantity(desiredQuantity: number): number {
    const minQty = this.minimumOrderQuantity;
    const increment = this.orderIncrements || 1;

    if (desiredQuantity < minQty) {
      return minQty;
    }

    // Round up to nearest increment
    return Math.ceil(desiredQuantity / increment) * increment;
  }

  /**
   * Calculate profit margin if sold at store's selling price
   */
  calculateMargin(sellingPrice: number): number {
    if (this.purchasePrice <= 0) return 0;
    return ((sellingPrice - this.purchasePrice) / sellingPrice) * 100;
  }

  /**
   * Check if supplier is considered reliable based on metrics
   */
  isReliable(): boolean {
    const minOnTimeRate = 80;
    const maxDefectRate = 5;

    if (this.onTimeDeliveryRate && this.onTimeDeliveryRate < minOnTimeRate) {
      return false;
    }
    if (this.defectRate && this.defectRate > maxDefectRate) {
      return false;
    }
    return true;
  }
}
