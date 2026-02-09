import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { Store } from './store.entity';
import { ProductSupplier } from './product-supplier.entity';
import { PurchaseOrder } from './purchase-order.entity';

export enum PaymentTerms {
  CASH_ON_DELIVERY = 'cash_on_delivery',
  NET_7 = 'net_7',
  NET_15 = 'net_15',
  NET_30 = 'net_30',
  NET_60 = 'net_60',
  ADVANCE_PAYMENT = 'advance_payment',
  CUSTOM = 'custom',
}

export enum PreferredContactMethod {
  WHATSAPP = 'whatsapp',
  EMAIL = 'email',
  PHONE = 'phone',
  SMS = 'sms',
}

@Entity('suppliers')
@Index(['storeId', 'businessName'])
@Index(['storeId', 'phone'])
@Index(['storeId', 'isActive'])
export class Supplier {
  @PrimaryGeneratedColumn()
  id: number;

  // ═══════════════════════════════════════════════════════════════
  // STORE RELATIONSHIP
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => Store, (store) => store.suppliers, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'store_id' })
  store: Store;

  @Column({ name: 'store_id' })
  storeId: number;

  // ═══════════════════════════════════════════════════════════════
  // BASIC INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ length: 255 })
  businessName: string;

  @Column({ length: 255, nullable: true })
  tradingName: string;

  @Column({ length: 100, nullable: true })
  contactPerson: string;

  // ═══════════════════════════════════════════════════════════════
  // CONTACT INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Index()
  @Column({ length: 30 })
  phone: string;

  @Column({ length: 30, nullable: true })
  alternatePhone: string;

  @Column({ length: 30, nullable: true })
  whatsappNumber: string;

  @Column({ type: 'boolean', default: false })
  whatsappVerified: boolean;

  @Column({ length: 255, nullable: true })
  email: string;

  @Column({
    type: 'enum',
    enum: PreferredContactMethod,
    default: PreferredContactMethod.WHATSAPP,
  })
  preferredContactMethod: PreferredContactMethod;

  // ═══════════════════════════════════════════════════════════════
  // LOCATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ length: 100, nullable: true })
  city: string;

  @Column({ length: 100, nullable: true })
  neighborhood: string;

  @Column({ type: 'text', nullable: true })
  detailedAddress: string;

  // ═══════════════════════════════════════════════════════════════
  // BUSINESS INFORMATION
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'simple-array', nullable: true })
  categories: string[];

  @Column({ type: 'simple-array', nullable: true })
  deliveryZones: string[];

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  minimumOrderAmount: number;

  @Column({
    type: 'enum',
    enum: PaymentTerms,
    default: PaymentTerms.CASH_ON_DELIVERY,
  })
  defaultPaymentTerms: PaymentTerms;

  @Column({ type: 'int', nullable: true })
  customPaymentDays: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true, default: 0 })
  defaultDeliveryCost: number;

  @Column({ type: 'int', nullable: true, default: 3 })
  defaultLeadTimeDays: number;

  // ✅ AJOUTÉ : Remise par défaut
  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true, default: 0 })
  defaultDiscountPercent: number;

  // ✅ AJOUTÉ : Seuil livraison gratuite
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  freeDeliveryThreshold: number;

  // ═══════════════════════════════════════════════════════════════
  // PERFORMANCE METRICS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'int', default: 0 })
  totalOrders: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalSpent: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  averageOrderValue: number;

  @Column({ type: 'timestamp', nullable: true })
  lastOrderDate: Date;

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 0 })
  averageRating: number;

  @Column({ type: 'int', default: 0 })
  totalRatings: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 100 })
  onTimeDeliveryRate: number;

  // ✅ AJOUTÉ : Revenu total (pour stats)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalRevenue: number;

  // ═══════════════════════════════════════════════════════════════
  // NOTES & STATUS
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'text', nullable: true })
  notes: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'boolean', default: false })
  isFavorite: boolean;

  @Column({ type: 'simple-array', nullable: true })
  tags: string[];

  // ═══════════════════════════════════════════════════════════════
  // TIMESTAMPS
  // ═══════════════════════════════════════════════════════════════

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONSHIPS
  // ═══════════════════════════════════════════════════════════════

  // ✅ AJOUTÉ : Relation vers ProductSupplier
  @OneToMany(() => ProductSupplier, (ps) => ps.supplier)
  productLinks: ProductSupplier[];

  // ✅ RENOMMÉ : productSuppliers → productLinks pour compatibilité
  @OneToMany(() => ProductSupplier, (ps) => ps.supplier)
  productSuppliers: ProductSupplier[];

  @OneToMany(() => PurchaseOrder, (po) => po.supplier)
  purchaseOrders: PurchaseOrder[];
}