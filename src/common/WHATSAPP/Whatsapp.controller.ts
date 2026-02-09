import { Controller, Post, Body, Get, Query, UseGuards } from '@nestjs/common';
import { WhatsAppService } from './whatsapp.service';
import { IsString, IsOptional, IsNumber } from 'class-validator';
import { StoreJwtGuard } from '../../modules/auth/guards/store-jwt.guard';

/**
 * DTO pour tester un lien WhatsApp
 */
export class TestWhatsAppLinkDto {
  @IsString()
  phoneNumber: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsString()
  pdfUrl?: string;
}

/**
 * DTO pour test bon de commande
 */
export class TestPurchaseOrderDto {
  @IsString()
  phoneNumber: string;

  @IsString()
  supplierName: string;

  @IsString()
  orderNumber: string;

  @IsNumber()
  totalAmount: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  pdfUrl?: string;
}

/**
 * DTO pour test invitation employé
 */
export class TestEmployeeInviteDto {
  @IsString()
  phoneNumber: string;

  @IsString()
  storeName: string;

  @IsString()
  inviterName: string;

  @IsString()
  roleName: string;

  @IsString()
  invitationToken: string;
}

/**
 * ═══════════════════════════════════════════════════════════════
 * WHATSAPP CONTROLLER
 * ═══════════════════════════════════════════════════════════════
 * 
 * Endpoints pour tester et générer des liens WhatsApp
 * 
 * Note : Ce controller est optionnel pour le MVP
 * Les autres modules (PurchaseOrder, Invitation) 
 * utilisent directement le WhatsAppService
 */
@Controller('whatsapp')
@UseGuards(StoreJwtGuard)
export class WhatsAppController {
  constructor(private readonly whatsappService: WhatsAppService) {}

  /**
   * Test endpoint pour générer un lien WhatsApp simple
   * POST /api/whatsapp/generate-link
   * 
   * Body:
   * {
   *   "phoneNumber": "699123456",
   *   "message": "Bonjour, test message"
   * }
   */
  @Post('generate-link')
  generateLink(@Body() dto: TestWhatsAppLinkDto) {
    // ✅ CORRIGÉ : Utiliser les bons paramètres
    return this.whatsappService.generateWhatsAppLink({
      phoneNumber: dto.phoneNumber,
      message: dto.message,
    });
  }

  /**
   * Test endpoint pour bon de commande avec tous les paramètres
   * POST /api/whatsapp/test-purchase-order
   * 
   * Body:
   * {
   *   "phoneNumber": "699123456",
   *   "supplierName": "Ets KOFFI",
   *   "orderNumber": "PO-2026-001",
   *   "totalAmount": 125000,
   *   "currency": "FCFA",
   *   "pdfUrl": "https://example.com/order.pdf"
   * }
   */
  @Post('test-purchase-order')
  testPurchaseOrderPost(@Body() dto: TestPurchaseOrderDto) {
    return this.whatsappService.generatePurchaseOrderLink(
      dto.supplierName,
      dto.phoneNumber,
      dto.orderNumber,
      dto.totalAmount,
      dto.currency || 'FCFA',
      dto.pdfUrl,
    );
  }

  /**
   * Test endpoint simple pour bon de commande (via GET)
   * GET /api/whatsapp/test-purchase-order-simple?phone=699123456&orderNumber=PO-001
   */
  @Get('test-purchase-order-simple')
  testPurchaseOrderGet(
    @Query('phone') phone: string,
    @Query('orderNumber') orderNumber?: string,
  ) {
    return this.whatsappService.generatePurchaseOrderLink(
      'Fournisseur Test',
      phone,
      orderNumber || 'PO-2026-001',
      125000,
      'FCFA',
    );
  }

  /**
   * Test endpoint pour invitation employé
   * POST /api/whatsapp/test-invite
   * 
   * Body:
   * {
   *   "phoneNumber": "699123456",
   *   "storeName": "Ma Boutique",
   *   "inviterName": "Jean Dupont",
   *   "roleName": "Manager",
   *   "invitationToken": "test-token-12345"
   * }
   */
  @Post('test-invite')
  testInvitePost(@Body() dto: TestEmployeeInviteDto) {
    // ✅ CORRIGÉ : Tous les 5 arguments fournis
    return this.whatsappService.generateEmployeeInviteLink(
      dto.phoneNumber,
      dto.storeName,
      dto.inviterName,
      dto.roleName,
      dto.invitationToken,
    );
  }

  /**
   * Test endpoint simple pour invitation (via GET)
   * GET /api/whatsapp/test-invite-simple?phone=699123456
   */
  @Get('test-invite-simple')
  testInviteGet(@Query('phone') phone: string) {
    // ✅ CORRIGÉ : Tous les 5 arguments fournis
    return this.whatsappService.generateEmployeeInviteLink(
      phone,
      'Ma Boutique Test',
      'Jean Dupont',
      'Manager',
      'test-token-12345',
    );
  }

  /**
   * Nettoie un numéro de téléphone (utile pour debug)
   * GET /api/whatsapp/clean-phone?phone=+237%20699%20123%20456
   */
  @Get('clean-phone')
  cleanPhone(@Query('phone') phone: string) {
    const result = this.whatsappService.generateWhatsAppLink({
      phoneNumber: phone,
      message: 'Test',
    });

    return {
      original: phone,
      cleaned: result.cleanPhoneNumber,
      isValid: result.success,
      whatsappLink: result.success ? result.whatsappLink : null,
    };
  }

  /**
   * Test de validation de numéro
   * GET /api/whatsapp/validate-phone?phone=699123456
   */
  @Get('validate-phone')
  validatePhone(@Query('phone') phone: string) {
    const cleaned = this.whatsappService.cleanPhoneNumber(phone);
    const isValid = this.whatsappService.isValidPhoneNumber(cleaned);

    return {
      original: phone,
      cleaned,
      isValid,
      message: isValid
        ? 'Numéro valide ✅'
        : 'Numéro invalide ❌ (doit contenir 10-15 chiffres)',
    };
  }
}