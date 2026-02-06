import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
  UpdateDateColumn,
} from 'typeorm';
import { Store } from './store.entity';
import { StoreUser } from './store-user.entity';

// 1. CORRECTION : On définit une liste stricte pour éviter le chaos dans les rapports
export enum ExpenseCategory {
  RENT = 'rent',                // Loyer
  SALARY = 'salary',            // Salaires employés
  TRANSPORT = 'transport',      // Carburant, Taxi, Logistique
  UTILITIES = 'utilities',      // Eau, Électricité, Internet
  MAINTENANCE = 'maintenance',  // Réparations matériel
  SUPPLIES = 'supplies',        // Fournitures bureau (papier, stylos...)
  MARKETING = 'marketing',      // Publicité, flyers
  TAXES = 'taxes',              // Impôts et taxes
  OTHER = 'other',              // Autre
}

@Entity('expenses')
export class Expense {
  @PrimaryGeneratedColumn()
  id: number;

  // L'argent sort de quel magasin ?
  @ManyToOne(() => Store, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'store_id' })
  store: Store;

  @Index()
  @Column({ name: 'store_id' })
  storeId: number;

  @Column('decimal', { precision: 12, scale: 2 })
  amount: number;

  @Column({ type: 'varchar', length: 255 })
  description: string;

  // 2. MODIFICATION : On remplace le string libre par l'Enum
  @Column({
    type: 'enum',
    enum: ExpenseCategory,
    default: ExpenseCategory.OTHER
  })
  @Index() // Index ajouté pour sortir des rapports rapides "Combien j'ai dépensé en Transport ?"
  category: ExpenseCategory;

  // 3. AJOUT : La preuve de la dépense (Photo du reçu)
  // Stockera l'URL de l'image (ex: Cloudinary, S3, ou dossier local)
  @Column({ type: 'varchar', nullable: true })
  proofUrl: string;

  @Column({ type: 'date' })
  date: Date; // Date de la dépense (peut être différente de la date de création de la ligne)

  // Qui a enregistré cette dépense ?
  @ManyToOne(() => StoreUser, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by' })
  createdBy: StoreUser;

  @Index()
  @Column({ name: 'created_by', nullable: true })
  createdById: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reference: string; // Numéro de facture externe si dispo

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}