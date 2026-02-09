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
import { PurchaseOrderType } from 'src/entities';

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
  unitPrice?: number;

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
  condition?: string;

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
  urgencyLevel?: string;

  @IsOptional()
  @IsBoolean()
  sendImmediately?: boolean;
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
// ✅ NOUVEAUX DTOs - WHATSAPP/EMAIL
// ═══════════════════════════════════════════════════════════════

/**
 * DTO pour enregistrer la réponse du fournisseur
 * 
 * Usage :
 * POST /api/stores/:storeId/purchase-orders/:orderId/supplier-response
 * 
 * Après avoir reçu une réponse du fournisseur (par WhatsApp, Email, Phone),
 * le gérant enregistre la réponse dans l'application.
 * 
 * Exemple :
 * {
 *   "responseMethod": "WHATSAPP",
 *   "notes": "Disponible, livraison dans 3 jours",
 *   "newStatus": "CONFIRMED"
 * }
 */
export class RecordSupplierResponseDto {
  @IsEnum(['WHATSAPP', 'EMAIL', 'PHONE', 'SMS'])
  responseMethod: 'WHATSAPP' | 'EMAIL' | 'PHONE' | 'SMS';

  @IsString()
  @MaxLength(1000)
  notes: string; // Ex: "Disponible, livraison dans 3 jours"

  @IsOptional()
  @IsString()
  newStatus?: string; // CONFIRMED, IN_TRANSIT, etc.
}

// ═══════════════════════════════════════════════════════════════
// SUPPLIER ACTIONS DTOs (❌ À SUPPRIMER - Plus nécessaires)
// ═══════════════════════════════════════════════════════════════

// ❌ SUPPRIMER - Le fournisseur ne confirme plus via l'app
// export class ConfirmOrderDto { ... }

// ❌ SUPPRIMER - Le fournisseur ne met plus à jour transport via l'app
// export class UpdateTransportInfoDto { ... }

// ❌ SUPPRIMER - Le fournisseur ne marque plus "en transit" via l'app
// export class MarkInTransitDto { ... }

// ✅ GARDER UNIQUEMENT SI le gérant veut enregistrer ces infos manuellement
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
  receptionCondition: string;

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