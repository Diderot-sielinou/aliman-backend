import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
} from 'typeorm';
import { Store } from './store.entity';
import { StoreUser } from './store-user.entity';
import { User } from './User.entity';

export enum AuditActionType {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  // Extended actions
  LOGIN_FAILED = 'LOGIN_FAILED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  PASSWORD_RESET_REQUESTED = 'PASSWORD_RESET_REQUESTED',
  STORE_SETTINGS_UPDATED = 'STORE_SETTINGS_UPDATED',
  USER_INVITED = 'USER_INVITED',
  USER_ROLE_CHANGED = 'USER_ROLE_CHANGED',
  SALE_COMPLETED = 'SALE_COMPLETED',
  SALE_REFUNDED = 'SALE_REFUNDED',
  PURCHASE_ORDER_CREATED = 'PURCHASE_ORDER_CREATED',
  PURCHASE_ORDER_RECEIVED = 'PURCHASE_ORDER_RECEIVED',
  INVENTORY_ADJUSTED = 'INVENTORY_ADJUSTED',
  CASH_REGISTER_OPENED = 'CASH_REGISTER_OPENED',
  CASH_REGISTER_CLOSED = 'CASH_REGISTER_CLOSED',
}

export enum AuditSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical',
}

@Entity('audit_logs')
@Index(['storeId', 'createdAt'])
@Index(['action', 'entityType'])
@Index(['userId', 'createdAt'])
export class AuditLogs {
  @PrimaryGeneratedColumn()
  id: number;

  // ═══════════════════════════════════════════════════════════════
  // RELATIONSHIPS
  // ═══════════════════════════════════════════════════════════════

  @ManyToOne(() => Store, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'store_id' })
  store: Store;

  @Index()
  @Column({ name: 'store_id', nullable: true })
  storeId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Index()
  @Column({ name: 'user_id', nullable: true })
  userId: number | null;

  @ManyToOne(() => StoreUser, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'store_user_id' })
  storeUser: StoreUser;

  @Index()
  @Column({ name: 'store_user_id', nullable: true })
  storeUserId: number | null;

  // ═══════════════════════════════════════════════════════════════
  // ACTION DETAILS
  // ═══════════════════════════════════════════════════════════════

  @Index()
  @Column({ type: 'varchar', length: 100 })
  action: string; // Flexible action string (e.g., "auth.login", "product.created")

  @Column({ type: 'enum', enum: AuditActionType, nullable: true })
  actionType: AuditActionType; // Legacy enum field for backwards compatibility

  @Index()
  @Column({ type: 'varchar', length: 100 })
  entityType: string; // e.g., 'Product', 'Sale', 'User', 'PurchaseOrder'

  @Index()
  @Column({ type: 'varchar', length: 100, nullable: true })
  entityId: string; // String for flexibility (uuid, number, etc.)

  // ═══════════════════════════════════════════════════════════════
  // VALUE TRACKING
  // ═══════════════════════════════════════════════════════════════

  @Column({ type: 'text', nullable: true })
  oldValue: string; // JSON string of previous state

  @Column({ type: 'text', nullable: true })
  newValue: string; // JSON string of new state

  @Column({ type: 'text', nullable: true })
  metadata: string; // Additional context as JSON

  // ═══════════════════════════════════════════════════════════════
  // SEVERITY & CONTEXT
  // ═══════════════════════════════════════════════════════════════

  @Column({
    type: 'enum',
    enum: AuditSeverity,
    default: AuditSeverity.INFO,
  })
  severity: AuditSeverity;

  @Column({ type: 'varchar', length: 45, nullable: true })
  ipAddress: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  userAgent: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  requestId: string | null; // For tracing requests

  // ═══════════════════════════════════════════════════════════════
  // TIMESTAMPS
  // ═══════════════════════════════════════════════════════════════

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  // Legacy field alias
  @Column({ type: 'timestamp', nullable: true })
  timestamp: Date;

  // ═══════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════

  getOldValueParsed(): Record<string, any> | null {
    try {
      return this.oldValue ? JSON.parse(this.oldValue) : null;
    } catch {
      return null;
    }
  }

  getNewValueParsed(): Record<string, any> | null {
    try {
      return this.newValue ? JSON.parse(this.newValue) : null;
    } catch {
      return null;
    }
  }

  getMetadataParsed(): Record<string, any> | null {
    try {
      return this.metadata ? JSON.parse(this.metadata) : null;
    } catch {
      return null;
    }
  }
}

// Keep legacy export for backwards compatibility
export const AuditLog = AuditLogs;
