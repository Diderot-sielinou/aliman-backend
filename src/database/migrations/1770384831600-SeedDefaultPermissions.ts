
import { MigrationInterface, QueryRunner } from 'typeorm';
import { Permission } from '../../entities/permission.entity';

// Définir une liste claire des permissions
const defaultPermissions = [
  // ---------------------------------------------------------
  // Category: Dashboard & Reports
  // ---------------------------------------------------------
  {
    key: 'access_store_dashboard',
    label: 'Access the store dashboard',
    category: 'Dashboard & Reports',
  },
  {
    key: 'view_financial_reports',
    label: 'View financial reports (Revenue, Profit)',
    category: 'Dashboard & Reports',
  },
  { 
    key: 'view_stock_reports', 
    label: 'View stock reports', 
    category: 'Dashboard & Reports' 
  },
  { 
    key: 'view_audit_logs', 
    label: 'View audit logs', 
    category: 'Dashboard & Reports' 
  },
  // NEW: Voir les marges et bénéfices (souvent caché aux employés)
  { 
    key: 'view_profit_margins', 
    label: 'View profit margins and cost prices', 
    category: 'Dashboard & Reports' 
  },

  // ---------------------------------------------------------
  // Category: Sales & Cash Registers
  // ---------------------------------------------------------
  { key: 'create_sale', label: 'Make new sales', category: 'Sales & Cash Registers' },
  { key: 'view_sales', label: 'View sales history', category: 'Sales & Cash Registers' },
  
  // NEW: Droit de supprimer une vente (Admin seulement en général)
  { 
    key: 'delete_sale', 
    label: 'Delete a completed sale', 
    category: 'Sales & Cash Registers' 
  },
  
  // NEW: Droit d'appliquer une remise manuelle sur une ligne ou le total
  { 
    key: 'apply_discounts', 
    label: 'Apply discounts to sales', 
    category: 'Sales & Cash Registers' 
  },

  { key: 'process_returns', label: 'Handle customer returns', category: 'Sales & Cash Registers' },
  {
    key: 'manage_cash_registers',
    label: 'Manage cash registers (Create/Edit)',
    category: 'Sales & Cash Registers',
  },
  {
    key: 'open_cash_register_session',
    label: 'Open a cash register session',
    category: 'Sales & Cash Registers',
  },
  {
    key: 'close_cash_register_session',
    label: 'Close a cash register session',
    category: 'Sales & Cash Registers',
  },
  {
    key: 'view_cash_register_sessions',
    label: 'View cash register sessions history',
    category: 'Sales & Cash Registers',
  },
  {
    key: 'manage_cash_movements',
    label: 'Record cash deposits/withdrawals',
    category: 'Sales & Cash Registers',
  },
  {
    key: 'manage_payment_methods',
    label: 'Manage payment methods',
    category: 'Sales & Cash Registers',
  },

  // ---------------------------------------------------------
  // Category: Products & Inventory
  // ---------------------------------------------------------
  {
    key: 'manage_products',
    label: 'Create, update products',
    category: 'Products & Inventory',
  },
  {
    key: 'delete_products', // Séparé de manage pour plus de sécurité
    label: 'Delete products',
    category: 'Products & Inventory',
  },
  {
    key: 'manage_categories',
    label: 'Manage product categories',
    category: 'Products & Inventory',
  },
  { key: 'view_inventory', label: 'View inventory levels', category: 'Products & Inventory' },
  
  // NEW: Voir le prix d'achat dans la fiche produit (souvent caché aux vendeurs)
  { 
    key: 'view_product_cost_price', 
    label: 'View product cost price', 
    category: 'Products & Inventory' 
  },

  {
    key: 'manage_inventory_movements',
    label: 'Record inventory movements',
    category: 'Products & Inventory',
  },
  {
    key: 'create_inventory_adjustment',
    label: 'Make stock adjustments (Loss/Gain)',
    category: 'Products & Inventory',
  },
  {
    key: 'view_damaged_expired_reports',
    label: 'View damaged/expired product reports',
    category: 'Products & Inventory',
  },
  {
    key: 'create_damaged_expired_report',
    label: 'Create damaged/expired product report',
    category: 'Products & Inventory',
  },
  {
    key: 'approve_damaged_expired_report',
    label: 'Approve damaged/expired product reports',
    category: 'Products & Inventory',
  },

  // ---------------------------------------------------------
  // Category: Users & Roles
  // ---------------------------------------------------------
  { key: 'manage_users', label: 'Manage users (edit, suspend)', category: 'Users & Roles' },
  { key: 'manage_roles', label: 'Manage roles and permissions', category: 'Users & Roles' },
  { key: 'invite_users', label: 'Invite new users to the store', category: 'Users & Roles' },

  // ---------------------------------------------------------
  // Category: Suppliers & Orders
  // ---------------------------------------------------------
  { key: 'manage_suppliers', label: 'Manage suppliers list', category: 'Suppliers & Orders' },
  { key: 'create_supplier_order', label: 'Create supplier orders', category: 'Suppliers & Orders' },
  
  // NEW: Valider une commande avant envoi (Workflow d'achat)
  { 
    key: 'approve_supplier_order', 
    label: 'Approve supplier orders', 
    category: 'Suppliers & Orders' 
  },
  
  { key: 'view_supplier_orders', label: 'View supplier orders', category: 'Suppliers & Orders' },
  {
    key: 'receive_supplier_order',
    label: 'Receive supplier orders (Stock In)',
    category: 'Suppliers & Orders',
  },

  // ---------------------------------------------------------
  // Category: Expenses
  // ---------------------------------------------------------
  { key: 'manage_expenses', label: 'Record and manage expenses', category: 'Expenses' },
  { key: 'view_expenses', label: 'View expenses history', category: 'Expenses' },

  // ---------------------------------------------------------
  // Category: Store Settings
  // ---------------------------------------------------------
  { key: 'manage_store_settings', label: 'Manage general store settings', category: 'Store Settings' },
  { key: 'customize_receipts', label: 'Customize sales receipts', category: 'Store Settings' },
  // NEW: Gérer les taxes
  { key: 'manage_taxes', label: 'Manage tax rules', category: 'Store Settings' },
];

export class SeedDefaultPermissions1770384831600 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasTable = await queryRunner.hasTable('permissions');
    if (!hasTable) {
      console.log("Skipping permissions seed: table doesn't exist.");
      return;
    }

    const permissionRepository = queryRunner.manager.getRepository(Permission);

    for (const permData of defaultPermissions) {
      const existingPermission = await permissionRepository.findOne({
        where: { key: permData.key },
      });

      if (!existingPermission) {
        const newPermission = permissionRepository.create(permData);
        await permissionRepository.save(newPermission);
        console.log(`[Migration] Permission '${permData.key}' added.`);
      } else {
        // Mise à jour intelligente : on met à jour la catégorie et le label si changés
        if (
          existingPermission.label !== permData.label ||
          existingPermission.category !== permData.category
        ) {
          existingPermission.label = permData.label;
          existingPermission.category = permData.category;
          await permissionRepository.save(existingPermission);
          console.log(`[Migration] Permission '${permData.key}' updated.`);
        }
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const permissionRepository = queryRunner.manager.getRepository(Permission);
    // On ne supprime que celles qu'on a définies ici pour ne pas toucher aux customs
    for (const permData of defaultPermissions) {
      await permissionRepository.delete({ key: permData.key });
      console.log(`[Migration] Permission '${permData.key}' removed.`);
    }
  }
}