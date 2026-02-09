import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SupplierService } from './supplier.service';
import {
  CreateSupplierDto,  // ✅ Renommé (plus de "Linked")
  UpdateSupplierDto,
  RateSupplierDto,  // ✅ Nouveau
  LinkProductToSupplierDto,
  UpdateProductSupplierLinkDto,
  ListSuppliersQueryDto,
  SearchSuppliersDto,
} from './dto/supplier.dto';
import { StoreJwtGuard } from '../auth/guards/store-jwt.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PermissionKeys as Permissions } from '../auth/decorators/permissions.decorator';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';

// ═══════════════════════════════════════════════════════════════
// SUPPLIER MANAGEMENT ROUTES (Simplifié - Modèle Carnet d'adresses)
// ═══════════════════════════════════════════════════════════════

@Controller('stores/:storeId/suppliers')
@UseGuards(StoreJwtGuard, PermissionsGuard, StoreAccessGuard)
export class SupplierController {  // ✅ Renommé (plus de "Store" prefix)
  constructor(private readonly supplierService: SupplierService) {}

  /**
   * Get all suppliers for the store
   * GET /api/stores/:storeId/suppliers
   */
  @Get()
  @Permissions('suppliers:read')
  async getStoreSuppliers(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Query() query: ListSuppliersQueryDto,
  ) {
    return this.supplierService.getStoreSuppliers(storeId, query);
  }

  /**
   * Search for suppliers (optionnel - si besoin de recherche globale)
   * GET /api/stores/:storeId/suppliers/search
   */
  @Get('search')
  @Permissions('suppliers:read')
  async searchSuppliers(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Query() query: SearchSuppliersDto,
  ) {
    return this.supplierService.searchSuppliers(storeId, query);
  }

  /**
   * Get supplier details
   * GET /api/stores/:storeId/suppliers/:supplierId
   */
  @Get(':supplierId')
  @Permissions('suppliers:read')
  async getSupplierDetail(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('supplierId', ParseIntPipe) supplierId: number,
  ) {
    return this.supplierService.getSupplierById(storeId, supplierId);
  }

  /**
   * Create a new supplier (Carnet d'adresses)
   * POST /api/stores/:storeId/suppliers
   */
  @Post()
  @Permissions('suppliers:create')
  async createSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Body() dto: CreateSupplierDto,  // ✅ DTO simplifié
  ) {
    return this.supplierService.createSupplier(storeId, dto);
  }

  // ❌ SUPPRIMÉ : POST /link (plus de liaison de fournisseur existant)
  // ❌ SUPPRIMÉ : PUT /:supplierId/link (plus de StoreSupplierLink)

  /**
   * Update supplier info
   * PUT /api/stores/:storeId/suppliers/:supplierId
   */
  @Put(':supplierId')
  @Permissions('suppliers:update')
  async updateSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('supplierId', ParseIntPipe) supplierId: number,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.supplierService.updateSupplier(storeId, supplierId, dto);
  }

  /**
   * Rate a supplier
   * POST /api/stores/:storeId/suppliers/:supplierId/rate
   */
  @Post(':supplierId/rate')
  @Permissions('suppliers:update')
  async rateSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('supplierId', ParseIntPipe) supplierId: number,
    @Body() dto: RateSupplierDto,
  ) {
    return this.supplierService.rateSupplier(
      storeId,
      supplierId,
      dto.rating,
      dto.review,
    );
  }

  /**
   * Archive/Delete a supplier
   * DELETE /api/stores/:storeId/suppliers/:supplierId
   */
  @Delete(':supplierId')
  @Permissions('suppliers:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('supplierId', ParseIntPipe) supplierId: number,
  ) {
    await this.supplierService.deleteSupplier(storeId, supplierId);
  }
}

// ═══════════════════════════════════════════════════════════════
// PRODUCT-SUPPLIER LINKING ROUTES (Inchangé)
// ═══════════════════════════════════════════════════════════════

@Controller('stores/:storeId/product-suppliers')
@UseGuards(StoreJwtGuard, PermissionsGuard, StoreAccessGuard)
export class ProductSupplierController {
  constructor(private readonly supplierService: SupplierService) {}

  /**
   * Link a product to a supplier
   * POST /api/stores/:storeId/product-suppliers
   */
  @Post()
  @Permissions('products:update', 'suppliers:update')
  async linkProductToSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Body() dto: LinkProductToSupplierDto,
  ) {
    return this.supplierService.linkProductToSupplier(storeId, dto);
  }

  /**
   * Get suppliers for a specific product
   * GET /api/stores/:storeId/product-suppliers/product/:productId
   */
  @Get('product/:productId')
  @Permissions('products:read')
  async getProductSuppliers(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('productId', ParseIntPipe) productId: number,
  ) {
    return this.supplierService.getProductSuppliers(storeId, productId);
  }

  /**
   * Update product-supplier link
   * PUT /api/stores/:storeId/product-suppliers/:linkId
   */
  @Put(':linkId')
  @Permissions('products:update')
  async updateProductSupplierLink(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('linkId', ParseIntPipe) linkId: number,
    @Body() dto: UpdateProductSupplierLinkDto,
  ) {
    return this.supplierService.updateProductSupplierLink(storeId, linkId, dto);
  }

  /**
   * Remove product-supplier link
   * DELETE /api/stores/:storeId/product-suppliers/:linkId
   */
  @Delete(':linkId')
  @Permissions('products:update')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeProductSupplierLink(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('linkId', ParseIntPipe) linkId: number,
  ) {
    await this.supplierService.removeProductSupplierLink(storeId, linkId);
  }
}

// ═══════════════════════════════════════════════════════════════
// ❌ SUPPRIMÉ COMPLÈTEMENT : PUBLIC SUPPLIER REGISTRATION
// ═══════════════════════════════════════════════════════════════

// @Controller('suppliers')
// export class PublicSupplierController {
//   // ❌ Plus d'endpoints publics pour les fournisseurs
//   // ❌ Plus de POST /suppliers/register
//   // ❌ Plus de GET /suppliers/:id/public
// }