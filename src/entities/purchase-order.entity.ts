import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
  BeforeInsert,
} from 'typeorm';
import { Store } from './store.entity';
import { Supplier } from './supplier.entity';
import { StoreUser } from './store-user.entity';
import { PurchaseOrderItem } from './purchase-order-item.entity';

export enum PurchaseOrderStatus {
  DRAFT = 'draft',
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  PREPARING = 'preparing',
  IN_TRANSIT = 'in_transit',
  DELIVERED = 'delivered',
  COMPLETED = 'completed',
  PARTIAL = 'partial',
  CANCELLED = 'cancelled',
  DISPUTED = 'disputed',
}

export enum PurchaseOrderType {
  MANUAL = 'manual',
  AUTO_REORDER = 'auto_reorder',
  SUGGESTED = 'suggested',
  RECURRING = 'recurring',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PARTIAL = 'partial',
  PAID = 'paid',
  OVERDUE = 'overdue',
  REFUNDED = 'refunded',
  DISPUTED = 'disputed',
}

@Entity('purchase_orders')
export class PurchaseOrder {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 50 })
  orderNumber: string;

  @Column({
    type: 'enum',
    enum: PurchaseOrderType,
    default: PurchaseOrderType.MANUAL,
  })
  orderType: PurchaseOrderType;

  @Column({ unique: true, nullable: true })
  referenceCode: string;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONSHIPS
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => Store, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'store_id' })
  store: Store;

  @Index()
  @Column({ name: 'store_id' })
  storeId: number;

  @ManyToOne(() => Supplier, (supplier) => supplier.purchaseOrders, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'supplier_id' })
  supplier: Supplier;

  @Index()
  @Column({ name: 'supplier_id', nullable: true })
  supplierId: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  supplierName: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  supplierPhone: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  supplierEmail: string;

  // ═══════════════════════════════════════════════════════════════
  // ORDER STATUS
  // ═══════════════════════════════════════════════════════════════

  @Index()
  @Column({
    type: 'enum',
    enum: PurchaseOrderStatus,
    default: PurchaseOrderStatus.DRAFT,
  })
  status: PurchaseOrderStatus;

  @Column({ type: 'text', nullable: true })
  statusNote: string;

  @Column({ type: 'timestamp', nullable: true })
  statusUpdatedAt: Date;

  // ═══════════════════════════════════════════════════════════════
  // FINANCIAL DETAILS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  subtotal: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  deliveryCost: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  taxAmount: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  discountPercent: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  discountAmount: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalAmount: number;

  @Column({ type: 'varchar', length: 10, default: 'XAF' })
  currency: string;

  // ═══════════════════════════════════════════════════════════════
  // PAYMENT TRACKING
  // ═══════════════════════════════════════════════════════════════

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  paymentStatus: PaymentStatus;

  @Column({ type: 'varchar', length: 50, nullable: true })
  paymentTerms: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  paymentMethod: string;

  @Column({ type: 'timestamp', nullable: true })
  paymentDueDate: Date;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  amountPaid: number;

  @Column({ type: 'timestamp', nullable: true })
  lastPaymentDate: Date;

  @Column({ type: 'varchar', length: 100, nullable: true })
  paymentReference: string;

  // ═══════════════════════════════════════════════════════════════
  // DELIVERY INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'timestamp', nullable: true })
  expectedDeliveryDate: Date;

  @Column({ type: 'timestamp', nullable: true })
  actualDeliveryDate: Date;

  @Column({ type: 'text', nullable: true })
  deliveryAddress: string;

  @Column({ type: 'text', nullable: true })
  deliveryInstructions: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  courierName: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  courierPhone: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  vehicleType: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  vehiclePlate: string;

  @Column({ type: 'timestamp', nullable: true })
  estimatedDepartureTime: Date;

  @Column({ type: 'timestamp', nullable: true })
  actualDepartureTime: Date;

  @Column({ type: 'timestamp', nullable: true })
  estimatedArrivalTime: Date;

  @Column({ type: 'text', nullable: true })
  trackingNotes: string;

  // ═══════════════════════════════════════════════════════════════
  // ✅ NOUVELLES COLONNES WHATSAPP
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'varchar', length: 500, nullable: true })
  whatsappLink: string;

  @Column({ type: 'timestamp', nullable: true })
  sentViaWhatsappAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  sentViaEmailAt: Date;

  @Column({ type: 'varchar', length: 500, nullable: true })
  pdfUrl: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  supplierResponseMethod: string;

  @Column({ type: 'timestamp', nullable: true })
  supplierRespondedAt: Date;

  @Column({ type: 'text', nullable: true })
  supplierResponseNotes: string;

  // ═══════════════════════════════════════════════════════════════
  // RECEPTION/VERIFICATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'timestamp', nullable: true })
  receivedAt: Date;

  @ManyToOne(() => StoreUser, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'received_by_id' })
  receivedBy: StoreUser;

  @Column({ name: 'received_by_id', nullable: true })
  receivedById: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  receivedByName: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  receptionCondition: string;

  @Column({ type: 'text', nullable: true })
  receptionNotes: string;

  @Column({ type: 'simple-array', nullable: true })
  receptionPhotos: string[];

  @Column({ type: 'text', nullable: true })
  digitalSignature: string;

  @Column({ default: false })
  hasDiscrepancies: boolean;

  @Column({ type: 'text', nullable: true })
  discrepancyDetails: string;

  // ═══════════════════════════════════════════════════════════════
  // AUTO-REORDER INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ default: false })
  isAutoGenerated: boolean;

  @Column({ type: 'timestamp', nullable: true })
  autoApproveAt: Date;

  @Column({ type: 'text', nullable: true })
  autoReorderReason: string;

  // ═══════════════════════════════════════════════════════════════
  // NOTES & COMMUNICATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'text', nullable: true })
  storeNotes: string;

  @Column({ type: 'text', nullable: true })
  supplierNotes: string;

  @Column({ type: 'text', nullable: true })
  internalNotes: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  urgencyLevel: string;

  // ═══════════════════════════════════════════════════════════════
  // WORKFLOW TRACKING
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => StoreUser, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: StoreUser;

  @Column({ name: 'created_by_id', nullable: true })
  createdById: number;

  @Column({ type: 'timestamp', nullable: true })
  sentAt: Date;

  @ManyToOne(() => StoreUser, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'sent_by_id' })
  sentBy: StoreUser;

  @Column({ name: 'sent_by_id', nullable: true })
  sentById: number;

  @Column({ type: 'timestamp', nullable: true })
  confirmedAt: Date;

  @Column({ type: 'varchar', length: 100, nullable: true })
  confirmedBySupplier: string;

  @Column({ type: 'timestamp', nullable: true })
  cancelledAt: Date;

  @ManyToOne(() => StoreUser, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'cancelled_by_id' })
  cancelledBy: StoreUser;

  @Column({ name: 'cancelled_by_id', nullable: true })
  cancelledById: number;

  @Column({ type: 'text', nullable: true })
  cancellationReason: string;

  // ═══════════════════════════════════════════════════════════════
  // METADATA
  // ═══════════════════════════════════════════════════════════════

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONS
  // ═══════════════════════════════════════════════════════════════

  @OneToMany(() => PurchaseOrderItem, (item) => item.purchaseOrder, { cascade: true })
  items: PurchaseOrderItem[];

  // ═══════════════════════════════════════════════════════════════
  // HOOKS
  // ═══════════════════════════════════════════════════════════════

  @BeforeInsert()
  calculateTotals() {
    this.recalculateTotals();
  }

  // ═══════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════

  recalculateTotals(): void {
    if (this.items && this.items.length > 0) {
      this.subtotal = this.items.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
    }

    let discount = 0;
    if (this.discountPercent > 0) {
      discount = this.subtotal * (this.discountPercent / 100);
    }
    this.discountAmount = this.discountAmount || discount;

    this.totalAmount =
      Number(this.subtotal) +
      Number(this.deliveryCost || 0) +
      Number(this.taxAmount || 0) -
      Number(this.discountAmount || 0);
  }

  get remainingBalance(): number {
    return Math.max(0, Number(this.totalAmount) - Number(this.amountPaid || 0));
  }

  get isFullyPaid(): boolean {
    return Number(this.amountPaid || 0) >= Number(this.totalAmount);
  }

  get isPaymentOverdue(): boolean {
    if (!this.paymentDueDate || this.isFullyPaid) return false;
    return new Date() > this.paymentDueDate;
  }

  canBeCancelled(): boolean {
    const nonCancellableStatuses = [
      PurchaseOrderStatus.IN_TRANSIT,
      PurchaseOrderStatus.DELIVERED,
      PurchaseOrderStatus.COMPLETED,
      PurchaseOrderStatus.CANCELLED,
    ];
    return !nonCancellableStatuses.includes(this.status);
  }

  canBeModified(): boolean {
    return [PurchaseOrderStatus.DRAFT, PurchaseOrderStatus.PENDING].includes(this.status);
  }

  getStatusDisplayText(): string {
    const statusTexts: Record<PurchaseOrderStatus, string> = {
      [PurchaseOrderStatus.DRAFT]: 'Brouillon',
      [PurchaseOrderStatus.PENDING]: 'En attente',
      [PurchaseOrderStatus.CONFIRMED]: 'Confirmée',
      [PurchaseOrderStatus.PREPARING]: 'En préparation',
      [PurchaseOrderStatus.IN_TRANSIT]: 'En transit',
      [PurchaseOrderStatus.DELIVERED]: 'Livrée',
      [PurchaseOrderStatus.COMPLETED]: 'Terminée',
      [PurchaseOrderStatus.PARTIAL]: 'Partielle',
      [PurchaseOrderStatus.CANCELLED]: 'Annulée',
      [PurchaseOrderStatus.DISPUTED]: 'Litige',
    };
    return statusTexts[this.status] || this.status;
  }

  getDaysUntilDelivery(): number | null {
    if (!this.expectedDeliveryDate) return null;
    const now = new Date();
    const delivery = new Date(this.expectedDeliveryDate);
    const diffTime = delivery.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }
}