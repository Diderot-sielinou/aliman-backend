# Alimana POS Backend - Project Structure

## Overview

Alimana POS is a comprehensive Point of Sale system built with NestJS, designed for retail stores in Cameroon and Africa. The system supports multi-tenancy, supplier management, purchase orders, and full retail operations.

## Technology Stack

- **Framework**: NestJS 11.1.6
- **Language**: TypeScript 5.9.2
- **Database**: PostgreSQL with TypeORM 0.3.25
- **Authentication**: JWT + Passport (Local, Google OAuth)
- **Validation**: class-validator, class-transformer
- **File Storage**: Cloudinary
- **Email**: SendGrid
- **PDF Generation**: PDFKit, pdf-lib
- **Request Context**: nestjs-cls (AsyncLocalStorage)
- **Rate Limiting**: @nestjs/throttler

## Project Structure

```
src/
├── app.module.ts                   # Root application module
├── app.controller.ts               # Health check endpoints
├── app.service.ts                  # App-level services
├── main.ts                         # Application bootstrap
│
├── config/                         # Configuration
│   ├── config.module.ts
│   ├── config.service.ts
│   └── config.validation.ts        # Environment validation
│
├── entities/                       # TypeORM Entities (28 total)
│   ├── user.entity.ts              # Base user
│   ├── store.entity.ts             # Store/business
│   ├── store-user.entity.ts        # User-store-role junction
│   ├── product.entity.ts           # Product catalog
│   ├── category.entity.ts          # Product categories
│   ├── sale.entity.ts              # Sales transactions
│   ├── sale-item.entity.ts         # Sale line items
│   ├── payment.entity.ts           # Payment records
│   ├── payment-method.entity.ts    # Payment method types
│   ├── cash-register.entity.ts     # Cash registers
│   ├── cash-register-session.entity.ts  # Shift sessions
│   ├── cash-movement.entity.ts     # Cash in/out movements
│   ├── inventory-movement.entity.ts # Stock tracking
│   ├── role.entity.ts              # User roles
│   ├── permission.entity.ts        # Access permissions
│   │
│   ├── # SUPPLIER MANAGEMENT (NEW)
│   ├── supplier.entity.new.ts      # Enhanced supplier entity
│   ├── store-supplier-link.entity.ts    # Store-supplier relationship
│   ├── product-supplier.entity.ts  # Product-supplier pricing
│   ├── purchase-order.entity.ts    # Purchase orders
│   ├── purchase-order-item.entity.ts   # PO line items
│   │
│   ├── customer-return.entity.ts   # Returns
│   ├── customer-return-item.entity.ts
│   ├── damaged-or-expired-report.entity.ts
│   ├── expenses.entity.ts          # Business expenses
│   ├── invitation.entity.ts        # Staff invitations
│   ├── store-setting.entity.ts     # Store configuration
│   ├── audit-logs.entity.ts        # Audit trail
│   ├── user-refresh-token.entity.ts # Token management
│   └── receipt.entity.ts           # Receipt records
│
├── modules/                        # Feature Modules
│   │
│   ├── auth/                       # Authentication & Authorization
│   │   ├── auth.module.ts
│   │   ├── auth.service.ts         # Login, register, tokens
│   │   ├── auth.controller.ts
│   │   ├── strategies/
│   │   │   ├── jwt.strategy.ts
│   │   │   ├── local.strategy.ts
│   │   │   └── google.strategy.ts
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── store-jwt.guard.ts  # Store-scoped auth
│   │   │   └── permissions.guard.ts # RBAC
│   │   ├── decorators/
│   │   │   └── permissions.decorator.ts
│   │   └── dto/
│   │
│   ├── store/                      # Store Management
│   │   ├── store.module.ts
│   │   ├── store.service.ts
│   │   └── store.controller.ts
│   │
│   ├── products/                   # Product Management
│   │   ├── products.module.ts
│   │   ├── products.service.ts     # CRUD, barcode generation
│   │   ├── products.controller.ts
│   │   └── dto/
│   │
│   ├── category/                   # Categories
│   │   ├── category.module.ts
│   │   ├── category.service.ts
│   │   └── category.controller.ts
│   │
│   ├── sales/                      # Sales Processing
│   │   ├── sales.module.ts
│   │   ├── sales.service.ts        # Transaction handling
│   │   ├── sales.controller.ts
│   │   └── dto/
│   │
│   ├── cash-register/              # Cash Register Management
│   │   ├── cash-register.module.ts
│   │   ├── cash-register.service.ts
│   │   └── cash-register.controller.ts
│   │
│   ├── cash-register-sessions/     # Shift Sessions
│   │   ├── cash-register-sessions.module.ts
│   │   ├── cash-register-sessions.service.ts
│   │   └── cash-register-sessions.controller.ts
│   │
│   ├── cash-movement/              # Cash Movements
│   │   ├── cash-movement.module.ts
│   │   ├── cash-movement.service.ts
│   │   └── cash-movement.controller.ts
│   │
│   ├── payment-method/             # Payment Methods
│   │   ├── payment-method.module.ts
│   │   ├── payment-method.service.ts
│   │   └── payment-method.controller.ts
│   │
│   ├── analytics/                  # Business Analytics
│   │   ├── analytics.module.ts
│   │   ├── analytics.service.ts    # Revenue, sales, trends
│   │   └── analytics.controller.ts
│   │
│   ├── reports/                    # Report Generation
│   │   ├── reports.module.ts
│   │   ├── reports.service.ts
│   │   └── reports.controller.ts
│   │
│   ├── payment-analytics/          # Payment Analysis
│   │   └── ...
│   │
│   ├── roles/                      # Role Management
│   │   ├── roles.module.ts
│   │   ├── roles.service.ts
│   │   └── roles.controller.ts
│   │
│   ├── permissions/                # Permission Management
│   │   └── ...
│   │
│   ├── invitation/                 # Staff Invitations
│   │   └── ...
│   │
│   ├── store-setting/              # Store Settings
│   │   └── ...
│   │
│   ├── # SUPPLIER MODULE (NEW)
│   ├── supplier/
│   │   ├── supplier.module.ts
│   │   ├── supplier.service.ts     # Full supplier management
│   │   ├── supplier.controller.ts  # 3 controllers
│   │   │   ├── StoreSupplierController    # /stores/:storeId/suppliers
│   │   │   ├── ProductSupplierController  # /stores/:storeId/product-suppliers
│   │   │   └── PublicSupplierController   # /suppliers (public)
│   │   └── dto/
│   │       └── supplier.dto.ts
│   │
│   └── # PURCHASE ORDERS MODULE (NEW)
│   └── purchase-orders/
│       ├── purchase-order.module.ts
│       ├── purchase-order.service.ts   # Full PO workflow
│       ├── purchase-order.controller.ts
│       │   ├── StorePurchaseOrderController  # /stores/:storeId/purchase-orders
│       │   └── SupplierPurchaseOrderController # /supplier/purchase-orders
│       └── dto/
│           └── purchase-order.dto.ts
│
├── common/                         # Shared Infrastructure
│   │
│   ├── guards/                     # Custom Guards
│   │   ├── index.ts
│   │   └── store-access.guard.ts   # Store access validation (NEW)
│   │
│   ├── security/                   # Security Configuration
│   │   ├── index.ts
│   │   ├── security.module.ts      # Rate limiting, Throttler
│   │   ├── security.config.ts      # Security constants (NEW)
│   │   └── rate-limit.module.ts    # Rate limit config (NEW)
│   │
│   ├── audit/                      # Audit Logging
│   │   ├── audit.module.ts
│   │   ├── audit.service.ts        # Base audit service
│   │   └── audit-log.service.ts    # Enhanced audit service (NEW)
│   │
│   ├── context/                    # Request Context
│   │   └── request-context/
│   │       ├── request-context.module.ts
│   │       └── request-context.service.ts  # AsyncLocalStorage
│   │
│   ├── filters/                    # Exception Filters
│   │   └── all-exceptions.filter.ts
│   │
│   ├── interceptors/               # HTTP Interceptors
│   │   └── http-logging.interceptor.ts
│   │
│   ├── middleware/                 # Middleware
│   │   └── payload-context.middleware.ts
│   │
│   ├── errors/                     # Error Handling
│   │   └── error-codes.enum.ts     # Centralized error codes
│   │
│   ├── email/                      # Email Service
│   │   ├── email.module.ts
│   │   └── email.service.ts        # SendGrid integration
│   │
│   └── cloudinary/                 # File Storage
│       ├── cloudinary.module.ts
│       └── cloudinary.service.ts
│
├── my-logger/                      # Custom Logger
│   ├── my-logger.module.ts
│   └── my-logger.service.ts
│
└── migrations/                     # Database Migrations
    └── 1706370000000-EnhancedSupplierPurchaseOrderSystem.ts (NEW)
```

