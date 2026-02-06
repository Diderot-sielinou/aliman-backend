import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Sale } from './sale.entity';
import { Product } from './product.entity';

@Entity('sale_items')
export class SaleItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Sale, (sale) => sale.saleItems, { onDelete: 'CASCADE' })
  @JoinColumn()
  sale: Sale;

  @Index()
  @Column()
  saleId: number;

  @ManyToOne(() => Product, (product) => product.saleItems, { onDelete: 'RESTRICT' })
  @JoinColumn()
  product: Product;

  @Index()
  @Column()
  productId: number;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  purchasePrice: number;

  @Column({ type: 'varchar', length: 255 })
  productName: string; // nom du produit au moment de la vente

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  originalPrice: number; // Prix avant remise (utile pour affichage/comparaison)

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  unitPrice: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  discountPercentage: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  totalPrice: number;

  get profit(): number {
    return (this.unitPrice - this.purchasePrice) * this.quantity;
  }
}
