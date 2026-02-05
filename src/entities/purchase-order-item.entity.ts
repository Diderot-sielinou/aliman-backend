import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { PurchaseOrder } from './purchase-order.entity';
import { Product } from './product.entity';

/**
 * Reception status for individual items
 */
export enum ItemReceptionStatus {
  PENDING = 'pending',
  RECEIVED = 'received',
  PARTIAL = 'partial',
  NOT_RECEIVED = 'not_received',
  DAMAGED = 'damaged',
  WRONG_ITEM = 'wrong_item',
}

/**
 * Reason for ordering this item
 */
export enum OrderItemReason {
  MANUAL = 'manual',
  LOW_STOCK = 'low_stock',
  BELOW_REORDER_POINT = 'below_reorder_point',
  OUT_OF_STOCK = 'out_of_stock',
  SEASONAL = 'seasonal',
  PROMOTION = 'promotion',
  NEW_PRODUCT = 'new_product',
}

/**
 * PurchaseOrderItem - Line item in a purchase order.
 * 
 * Tracks:
 * - Product ordered and quantity
 * - Pricing at time of order
 * - Reception status and discrepancies
 * - Quality assessment upon receipt
 */
@Entity('purchase_order_items')
export class PurchaseOrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONSHIPS
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => PurchaseOrder, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'purchase_order_id' })
  purchaseOrder: PurchaseOrder;

  @Index()
  @Column({ name: 'purchase_order_id' })
  purchaseOrderId: number;

  @ManyToOne(() => Product, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Index()
  @Column({ name: 'product_id', nullable: true })
  productId: number;

  // ═══════════════════════════════════════════════════════════════
  // PRODUCT INFO (denormalized for historical record)
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 255 })
  productName: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  productSku: string;

  @Column({ type: 'varchar', length: 13, nullable: true })
  productBarcode: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  unit: string;

  // ═══════════════════════════════════════════════════════════════
  // ORDERING DETAILS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'int' })
  quantityOrdered: number;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  unitPrice: number;

  @Column({ type: 'decimal', precision: 15, scale: 2 })
  totalPrice: number;

  @Column({
    type: 'enum',
    enum: OrderItemReason,
    default: OrderItemReason.MANUAL,
  })
  orderReason: OrderItemReason;

  // Stock info at time of order (for reference)
  @Column({ type: 'int', nullable: true })
  stockAtOrderTime: number;

  @Column({ type: 'int', nullable: true })
  reorderPoint: number;

  // ═══════════════════════════════════════════════════════════════
  // RECEPTION DETAILS
  // ═══════════════════════════════════════════════════════════════

  @Column({
    type: 'enum',
    enum: ItemReceptionStatus,
    default: ItemReceptionStatus.PENDING,
  })
  receptionStatus: ItemReceptionStatus;

  @Column({ type: 'int', nullable: true })
  quantityReceived: number;

  @Column({ type: 'int', nullable: true })
  quantityAccepted: number; // After quality check

  @Column({ type: 'int', nullable: true })
  quantityRejected: number;

  @Column({ type: 'int', nullable: true })
  quantityDamaged: number;

  @Column({ type: 'int', nullable: true })
  quantityMissing: number;

  @Column({ type: 'varchar', length: 50, nullable: true })
  condition: string; // good, acceptable, poor, damaged

  @Column({ type: 'text', nullable: true })
  receptionNotes: string;

  @Column({ type: 'simple-array', nullable: true })
  receptionPhotos: string[]; // URLs to photos of received items

  @Column({ type: 'timestamp', nullable: true })
  receivedAt: Date;

  // ═══════════════════════════════════════════════════════════════
  // BATCH/LOT TRACKING
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 100, nullable: true })
  batchNumber: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  lotNumber: string;

  @Column({ type: 'date', nullable: true })
  manufacturingDate: Date;

  @Column({ type: 'date', nullable: true })
  expiryDate: Date;

  // ═══════════════════════════════════════════════════════════════
  // PRICE ADJUSTMENTS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  discountPercent: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  discountAmount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  taxAmount: number;

  // Final line total after adjustments
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  finalTotal: number;

  // ═══════════════════════════════════════════════════════════════
  // NOTES
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'text', nullable: true })
  notes: string; // Notes for this specific item

  @Column({ type: 'text', nullable: true })
  supplierNotes: string; // Notes from supplier about this item

  // ═══════════════════════════════════════════════════════════════
  // METADATA
  // ═══════════════════════════════════════════════════════════════

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // ═══════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Calculate final total including discounts and tax
   */
  calculateFinalTotal(): number {
    let total = this.totalPrice;

    // Apply discount
    if (this.discountPercent > 0) {
      total -= total * (this.discountPercent / 100);
    }
    total -= this.discountAmount || 0;

    // Add tax
    total += this.taxAmount || 0;

    return total;
  }

  /**
   * Check if item was fully received
   */
  get isFullyReceived(): boolean {
    return this.quantityReceived != null && this.quantityReceived >= this.quantityOrdered;
  }

  /**
   * Get quantity discrepancy
   */
  get quantityDiscrepancy(): number {
    if (this.quantityReceived == null) return 0;
    return this.quantityOrdered - this.quantityReceived;
  }

  /**
   * Check if there's a reception discrepancy
   */
  get hasDiscrepancy(): boolean {
    if (this.quantityReceived == null) return false;
    return (
      this.quantityReceived !== this.quantityOrdered ||
      (this.quantityDamaged ?? 0) > 0 ||
      (this.quantityRejected ?? 0) > 0
    );
  }

  /**
   * Get reception summary text
   */
  getReceptionSummary(): string {
    if (this.quantityReceived == null) {
      return 'Non reçu';
    }

    const parts: string[] = [];
    parts.push(`Commandé: ${this.quantityOrdered}`);
    parts.push(`Reçu: ${this.quantityReceived}`);

    if (this.quantityDamaged && this.quantityDamaged > 0) {
      parts.push(`Endommagé: ${this.quantityDamaged}`);
    }
    if (this.quantityRejected && this.quantityRejected > 0) {
      parts.push(`Rejeté: ${this.quantityRejected}`);
    }
    if (this.quantityMissing && this.quantityMissing > 0) {
      parts.push(`Manquant: ${this.quantityMissing}`);
    }

    return parts.join(' | ');
  }

  /**
   * Check if item is expiring soon (within 90 days)
   */
  isExpiringSoon(daysThreshold: number = 90): boolean {
    if (!this.expiryDate) return false;
    const now = new Date();
    const expiry = new Date(this.expiryDate);
    const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays <= daysThreshold && diffDays > 0;
  }

  /**
   * Check if item is expired
   */
  get isExpired(): boolean {
    if (!this.expiryDate) return false;
    return new Date() > new Date(this.expiryDate);
  }
}