## API Endpoints Overview

### Authentication (`/api/auth`)
- `POST /register` - User registration
- `POST /login` - User login
- `POST /logout` - User logout
- `POST /refresh` - Token refresh
- `POST /google` - Google OAuth
- `GET /select-store/:storeId` - Store selection
- `POST /forgot-password` - Password reset request
- `POST /reset-password` - Password reset

### Stores (`/api/stores`)
- `GET /` - List user's stores
- `POST /` - Create store
- `GET /:storeId` - Get store details
- `PUT /:storeId` - Update store
- `DELETE /:storeId` - Delete store

### Products (`/api/stores/:storeId/products`)
- `GET /` - List products
- `POST /` - Create product
- `GET /:productId` - Get product
- `PUT /:productId` - Update product
- `DELETE /:productId` - Delete product
- `PATCH /:productId/stock` - Adjust stock

### Sales (`/api/stores/:storeId/sales`)
- `GET /` - List sales
- `POST /` - Create sale
- `GET /:saleId` - Get sale details
- `GET /:saleId/receipt` - Get receipt

### Suppliers (`/api/stores/:storeId/suppliers`) - NEW
- `GET /` - List linked suppliers
- `GET /search` - Search all suppliers
- `POST /` - Create linked supplier
- `GET /:supplierId` - Get supplier details
- `PUT /:supplierId` - Update supplier
- `PUT /:supplierId/link` - Update link settings
- `POST /:supplierId/rate` - Rate supplier
- `DELETE /:supplierId` - Unlink supplier

