import { Module } from '@nestjs/common';
import { WhatsAppService } from './whatsapp.service';
import { AppConfigModule } from '../../config/config.module';
import { MyLoggerModule } from '../../my-logger/my-logger.module';
import { WhatsAppController } from './Whatsapp.controller';
import { AuthModule } from 'src/modules/auth/auth.module';

/**
 * ═══════════════════════════════════════════════════════════════
 * WHATSAPP MODULE
 * ═══════════════════════════════════════════════════════════════
 * 
 * Module pour gérer l'envoi de messages via WhatsApp (Deep Linking)
 * 
 * Fonctionnalités :
 * - Génération de liens WhatsApp
 * - Envoi de bons de commande
 * - Invitations employés
 * - Rappels de livraison
 * 
 * Usage dans d'autres modules :
 * 
 * ```typescript
 * @Module({
 *   imports: [WhatsAppModule],
 * })
 * export class PurchaseOrderModule {}
 * 
 * // Dans le service
 * constructor(private whatsappService: WhatsAppService) {}
 * 
 * const link = this.whatsappService.generatePurchaseOrderLink(...);
 * ```
 */
@Module({
  imports: [AppConfigModule, MyLoggerModule,AuthModule],
  providers: [WhatsAppService],
  controllers: [WhatsAppController],
  exports: [WhatsAppService], // Important pour l'utiliser dans d'autres modules
})
export class WhatsAppModule {}