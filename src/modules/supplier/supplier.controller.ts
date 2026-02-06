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
  CreateLinkedSupplierDto,
  RegisterSupplierDto,
  UpdateSupplierDto,
  LinkSupplierToStoreDto,
  UpdateStoreLinkDto,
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
// STORE SUPPLIER MANAGEMENT ROUTES
// ═══════════════════════════════════════════════════════════════

@Controller('stores/:storeId/suppliers')
@UseGuards(StoreJwtGuard, PermissionsGuard, StoreAccessGuard)
export class StoreSupplierController {
  constructor(private readonly supplierService: SupplierService) {}

  /**
   * Get all suppliers linked to the store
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
   * Search for suppliers to link
   * GET /api/stores/:storeId/suppliers/search
   */
  @Get('search')
  @Permissions('suppliers:read')
  async searchSuppliers(
    @Query() query: SearchSuppliersDto,
  ) {
    return this.supplierService.searchSuppliers(query);
  }

  /**
   * Get supplier details including products
   * GET /api/stores/:storeId/suppliers/:supplierId
   */
  @Get(':supplierId')
  @Permissions('suppliers:read')
  async getSupplierDetail(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('supplierId', ParseIntPipe) supplierId: number,
  ) {
    return this.supplierService.getStoreSupplierDetail(storeId, supplierId);
  }

  /**
   * Create a new linked supplier
   * POST /api/stores/:storeId/suppliers
   */
  @Post()
  @Permissions('suppliers:create')
  async createSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Body() dto: CreateLinkedSupplierDto,
  ) {
    return this.supplierService.createLinkedSupplier(storeId, dto);
  }

  /**
   * Link an existing supplier to the store
   * POST /api/stores/:storeId/suppliers/link
   */
  @Post('link')
  @Permissions('suppliers:create')
  async linkSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Body() dto: LinkSupplierToStoreDto,
  ) {
    return this.supplierService.createLinkedSupplier(storeId, {
      businessName: '', // Will be fetched from existing supplier
      ...dto,
    } as any); // Type cast needed due to partial DTO
  }

  /**
   * Update supplier link settings
   * PUT /api/stores/:storeId/suppliers/:supplierId/link
   */
  @Put(':supplierId/link')
  @Permissions('suppliers:update')
  async updateSupplierLink(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('supplierId', ParseIntPipe) supplierId: number,
    @Body() dto: UpdateStoreLinkDto,
  ) {
    return this.supplierService.updateStoreLink(storeId, supplierId, dto);
  }

  /**
   * Update supplier info (if store created it)
   * PUT /api/stores/:storeId/suppliers/:supplierId
   */
  @Put(':supplierId')
  @Permissions('suppliers:update')
  async updateSupplier(
    @Param('supplierId', ParseIntPipe) supplierId: number,
    @Body() dto: UpdateSupplierDto,
  ) {
    return this.supplierService.updateSupplier(supplierId, dto);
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
    @Body() body: { rating: number; review?: string },
  ) {
    return this.supplierService.rateSupplier(
      storeId,
      supplierId,
      body.rating,
      body.review,
    );
  }

  /**
   * Unlink a supplier from the store
   * DELETE /api/stores/:storeId/suppliers/:supplierId
   */
  @Delete(':supplierId')
  @Permissions('suppliers:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unlinkSupplier(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('supplierId', ParseIntPipe) supplierId: number,
  ) {
    await this.supplierService.unlinkSupplierFromStore(storeId, supplierId);
  }
}

// ═══════════════════════════════════════════════════════════════
// PRODUCT-SUPPLIER LINKING ROUTES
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
// PUBLIC SUPPLIER REGISTRATION
// ═══════════════════════════════════════════════════════════════

@Controller('suppliers')
export class PublicSupplierController {
  constructor(private readonly supplierService: SupplierService) {}

  /**
   * Register as a new supplier (public endpoint)
   * POST /api/suppliers/register
   */
  @Post('register')
  async registerSupplier(@Body() dto: RegisterSupplierDto) {
    return this.supplierService.registerSupplier(dto);
  }

  /**
   * Get supplier public profile
   * GET /api/suppliers/:supplierId/public
   */
  @Get(':supplierId/public')
  async getSupplierPublicProfile(
    @Param('supplierId', ParseIntPipe) supplierId: number,
  ) {
    const supplier = await this.supplierService.getSupplierById(supplierId);
    // Return only public fields
    return {
      id: supplier.id,
      businessName: supplier.businessName,
      tradingName: supplier.tradingName,
      city: supplier.city,
      categories: supplier.categories,
      deliveryZones: supplier.deliveryZones,
      averageRating: supplier.averageRating,
      totalRatings: supplier.totalRatings,
      isVerified: supplier.isVerified,
    };
  }
}