### Product-Suppliers (`/api/stores/:storeId/product-suppliers`) - NEW
- `POST /` - Link product to supplier
- `GET /product/:productId` - Get product's suppliers
- `PUT /:linkId` - Update link
- `DELETE /:linkId` - Remove link

### Purchase Orders (`/api/stores/:storeId/purchase-orders`) - NEW
- `GET /` - List orders
- `GET /stats/summary` - Order statistics
- `POST /` - Create order
- `GET /:orderId` - Get order details
- `PUT /:orderId` - Update order
- `POST /:orderId/send` - Send to supplier
- `POST /:orderId/receive` - Receive order
- `POST /:orderId/payments` - Record payment
- `POST /:orderId/cancel` - Cancel order

### Supplier Portal (`/api/supplier/purchase-orders`) - NEW
- `PUT /:orderId/confirm` - Confirm order
- `PUT /:orderId/transport` - Update transport info
- `POST /:orderId/dispatch` - Mark in transit
- `POST /:orderId/preparing` - Mark preparing

### Analytics (`/api/stores/:storeId/analytics`)
- `GET /summary` - Dashboard summary
- `GET /sales-overview` - Sales trends
- `GET /product-performance` - Product analysis
- `GET /top-products` - Best sellers

## Key Features

### Multi-Tenancy
- Store-based data isolation
- User can belong to multiple stores
- Role-based access per store
- Request-scoped context via AsyncLocalStorage

### RBAC (Role-Based Access Control)
- Permission-based guards
- Custom roles per store
- Granular permissions (CRUD per entity)
- Store owner vs employee permissions

### Supplier Management (NEW)
- Two supplier types: Registered (with account) / Linked (store-managed)
- Store-supplier relationship with custom terms
- Product-supplier pricing with priority
- Supplier ratings and statistics

### Purchase Order Workflow (NEW)
- Full lifecycle: Draft → Pending → Confirmed → In Transit → Delivered → Completed
- Multi-item orders with pricing
- Payment tracking with terms
- Reception with verification
- Auto-reorder suggestions (future)

### Security
- JWT authentication with refresh tokens
- Rate limiting (100 req/min default)
- Helmet security headers
- Password hashing with bcrypt
- CORS configuration

### Audit Logging
- Comprehensive action tracking
- Entity change history
- User activity logs
- IP and user agent tracking

## Environment Variables

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=secret
DB_NAME=alimana

# JWT
JWT_SECRET=your-secret-key
JWT_REFRESH_SECRET=your-refresh-secret
JWT_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d

# External Services
SENDGRID_API_KEY=your-sendgrid-key
CLOUDINARY_CLOUD_NAME=your-cloud
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-secret
GOOGLE_CLIENT_ID=your-google-id
GOOGLE_CLIENT_SECRET=your-google-secret

# Rate Limiting
THROTTLE_LIMIT=100
THROTTLE_AUTH_LIMIT=5

# Server
PORT=3000
NODE_ENV=development
```

## Database Schema

See migration file: `1706370000000-EnhancedSupplierPurchaseOrderSystem.ts`

Key relationships:
- User → StoreUser → Store (many-to-many with role)
- Store → Product (one-to-many)
- Store → Supplier via StoreSupplierLink (many-to-many)
- Product → Supplier via ProductSupplier (many-to-many with pricing)
- Store → PurchaseOrder → Supplier
- PurchaseOrder → PurchaseOrderItem → Product

## Running the Application

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod

# Migrations
npm run migration:generate
npm run migration:run
npm run migration:revert
```

## Version

- API Version: 1.0
- Last Updated: January 2026
