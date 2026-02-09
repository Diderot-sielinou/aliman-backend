import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Store } from './store.entity';
import { StoreUser } from './store-user.entity';
import { Role } from './role.entity';

export enum InvitationStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
}

@Entity('invitations')
export class Invitation {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ nullable: true })
  email: string;

  @Index()
  @Column({ nullable: true })
  phone: string;

  @Column({ unique: true })
  token: string;

  @Column({
    type: 'enum',
    enum: InvitationStatus,
    default: InvitationStatus.PENDING,
  })
  status: InvitationStatus;

  @Column({ type: 'timestamp', name: 'expires_at' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ type: 'timestamp', name: 'accepted_at', nullable: true })
  acceptedAt: Date;

  // ✅ AJOUTÉ : Nom complet de l'invité
  @Column({ type: 'varchar', length: 255, nullable: true })
  fullName: string;

  // ✅ AJOUTÉ : Nom du rôle (dénormalisé)
  @Column({ type: 'varchar', length: 100, nullable: true })
  roleName: string;

  // ✅ AJOUTÉ : Date d'envoi
  @Column({ type: 'timestamp', nullable: true })
  sentAt: Date;

  // ✅ AJOUTÉ : ID de l'utilisateur qui a accepté
  @Column({ type: 'int', nullable: true })
  acceptedById: number;

  @ManyToOne(() => Store, (store) => store.invitations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'store_id' })
  store: Store;

  @Column({ name: 'store_id' })
  storeId: number;

  @ManyToOne(() => Role, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'role_id' })
  role: Role;

  @Column({ name: 'role_id' })
  roleId: number;

  @ManyToOne(() => StoreUser, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'invited_by_id' })
  invitedBy: StoreUser;

  @Column({ name: 'invited_by_id' })
  invitedById: number;
}