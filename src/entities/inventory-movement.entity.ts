import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { Store } from './store.entity';
import { Product } from './product.entity';
import { StoreUser } from './store-user.entity';

/**
 * Type de mouvement d'inventaire (opération métier)
 */
export enum InventoryMovementType {
  SALE = 'SALE',                   // Vente
  PURCHASE = 'PURCHASE',           // Achat/Réception
  RETURN = 'RETURN',               // Retour
  DAMAGE = 'DAMAGE',               // Casse/Perte
  ADJUSTMENT = 'ADJUSTMENT',       // Ajustement manuel
  TRANSFER = 'TRANSFER',           // Transfert entre magasins
}

/**
 * Source du mouvement (d'où vient l'opération)
 */
export enum InventorySourceType {
  SALE = 'sale',                           // Depuis une vente
  PURCHASE_ORDER = 'purchase_order',       // Depuis une commande fournisseur
  MANUAL_ADJUSTMENT = 'manual_adjustment', // Ajustement manuel
  DAMAGE = 'damage',                       // Déclaration de casse
  RETURN = 'return',                       // Retour client
  TRANSFER = 'transfer',                   // Transfert
  INVENTORY_COUNT = 'inventory_count',     // Inventaire physique
}

/**
 * Entité représentant un mouvement de stock
 * Enregistre chaque entrée/sortie de produit avec audit complet
 */
@Entity('inventory_movements')
@Index(['storeId', 'productId'])
@Index(['storeId', 'createdAt']) // Pour les rapports par date
@Index(['sourceType', 'sourceId']) // Pour retrouver les mouvements d'une source
export class InventoryMovement {
  @PrimaryGeneratedColumn()
  id: number;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONS
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => Store, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'store_id' })
  store: Store;

  @Column({ name: 'store_id' })
  storeId: number;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'product_id' })
  productId: number;

  @ManyToOne(() => StoreUser, { nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: StoreUser;

  @Column({ name: 'created_by_id', nullable: true })
  createdById: number | null;

  // ═══════════════════════════════════════════════════════════════
  // TYPE DE MOUVEMENT
  // ═══════════════════════════════════════════════════════════════

  /**
   * Direction du mouvement: IN (entrée) ou OUT (sortie)
   */
  @Column({ type: 'varchar', length: 10 })
  type: 'IN' | 'OUT';

  /**
   * Type d'opération métier (SALE, PURCHASE, etc.)
   */
  @Column({ 
    type: 'enum', 
    enum: InventoryMovementType,
    name: 'movement_type' 
  })
  movementType: InventoryMovementType;

  /**
   * Source de l'opération (d'où vient ce mouvement)
   */
  @Column({ 
    type: 'enum', 
    enum: InventorySourceType,
    nullable: true,
    name: 'source_type'
  })
  sourceType: InventorySourceType | null;

  /**
   * ID de la source (ex: ID de la commande, ID de la vente)
   */
  @Column({ type: 'int', nullable: true, name: 'source_id' })
  @Index()
  sourceId: number | null;

  // ═══════════════════════════════════════════════════════════════
  // QUANTITÉS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Quantité du mouvement (toujours positif)
   */
  @Column('decimal', { precision: 10, scale: 2 })
  quantity: number;

  /**
   * Stock avant ce mouvement (snapshot pour audit)
   */
  @Column('decimal', { 
    precision: 10, 
    scale: 2, 
    default: 0,
    name: 'previous_stock' 
  })
  previousStock: number;

  /**
   * Stock après ce mouvement (snapshot pour audit)
   */
  @Column('decimal', { 
    precision: 10, 
    scale: 2, 
    default: 0,
    name: 'new_stock' 
  })
  newStock: number;

  // ═══════════════════════════════════════════════════════════════
  // INFORMATIONS COMPLÉMENTAIRES
  // ═══════════════════════════════════════════════════════════════

  /**
   * Raison du mouvement (texte libre)
   */
  @Column({ type: 'text', nullable: true })
  reason: string | null;

  /**
   * Description de la source (ex: "Vente #1234", "Commande PO-20240115-0001")
   */
  @Column({ type: 'varchar', length: 255, nullable: true, name: 'source_description' })
  sourceDescription: string | null;

  /**
   * Notes additionnelles
   */
  @Column({ type: 'text', nullable: true })
  notes: string | null;

  /**
   * Numéro de lot (pour traçabilité)
   */
  @Column({ type: 'varchar', length: 100, nullable: true, name: 'batch_number' })
  batchNumber: string | null;

  /**
   * Date d'expiration du lot (pour produits périssables)
   */
  @Column({ type: 'timestamp', nullable: true, name: 'expiry_date' })
  expiryDate: Date | null;

  /**
   * Prix unitaire au moment du mouvement (pour valorisation stock)
   */
  @Column('decimal', { 
    precision: 12, 
    scale: 2, 
    nullable: true,
    name: 'unit_price' 
  })
  unitPrice: number | null;

  /**
   * Valeur totale du mouvement (quantity × unitPrice)
   */
  @Column('decimal', { 
    precision: 15, 
    scale: 2, 
    nullable: true,
    name: 'total_value' 
  })
  totalValue: number | null;

  // ═══════════════════════════════════════════════════════════════
  // METADATA
  // ═══════════════════════════════════════════════════════════════

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  /**
   * Indique si ce mouvement a été annulé
   */
  @Column({ type: 'boolean', default: false, name: 'is_cancelled' })
  isCancelled: boolean;

  /**
   * ID du mouvement d'annulation (si annulé)
   */
  @Column({ type: 'int', nullable: true, name: 'cancelled_by_movement_id' })
  cancelledByMovementId: number | null;

  /**
   * Date d'annulation
   */
  @Column({ type: 'timestamp', nullable: true, name: 'cancelled_at' })
  cancelledAt: Date | null;

  // ═══════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Retourne true si c'est une entrée de stock
   */
  get isInbound(): boolean {
    return this.type === 'IN';
  }

  /**
   * Retourne true si c'est une sortie de stock
   */
  get isOutbound(): boolean {
    return this.type === 'OUT';
  }

  /**
   * Retourne la quantité signée (positif pour IN, négatif pour OUT)
   */
  get signedQuantity(): number {
    return this.type === 'IN' ? this.quantity : -this.quantity;
  }

  /**
   * Retourne une description formatée du mouvement
   */
  get formattedDescription(): string {
    const direction = this.type === 'IN' ? 'Entrée' : 'Sortie';
    const qty = this.quantity;
    const source = this.sourceDescription || this.movementType;
    return `${direction} de ${qty} - ${source}`;
  }
}