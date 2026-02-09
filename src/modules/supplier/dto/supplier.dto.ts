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
  IsPhoneNumber,
  Max,
} from 'class-validator';
import { PreferredContactMethod, PaymentTerms } from 'src/entities';

/**
 * ═══════════════════════════════════════════════════════════════
 * SUPPLIER DTOs - SIMPLIFIED (ADDRESS BOOK MODEL)
 * ═══════════════════════════════════════════════════════════════
 *
 * Changements principaux :
 * - ❌ Supprimé : RegisterSupplierDto (plus de self-registration)
 * - ❌ Supprimé : username, password, verificationStatus
 * - ✅ Simplifié : CreateSupplierDto (juste infos de contact)
 * - ✅ Ajouté : preferredContactMethod, whatsappNumber
 */

// ═══════════════════════════════════════════════════════════════
// CREATE SUPPLIER DTO
// ═══════════════════════════════════════════════════════════════

/**
 * DTO pour créer un nouveau fournisseur (Carnet d'adresses)
 *
 * Usage :
 * POST /api/stores/:storeId/suppliers
 *
 * Le gérant remplit juste les infos de contact comme pour un contact téléphonique
 */
export class CreateSupplierDto {
  // ═══════════════════════════════════════════════════════════════
  // BASIC INFORMATION (Requis)
  // ═══════════════════════════════════════════════════════════════

  @IsString()
  @MaxLength(255)
  businessName: string; // Ex: "Ets KOFFI Épicerie"

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tradingName?: string; // Ex: "Chez KOFFI" (nom courant)

  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactPerson?: string; // Ex: "M. Jean KOFFI"

  // ═══════════════════════════════════════════════════════════════
  // CONTACT INFORMATION (Au moins 1 requis)
  // ═══════════════════════════════════════════════════════════════

  @IsString()
  @MaxLength(30)
  phone: string; // Téléphone principal (REQUIS)

  @IsOptional()
  @IsString()
  @MaxLength(30)
  alternatePhone?: string; // Téléphone secondaire

  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsappNumber?: string; // Numéro WhatsApp (peut être différent)

  @IsOptional()
  @IsEmail()
  email?: string; // Email (optionnel pour MVP)

  @IsOptional()
  @IsEnum(PreferredContactMethod)
  preferredContactMethod?: PreferredContactMethod; // Par défaut: WhatsApp

  // ═══════════════════════════════════════════════════════════════
  // LOCATION (Optionnel)
  // ═══════════════════════════════════════════════════════════════

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  neighborhood?: string; // Quartier

  @IsOptional()
  @IsString()
  detailedAddress?: string;

  // ═══════════════════════════════════════════════════════════════
  // BUSINESS INFORMATION (Optionnel)
  // ═══════════════════════════════════════════════════════════════

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[]; // Ex: ["Épicerie", "Produits laitiers"]

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  deliveryZones?: string[]; // Ex: ["Yaoundé", "Douala"]

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  minimumOrderAmount?: number; // Montant minimum

  @IsOptional()
  @IsEnum(PaymentTerms)
  defaultPaymentTerms?: PaymentTerms; // Conditions de paiement

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  customPaymentDays?: number; // Si PaymentTerms = CUSTOM

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  defaultDeliveryCost?: number; // Frais de livraison

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  defaultLeadTimeDays?: number; // Délai de livraison (jours)

  // ═══════════════════════════════════════════════════════════════
  // NOTES & TAGS (Optionnel)
  // ═══════════════════════════════════════════════════════════════

  @IsOptional()
  @IsString()
  notes?: string; // Notes privées

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[]; // Ex: ["Fiable", "Livraison rapide"]

  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean; // Marquer comme favori

  @IsOptional()
  @IsNumber()
  freeDeliveryThreshold?: number; // ✅ AJOUTÉ
}

// ═══════════════════════════════════════════════════════════════
// UPDATE SUPPLIER DTO
// ═══════════════════════════════════════════════════════════════

