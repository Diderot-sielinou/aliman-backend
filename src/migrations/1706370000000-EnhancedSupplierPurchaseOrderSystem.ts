import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnhancedSupplierPurchaseOrderSystem1706370000000 implements MigrationInterface {
  name = 'EnhancedSupplierPurchaseOrderSystem1706370000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ═══════════════════════════════════════════════════════════════
    // STEP 1: Create Enum Types
    // ═══════════════════════════════════════════════════════════════
    
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE supplier_type_enum AS ENUM ('registered', 'linked_only');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE supplier_verification_status_enum AS ENUM ('pending', 'verified', 'rejected', 'suspended');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE payment_terms_enum AS ENUM ('cash', '7_days', '15_days', '30_days', '60_days', 'custom');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE link_type_enum AS ENUM ('store_invited', 'supplier_requested', 'mutual_connection');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE link_status_enum AS ENUM ('pending', 'active', 'suspended', 'terminated');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE purchase_order_status_enum AS ENUM ('draft', 'pending', 'confirmed', 'preparing', 'in_transit', 'delivered', 'completed', 'partial', 'cancelled', 'disputed');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE purchase_order_type_enum AS ENUM ('manual', 'auto_reorder', 'suggested', 'recurring');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE payment_status_enum AS ENUM ('pending', 'partial', 'paid', 'overdue', 'refunded', 'disputed');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE item_reception_status_enum AS ENUM ('pending', 'received', 'partial', 'not_received', 'damaged', 'wrong_item');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE order_item_reason_enum AS ENUM ('manual', 'low_stock', 'below_reorder_point', 'out_of_stock', 'seasonal', 'promotion', 'new_product');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // ═══════════════════════════════════════════════════════════════
    // STEP 2: Alter Existing Suppliers Table
    // ═══════════════════════════════════════════════════════════════
    
    // Add new columns to suppliers table (keeping backwards compatibility)
    await queryRunner.query(`
      ALTER TABLE suppliers
      ADD COLUMN IF NOT EXISTS type supplier_type_enum DEFAULT 'linked_only',
      ADD COLUMN IF NOT EXISTS verification_status supplier_verification_status_enum DEFAULT 'pending',
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
      ADD COLUMN IF NOT EXISTS business_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS trading_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS rccm VARCHAR(100),
      ADD COLUMN IF NOT EXISTS nif VARCHAR(50),
      ADD COLUMN IF NOT EXISTS description TEXT,
      ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500),
      ADD COLUMN IF NOT EXISTS alternate_phone VARCHAR(30),
      ADD COLUMN IF NOT EXISTS website VARCHAR(255),
      ADD COLUMN IF NOT EXISTS whatsapp_number VARCHAR(255),
      ADD COLUMN IF NOT EXISTS country VARCHAR(100),
      ADD COLUMN IF NOT EXISTS region VARCHAR(100),
      ADD COLUMN IF NOT EXISTS city VARCHAR(100),
      ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(100),
      ADD COLUMN IF NOT EXISTS detailed_address TEXT,
      ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 7),
      ADD COLUMN IF NOT EXISTS longitude DECIMAL(10, 7),
      ADD COLUMN IF NOT EXISTS username VARCHAR(100),
      ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255),
      ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP,
      ADD COLUMN IF NOT EXISTS password_reset_token VARCHAR(255),
      ADD COLUMN IF NOT EXISTS password_reset_expires TIMESTAMP,
      ADD COLUMN IF NOT EXISTS categories TEXT,
      ADD COLUMN IF NOT EXISTS delivery_zones TEXT,
      ADD COLUMN IF NOT EXISTS minimum_order_amount DECIMAL(12, 2),
      ADD COLUMN IF NOT EXISTS default_payment_terms payment_terms_enum DEFAULT 'cash',
      ADD COLUMN IF NOT EXISTS custom_payment_days INTEGER,
      ADD COLUMN IF NOT EXISTS default_delivery_cost DECIMAL(12, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS free_delivery_threshold DECIMAL(12, 2),
      ADD COLUMN IF NOT EXISTS default_lead_time_days INTEGER DEFAULT 3,
      ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100),
      ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(50),
      ADD COLUMN IF NOT EXISTS bank_account_name VARCHAR(100),
      ADD COLUMN IF NOT EXISTS mobile_money_number VARCHAR(50),
      ADD COLUMN IF NOT EXISTS mobile_money_provider VARCHAR(50),
      ADD COLUMN IF NOT EXISTS total_stores_served INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS total_orders INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS total_revenue DECIMAL(15, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS average_rating DECIMAL(3, 2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS total_ratings INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS created_by_store_id INTEGER,
      ADD COLUMN IF NOT EXISTS invitation_token VARCHAR(255),
      ADD COLUMN IF NOT EXISTS invitation_sent_at TIMESTAMP
    `);

    // Copy existing name to business_name for migration
    await queryRunner.query(`
      UPDATE suppliers SET business_name = name WHERE business_name IS NULL
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_suppliers_business_name ON suppliers(business_name);
      CREATE INDEX IF NOT EXISTS idx_suppliers_email ON suppliers(email);
      CREATE INDEX IF NOT EXISTS idx_suppliers_phone ON suppliers(phone);
      CREATE INDEX IF NOT EXISTS idx_suppliers_city ON suppliers(city);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_suppliers_username ON suppliers(username) WHERE username IS NOT NULL;
    `);

    // ═══════════════════════════════════════════════════════════════
    // STEP 3: Create Store-Supplier Link Table
    // ═══════════════════════════════════════════════════════════════
    
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS store_supplier_links (
        id SERIAL PRIMARY KEY,
        store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
        supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
        link_type link_type_enum DEFAULT 'store_invited',
        status link_status_enum DEFAULT 'active',
        status_reason TEXT,
        
        -- Custom terms
        custom_payment_terms VARCHAR(50),
        discount_percent DECIMAL(5, 2),
        custom_minimum_order_amount DECIMAL(12, 2),
        custom_delivery_cost DECIMAL(12, 2),
        custom_free_delivery_threshold DECIMAL(12, 2),
        custom_lead_time_days INTEGER,
        credit_limit_amount INTEGER,
        
        -- Permissions
        auto_reorder_enabled BOOLEAN DEFAULT false,
        share_inventory_data BOOLEAN DEFAULT false,
        receive_promotions BOOLEAN DEFAULT true,
        is_primary_supplier BOOLEAN DEFAULT true,
        priority INTEGER DEFAULT 1,
        
        -- Statistics
        total_orders INTEGER DEFAULT 0,
        total_spent DECIMAL(15, 2) DEFAULT 0,
        outstanding_balance DECIMAL(15, 2) DEFAULT 0,
        average_order_value DECIMAL(12, 2) DEFAULT 0,
        last_order_date TIMESTAMP,
        store_rating DECIMAL(3, 2),
        store_review TEXT,
        
        -- Contact
        primary_contact_name VARCHAR(100),
        primary_contact_phone VARCHAR(30),
        primary_contact_email VARCHAR(150),
        
        -- Notes
        private_notes TEXT,
        tags TEXT,
        
        -- Metadata
        created_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        updated_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        
        UNIQUE(store_id, supplier_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_store_supplier_links_store ON store_supplier_links(store_id);
      CREATE INDEX IF NOT EXISTS idx_store_supplier_links_supplier ON store_supplier_links(supplier_id);
      CREATE INDEX IF NOT EXISTS idx_store_supplier_links_status ON store_supplier_links(status);
    `);

    // ═══════════════════════════════════════════════════════════════
    // STEP 4: Create Product-Supplier Link Table
    // ═══════════════════════════════════════════════════════════════
    
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS product_suppliers (
        id SERIAL PRIMARY KEY,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
        store_id INTEGER NOT NULL,
        
        -- Pricing
        purchase_price DECIMAL(12, 2) NOT NULL,
        currency VARCHAR(10) DEFAULT 'XAF',
        minimum_order_quantity INTEGER DEFAULT 1,
        order_increments INTEGER,
        lead_time_days INTEGER DEFAULT 3,
        bulk_discount_percent DECIMAL(5, 2),
        bulk_discount_threshold INTEGER,
        
        -- Priority
        is_primary BOOLEAN DEFAULT false,
        priority INTEGER DEFAULT 1,
        is_active BOOLEAN DEFAULT true,
        is_available BOOLEAN DEFAULT true,
        unavailability_reason TEXT,
        expected_availability_date TIMESTAMP,
        
        -- Supplier product info
        supplier_sku VARCHAR(100),
        supplier_product_name VARCHAR(255),
        supplier_barcode VARCHAR(13),
        supplier_unit VARCHAR(50),
        units_per_supplier_unit INTEGER,
        
        -- Purchase history
        last_purchase_date TIMESTAMP,
        last_purchase_price DECIMAL(12, 2),
        last_purchase_quantity INTEGER,
        total_quantity_purchased INTEGER DEFAULT 0,
        total_amount_spent DECIMAL(15, 2) DEFAULT 0,
        total_orders INTEGER DEFAULT 0,
        
        -- Price tracking
        lowest_price DECIMAL(12, 2),
        lowest_price_date TIMESTAMP,
        highest_price DECIMAL(12, 2),
        highest_price_date TIMESTAMP,
        average_price DECIMAL(12, 2),
        price_last_updated TIMESTAMP,
        
        -- Quality
        quality_rating DECIMAL(3, 2),
        on_time_delivery_rate DECIMAL(5, 2),
        defect_rate DECIMAL(5, 2),
        delivery_issues_count INTEGER DEFAULT 0,
        quality_issues_count INTEGER DEFAULT 0,
        
        -- Notes
        notes TEXT,
        ordering_instructions TEXT,
        
        -- Metadata
        created_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        updated_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        
        UNIQUE(product_id, supplier_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_product_suppliers_product ON product_suppliers(product_id);
      CREATE INDEX IF NOT EXISTS idx_product_suppliers_supplier ON product_suppliers(supplier_id);
      CREATE INDEX IF NOT EXISTS idx_product_suppliers_store ON product_suppliers(store_id);
    `);

    // ═══════════════════════════════════════════════════════════════
    // STEP 5: Create Purchase Orders Table
    // ═══════════════════════════════════════════════════════════════
    
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS purchase_orders (
        id SERIAL PRIMARY KEY,
        order_number VARCHAR(50) NOT NULL UNIQUE,
        order_type purchase_order_type_enum DEFAULT 'manual',
        
        -- Relationships
        store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
        supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
        supplier_name VARCHAR(255),
        supplier_phone VARCHAR(30),
        supplier_email VARCHAR(150),
        
        -- Status
        status purchase_order_status_enum DEFAULT 'draft',
        status_note TEXT,
        status_updated_at TIMESTAMP,
        
        -- Financial
        subtotal DECIMAL(15, 2) DEFAULT 0,
        delivery_cost DECIMAL(12, 2) DEFAULT 0,
        tax_amount DECIMAL(12, 2) DEFAULT 0,
        discount_percent DECIMAL(5, 2) DEFAULT 0,
        discount_amount DECIMAL(12, 2) DEFAULT 0,
        total_amount DECIMAL(15, 2) DEFAULT 0,
        currency VARCHAR(10) DEFAULT 'XAF',
        
        -- Payment
        payment_status payment_status_enum DEFAULT 'pending',
        payment_terms VARCHAR(50),
        payment_method VARCHAR(50),
        payment_due_date TIMESTAMP,
        amount_paid DECIMAL(15, 2) DEFAULT 0,
        last_payment_date TIMESTAMP,
        payment_reference VARCHAR(100),
        
        -- Delivery
        expected_delivery_date TIMESTAMP,
        actual_delivery_date TIMESTAMP,
        delivery_address TEXT,
        delivery_instructions TEXT,
        courier_name VARCHAR(100),
        courier_phone VARCHAR(30),
        vehicle_type VARCHAR(50),
        vehicle_plate VARCHAR(50),
        estimated_departure_time TIMESTAMP,
        actual_departure_time TIMESTAMP,
        estimated_arrival_time TIMESTAMP,
        tracking_notes TEXT,
        
        -- Reception
        received_at TIMESTAMP,
        received_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        received_by_name VARCHAR(100),
        reception_condition VARCHAR(50),
        reception_notes TEXT,
        reception_photos TEXT,
        digital_signature TEXT,
        has_discrepancies BOOLEAN DEFAULT false,
        discrepancy_details TEXT,
        
        -- Auto-reorder
        is_auto_generated BOOLEAN DEFAULT false,
        auto_approve_at TIMESTAMP,
        auto_reorder_reason TEXT,
        
        -- Notes
        store_notes TEXT,
        supplier_notes TEXT,
        internal_notes TEXT,
        urgency_level VARCHAR(50),
        
        -- Workflow
        created_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        sent_at TIMESTAMP,
        sent_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        confirmed_at TIMESTAMP,
        confirmed_by_supplier VARCHAR(100),
        cancelled_at TIMESTAMP,
        cancelled_by_id INTEGER REFERENCES store_users(id) ON DELETE SET NULL,
        cancellation_reason TEXT,
        
        -- Metadata
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_purchase_orders_store ON purchase_orders(store_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier ON purchase_orders(supplier_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);
      CREATE INDEX IF NOT EXISTS idx_purchase_orders_order_number ON purchase_orders(order_number);
    `);

    // ═══════════════════════════════════════════════════════════════
    // STEP 6: Create Purchase Order Items Table
    // ═══════════════════════════════════════════════════════════════
    
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS purchase_order_items (
        id SERIAL PRIMARY KEY,
        purchase_order_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
        product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
        
        -- Product info (denormalized)
        product_name VARCHAR(255) NOT NULL,
        product_sku VARCHAR(100),
        product_barcode VARCHAR(13),
        unit VARCHAR(50),
        
        -- Order details
        quantity_ordered INTEGER NOT NULL,
        unit_price DECIMAL(12, 2) NOT NULL,
        total_price DECIMAL(15, 2) NOT NULL,
        order_reason order_item_reason_enum DEFAULT 'manual',
        stock_at_order_time INTEGER,
        reorder_point INTEGER,
        
        -- Reception
        reception_status item_reception_status_enum DEFAULT 'pending',
        quantity_received INTEGER,
        quantity_accepted INTEGER,
        quantity_rejected INTEGER,
        quantity_damaged INTEGER,
        quantity_missing INTEGER,
        condition VARCHAR(50),
        reception_notes TEXT,
        reception_photos TEXT,
        received_at TIMESTAMP,
        
        -- Batch tracking
        batch_number VARCHAR(100),
        lot_number VARCHAR(100),
        manufacturing_date DATE,
        expiry_date DATE,
        
        -- Price adjustments
        discount_percent DECIMAL(5, 2) DEFAULT 0,
        discount_amount DECIMAL(12, 2) DEFAULT 0,
        tax_amount DECIMAL(12, 2) DEFAULT 0,
        final_total DECIMAL(15, 2),
        
        -- Notes
        notes TEXT,
        supplier_notes TEXT,
        
        -- Metadata
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_purchase_order_items_order ON purchase_order_items(purchase_order_id);
      CREATE INDEX IF NOT EXISTS idx_purchase_order_items_product ON purchase_order_items(product_id);
    `);

    // ═══════════════════════════════════════════════════════════════
    // STEP 7: Add low_stock_threshold to products if not exists
    // ═══════════════════════════════════════════════════════════════
    
    await queryRunner.query(`
      ALTER TABLE products
      ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER DEFAULT 10,
      ADD COLUMN IF NOT EXISTS reorder_point INTEGER DEFAULT 15,
      ADD COLUMN IF NOT EXISTS cost_price DECIMAL(12, 2)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop tables in reverse order
    await queryRunner.query(`DROP TABLE IF EXISTS purchase_order_items CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS purchase_orders CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS product_suppliers CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS store_supplier_links CASCADE`);
    
    // Drop enum types
    await queryRunner.query(`DROP TYPE IF EXISTS order_item_reason_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS item_reception_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS payment_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS purchase_order_type_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS purchase_order_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS link_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS link_type_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS payment_terms_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS supplier_verification_status_enum`);
    await queryRunner.query(`DROP TYPE IF EXISTS supplier_type_enum`);
    
    // Remove added columns from suppliers (keeping original columns)
    // Note: Not removing columns added to suppliers to preserve data
  }
}
