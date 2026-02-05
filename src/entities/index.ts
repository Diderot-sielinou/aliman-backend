import { Supplier } from './supplier.entity';
// Core User & Store Entities
export * from './User.entity';
export * from './store.entity';
export * from './store-user.entity';
export * from './role.entity';
export * from './permission.entity';

// Product & Inventory
export * from './product.entity';
export * from './category.entity';
export * from './inventory-movement.entity';
export * from './inventory-movement-item.entity';

// Sales & Payments
export * from './sale.entity';
export * from './sale-item.entity';
export * from './payment.entity';
export * from './payment-method.entity';
export * from './sale-receipt.entity';

// Cash Management
export * from './cash-register.entity';
export * from './cash-register-session.entity';
export * from './cash-movement.entity';

// Supplier Management (Enhanced)
export * from './supplier.entity';
export * from './store-supplier-link.entity';
export * from './product-supplier.entity';

// Purchase Orders
export * from './purchase-order.entity';
export * from './purchase-order-item.entity';

// Returns & Reporting
export * from './customer-return.entity';
export * from './customer-return-item.entity';
export * from './damaged-or-expired-report.entity';
export * from './damaged-or-expired-item.entity';
export * from './expenses.entity';

// Store Configuration
export * from './store-setting.entity';
export * from './invitation.entity';

// Audit & Security
export * from './audit-logs.entity';
export * from './user-refresh-token.entity';

// Legacy supplier entities (for backwards compatibility)
export * from './supplier.entity';


// Re-export enhanced Supplier as default
// export { Supplier } from './supplier.entity';
