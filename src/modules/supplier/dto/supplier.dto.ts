import { Type } from 'class-transformer';
import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsNumber,
  IsBoolean,
  IsArray,
  Min,
  MaxLength,
  IsInt,
  ValidateNested,
} from 'class-validator';
import { SupplierType, PaymentTerms } from '../../entities/supplier.entity.new';

// ═══════════════════════════════════════════════════════════════
// CREATE SUPPLIER DTOs
// ═══════════════════════════════════════════════════════════════

/**
 * DTO for creating a linked-only supplier (added by store)
 */
export class CreateLinkedSupplierDto {
  @IsString()
  @MaxLength(255)
  businessName: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tradingName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  alternatePhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  whatsappNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  neighborhood?: string;

  @IsOptional()
  @IsString()
  detailedAddress?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  deliveryZones?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  minimumOrderAmount?: number;

  @IsOptional()
  @IsEnum(PaymentTerms)
  defaultPaymentTerms?: PaymentTerms;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  defaultDeliveryCost?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  defaultLeadTimeDays?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsBoolean()
  sendInvitation?: boolean;
}

/**
 * DTO for supplier self-registration
 */
export class RegisterSupplierDto {
  @IsString()
  @MaxLength(255)
  businessName: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tradingName?: string;

  @IsEmail()
  email: string;

  @IsString()
  @MaxLength(30)
  phone: string;

  @IsString()
  @MaxLength(100)
  username: string;

  @IsString()
  @MaxLength(100)
  password: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  rccm?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  nif?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  region?: string;

  @IsString()
  @MaxLength(100)
  city: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  neighborhood?: string;

  @IsOptional()
  @IsString()
  detailedAddress?: string;

  @IsArray()
  @IsString({ each: true })
  categories: string[];

  @IsArray()
  @IsString({ each: true })
  deliveryZones: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  minimumOrderAmount?: number;

  @IsOptional()
  @IsEnum(PaymentTerms)
  defaultPaymentTerms?: PaymentTerms;
}

// ═══════════════════════════════════════════════════════════════
// UPDATE SUPPLIER DTOs
// ═══════════════════════════════════════════════════════════════

export class UpdateSupplierDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  businessName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tradingName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  alternatePhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  whatsappNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  neighborhood?: string;

  @IsOptional()
  @IsString()
  detailedAddress?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  deliveryZones?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  minimumOrderAmount?: number;

  @IsOptional()
  @IsEnum(PaymentTerms)
  defaultPaymentTerms?: PaymentTerms;

  @IsOptional()
  @IsInt()
  customPaymentDays?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  defaultDeliveryCost?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  freeDeliveryThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  defaultLeadTimeDays?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ═══════════════════════════════════════════════════════════════
// STORE-SUPPLIER LINK DTOs
// ═══════════════════════════════════════════════════════════════

export class LinkSupplierToStoreDto {
  @IsInt()
  @Type(() => Number)
  supplierId: number;

  @IsOptional()
  @IsString()
  customPaymentTerms?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  discountPercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  customMinimumOrderAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  customDeliveryCost?: number;

  @IsOptional()
  @IsBoolean()
  isPrimarySupplier?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  priority?: number;

  @IsOptional()
  @IsString()
  privateNotes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class UpdateStoreLinkDto {
  @IsOptional()
  @IsString()
  customPaymentTerms?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  discountPercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  customMinimumOrderAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  customDeliveryCost?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  customFreeDeliveryThreshold?: number;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  customLeadTimeDays?: number;

  @IsOptional()
  @IsBoolean()
  autoReorderEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  shareInventoryData?: boolean;

  @IsOptional()
  @IsBoolean()
  isPrimarySupplier?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  priority?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  primaryContactName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  primaryContactPhone?: string;

  @IsOptional()
  @IsEmail()
  primaryContactEmail?: string;

  @IsOptional()
  @IsString()
  privateNotes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

// ═══════════════════════════════════════════════════════════════
// PRODUCT-SUPPLIER LINK DTOs
// ═══════════════════════════════════════════════════════════════

export class LinkProductToSupplierDto {
  @IsInt()
  @Type(() => Number)
  productId: number;

  @IsInt()
  @Type(() => Number)
  supplierId: number;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  purchasePrice: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  minimumOrderQuantity?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  leadTimeDays?: number;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  priority?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierSku?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplierProductName?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  bulkDiscountPercent?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  bulkDiscountThreshold?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateProductSupplierLinkDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  purchasePrice?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  minimumOrderQuantity?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  leadTimeDays?: number;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  priority?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsString()
  unavailabilityReason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierSku?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  bulkDiscountPercent?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  bulkDiscountThreshold?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

// ═══════════════════════════════════════════════════════════════
// QUERY DTOs
// ═══════════════════════════════════════════════════════════════

export class ListSuppliersQueryDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  hasAccount?: boolean;

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsString()
  sortOrder?: 'ASC' | 'DESC';
}

export class SearchSuppliersDto {
  @IsString()
  query: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number;
}
