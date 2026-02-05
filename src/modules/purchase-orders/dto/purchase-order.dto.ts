import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsBoolean,
  IsArray,
  Min,
  MaxLength,
  IsInt,
  ValidateNested,
  IsDateString,
  ArrayMinSize,
} from 'class-validator';
import { PurchaseOrderType } from '../../entities/purchase-order.entity';

// ═══════════════════════════════════════════════════════════════
// PURCHASE ORDER ITEM DTOs
// ═══════════════════════════════════════════════════════════════

export class CreatePurchaseOrderItemDto {
  @IsInt()
  @Type(() => Number)
  productId: number;

  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  unitPrice?: number; // If not provided, will use default from ProductSupplier

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdatePurchaseOrderItemDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  unitPrice?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReceiveOrderItemDto {
  @IsInt()
  @Type(() => Number)
  itemId: number;

  @IsInt()
  @Min(0)
  @Type(() => Number)
  quantityReceived: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  quantityDamaged?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  quantityRejected?: number;

  @IsOptional()
  @IsString()
  condition?: string; // good, acceptable, poor, damaged

  @IsOptional()
  @IsString()
  batchNumber?: string;

  @IsOptional()
  @IsString()
  lotNumber?: string;

  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photos?: string[];
}

// ═══════════════════════════════════════════════════════════════
// CREATE PURCHASE ORDER DTOs
// ═══════════════════════════════════════════════════════════════

export class CreatePurchaseOrderDto {
  @IsInt()
  @Type(() => Number)
  supplierId: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseOrderItemDto)
  items: CreatePurchaseOrderItemDto[];

  @IsOptional()
  @IsEnum(PurchaseOrderType)
  orderType?: PurchaseOrderType;

  @IsOptional()
  @IsDateString()
  expectedDeliveryDate?: string;

  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  deliveryInstructions?: string;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @IsOptional()
  @IsString()
  storeNotes?: string;

  @IsOptional()
  @IsString()
  urgencyLevel?: string; // low, normal, high, critical

  @IsOptional()
  @IsBoolean()
  sendImmediately?: boolean; // If true, send to supplier immediately
}

// ═══════════════════════════════════════════════════════════════
// UPDATE PURCHASE ORDER DTOs
// ═══════════════════════════════════════════════════════════════

export class UpdatePurchaseOrderDto {
  @IsOptional()
  @IsDateString()
  expectedDeliveryDate?: string;

  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  deliveryInstructions?: string;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @IsOptional()
  @IsString()
  storeNotes?: string;

  @IsOptional()
  @IsString()
  internalNotes?: string;

  @IsOptional()
  @IsString()
  urgencyLevel?: string;
}

export class AddOrderItemsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseOrderItemDto)
  items: CreatePurchaseOrderItemDto[];
}

// ═══════════════════════════════════════════════════════════════
// SUPPLIER ACTIONS DTOs
// ═══════════════════════════════════════════════════════════════

export class ConfirmOrderDto {
  @IsOptional()
  @IsDateString()
  estimatedDeliveryDate?: string;

  @IsOptional()
  @IsString()
  supplierNotes?: string;
}

export class UpdateTransportInfoDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  courierName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  courierPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  vehicleType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  vehiclePlate?: string;

  @IsOptional()
  @IsDateString()
  estimatedDepartureTime?: string;

  @IsOptional()
  @IsDateString()
  estimatedArrivalTime?: string;

  @IsOptional()
  @IsString()
  trackingNotes?: string;
}

export class MarkInTransitDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  courierName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  courierPhone?: string;

  @IsOptional()
  @IsDateString()
  estimatedArrivalTime?: string;

  @IsOptional()
  @IsString()
  trackingNotes?: string;
}

// ═══════════════════════════════════════════════════════════════
// RECEPTION DTOs
// ═══════════════════════════════════════════════════════════════

export class ReceiveOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReceiveOrderItemDto)
  items: ReceiveOrderItemDto[];

  @IsString()
  receptionCondition: string; // good, acceptable, poor, damaged

  @IsOptional()
  @IsString()
  receptionNotes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  receptionPhotos?: string[];

  @IsOptional()
  @IsString()
  digitalSignature?: string;

  @IsOptional()
  @IsString()
  receivedByName?: string;
}

// ═══════════════════════════════════════════════════════════════
// PAYMENT DTOs
// ═══════════════════════════════════════════════════════════════

export class RecordPaymentDto {
  @IsNumber()
  @Min(0.01)
  @Type(() => Number)
  amount: number;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  paymentReference?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

// ═══════════════════════════════════════════════════════════════
// CANCELLATION DTO
// ═══════════════════════════════════════════════════════════════

export class CancelOrderDto {
  @IsString()
  @MaxLength(500)
  reason: string;
}

// ═══════════════════════════════════════════════════════════════
// QUERY DTOs
// ═══════════════════════════════════════════════════════════════

export class ListPurchaseOrdersQueryDto {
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
  status?: string;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  supplierId?: number;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsString()
  sortOrder?: 'ASC' | 'DESC';
}