/**
 * DTO pour mettre à jour un fournisseur
 *
 * Usage :
 * PUT /api/stores/:storeId/suppliers/:supplierId
 */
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
  @IsString()
  @MaxLength(100)
  contactPerson?: string;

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
  @MaxLength(30)
  whatsappNumber?: string;

  @IsOptional()
  @IsBoolean()
  whatsappVerified?: boolean; // Mise à jour automatique après premier envoi

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsEnum(PreferredContactMethod)
  preferredContactMethod?: PreferredContactMethod;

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
  @Type(() => Number)
  customPaymentDays?: number;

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
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean; // Archiver le fournisseur
}

// ═══════════════════════════════════════════════════════════════
// RATING DTO
// ═══════════════════════════════════════════════════════════════

/**
 * DTO pour noter un fournisseur
 *
 * Usage :
 * POST /api/stores/:storeId/suppliers/:supplierId/rate
 */
export class RateSupplierDto {
  @IsNumber()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  rating: number; // Note de 1 à 5

  @IsOptional()
  @IsString()
  review?: string; // Commentaire optionnel
}

// ═══════════════════════════════════════════════════════════════
// QUERY DTOs
// ═══════════════════════════════════════════════════════════════

/**
 * DTO pour lister les fournisseurs
 *
 * Usage :
 * GET /api/stores/:storeId/suppliers?page=1&limit=20&search=koffi&category=Épicerie
 */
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
  search?: string; // Recherche par nom, téléphone

  @IsOptional()
  @IsString()
  category?: string; // Filtrer par catégorie

  @IsOptional()
  @IsString()
  city?: string; // Filtrer par ville

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isActive?: boolean; // Actifs seulement

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isFavorite?: boolean; // Favoris seulement

  @IsOptional()
  @IsString()
  sortBy?: string; // Ex: "businessName", "totalOrders", "lastOrderDate"

  @IsOptional()
  @IsString()
  sortOrder?: 'ASC' | 'DESC';

  @IsOptional()
  @IsEnum(PreferredContactMethod)
  preferredContactMethod?: PreferredContactMethod; // ✅ AJOUTÉ
}

/**
 * DTO pour rechercher des fournisseurs
 *
 * Usage :
 * GET /api/stores/:storeId/suppliers/search?query=épicerie&city=Yaoundé
 */
export class SearchSuppliersDto {
  @IsString()
  query: string; // Recherche par nom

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

// ═══════════════════════════════════════════════════════════════
// PRODUCT-SUPPLIER LINK DTOs (Inchangé)
// ═══════════════════════════════════════════════════════════════

/**
 * DTO pour lier un produit à un fournisseur
 *
 * Usage :
 * POST /api/stores/:storeId/product-suppliers
 */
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
  purchasePrice: number; // Prix d'achat

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  minimumOrderQuantity?: number; // Qté minimum

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  leadTimeDays?: number; // Délai de livraison

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean; // Fournisseur principal

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  priority?: number; // Priorité

  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierSku?: string; // Référence fournisseur

  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplierProductName?: string; // Nom chez le fournisseur

  @IsOptional()
  @IsString()
  notes?: string;

    
  @IsOptional()
  @IsNumber()
  bulkDiscountPercent?: number;  // ✅ AJOUTÉ
  
  @IsOptional()
  @IsInt()
  bulkDiscountThreshold?: number;  // ✅ AJOUTÉ
}

/**
 * DTO pour mettre à jour un lien produit-fournisseur
 */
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
  isAvailable?: boolean; // Dispo chez le fournisseur

  @IsOptional()
  @IsString()
  unavailabilityReason?: string; // Raison si non dispo

  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierSku?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

// Helper function
// function Max(value: number): PropertyDecorator {
//   return function (target: any, propertyKey: string | symbol) {
//     // Implementation would be in class-validator
//   };
// }
