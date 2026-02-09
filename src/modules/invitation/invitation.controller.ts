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
import { InvitationService } from './invitation.service';
import {
  CreateInvitationDto,
  AcceptInvitationDto,
} from './dto/invitation.dto';
import { StoreJwtGuard } from '../auth/guards/store-jwt.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PermissionKeys as Permissions } from '../auth/decorators/permissions.decorator';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { InvitationStatus } from '../../entities/invitation.entity';

// ═══════════════════════════════════════════════════════════════
// STORE INVITATION ROUTES (Protected)
// ═══════════════════════════════════════════════════════════════

@Controller('stores/:storeId/invitations')
@UseGuards(StoreJwtGuard, PermissionsGuard, StoreAccessGuard)
export class StoreInvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  /**
   * Créer une invitation
   * POST /api/stores/:storeId/invitations
   * 
   * Body :
   * {
   *   "email": "john@example.com",  // Optionnel si phone fourni
   *   "phone": "699123456",          // Optionnel si email fourni
   *   "roleId": 2,                   // Requis
   *   "fullName": "John Doe"         // Optionnel
   * }
   */
  @Post()
  @Permissions('users:create')
  async createInvitation(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationService.createInvitation(storeId, dto);
  }

  /**
   * Lister les invitations de la boutique
   * GET /api/stores/:storeId/invitations?status=PENDING
   */
  @Get()
  @Permissions('users:read')
  async getInvitations(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Query('status') status?: InvitationStatus,
  ) {
    return this.invitationService.getStoreInvitations(storeId, status);
  }

  /**
   * ✅ NOUVEAU : Envoyer l'invitation par EMAIL
   * POST /api/stores/:storeId/invitations/:invitationId/send-email
   * 
   * Envoie un email avec le lien d'invitation
   */
  @Post(':invitationId/send-email')
  @Permissions('users:create')
  async sendInvitationEmail(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('invitationId', ParseIntPipe) invitationId: number,
  ) {
    const result = await this.invitationService.sendInvitationEmail(invitationId);

    return {
      message: 'Invitation envoyée par email avec succès',
      ...result,
    };
  }

  /**
   * ✅ NOUVEAU : Générer le lien WhatsApp pour l'invitation
   * POST /api/stores/:storeId/invitations/:invitationId/send-whatsapp
   * 
   * Génère un lien WhatsApp que le gérant peut ouvrir
   * 
   * Response :
   * {
   *   "message": "Lien WhatsApp généré avec succès",
   *   "whatsappLink": "https://wa.me/237699123456?text=...",
   *   "mobileLink": "https://wa.me/...",
   *   "desktopLink": "https://web.whatsapp.com/...",
   *   "success": true,
   *   "hint": "Cliquez sur le lien pour ouvrir WhatsApp"
   * }
   */
  @Post(':invitationId/send-whatsapp')
  @Permissions('users:create')
  async sendInvitationWhatsApp(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('invitationId', ParseIntPipe) invitationId: number,
  ) {
    const result = await this.invitationService.generateInvitationWhatsAppLink(
      invitationId,
    );

    return {
      message: 'Lien WhatsApp généré avec succès',
      hint: 'Cliquez sur le lien pour ouvrir WhatsApp avec le message pré-rempli',
      ...result,
    };
  }

  /**
   * ✅ NOUVEAU : Envoyer un rappel d'invitation
   * POST /api/stores/:storeId/invitations/:invitationId/send-reminder
   * 
   * Body :
   * {
   *   "method": "email"  // ou "whatsapp"
   * }
   * 
   * Si method = "whatsapp", retourne un lien à ouvrir
   * Si method = "email", envoie directement l'email
   */
  @Post(':invitationId/send-reminder')
  @Permissions('users:create')
  async sendInvitationReminder(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('invitationId', ParseIntPipe) invitationId: number,
    @Body('method') method: 'email' | 'whatsapp',
  ) {
    const result = await this.invitationService.sendInvitationReminder(
      invitationId,
      method,
    );

    return {
      message: `Rappel envoyé par ${method === 'email' ? 'email' : 'WhatsApp'}`,
      ...result,
    };
  }

  /**
   * Annuler une invitation
   * DELETE /api/stores/:storeId/invitations/:invitationId
   */
  @Delete(':invitationId')
  @Permissions('users:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancelInvitation(
    @Param('storeId', ParseIntPipe) storeId: number,
    @Param('invitationId', ParseIntPipe) invitationId: number,
  ) {
    await this.invitationService.cancelInvitation(invitationId);
  }
}

// ═══════════════════════════════════════════════════════════════
// PUBLIC INVITATION ROUTES (Unprotected)
// ═══════════════════════════════════════════════════════════════

@Controller('invitations')
export class PublicInvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  /**
   * Obtenir les détails d'une invitation par token
   * GET /api/invitations/:token
   * 
   * Endpoint public pour que l'invité puisse voir les détails
   * avant d'accepter
   */
  @Get(':token')
  async getInvitationDetails(@Param('token') token: string) {
    const invitation = await this.invitationService.getInvitationByToken(token);

    // Ne retourner que les infos publiques
    return {
      storeName: invitation.store.storeName,
      roleName: invitation.roleName,
      fullName: invitation.fullName,
      expiresAt: invitation.expiresAt,
      status: invitation.status,
    };
  }

  /**
   * Accepter une invitation
   * POST /api/invitations/accept
   * 
   * Body :
   * {
   *   "token": "abc123...",
   *   "fullName": "John Doe",
   *   "password": "SecurePass123!",  // Optionnel si OAuth
   *   "phone": "699123456",           // Optionnel
   *   "avatarUrl": "https://..."      // Optionnel
   * }
   * 
   * Response :
   * {
   *   "message": "Invitation acceptée avec succès",
   *   "user": { ... },
   *   "nextStep": "Connectez-vous avec votre email et mot de passe"
   * }
   */
  @Post('accept')
  async acceptInvitation(@Body() dto: AcceptInvitationDto) {
    const user = await this.invitationService.acceptInvitation(dto);

    return {
      message: 'Invitation acceptée avec succès',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        storeId: user.storeId,
      },
      nextStep: 'Connectez-vous avec votre email et mot de passe',
    };
  }
}

// ═══════════════════════════════════════════════════════════════
// EXEMPLE D'UTILISATION FRONTEND
// ═══════════════════════════════════════════════════════════════

/**
 * EXEMPLE REACT - Inviter un employé
 * 
 * ```jsx
 * import { useState } from 'react';
 * 
 * function InviteEmployee() {
 *   const [method, setMethod] = useState('whatsapp'); // 'whatsapp' ou 'email'
 *   const [loading, setLoading] = useState(false);
 * 
 *   const handleInvite = async (data) => {
 *     setLoading(true);
 *     
 *     try {
 *       // 1. Créer l'invitation
 *       const createRes = await fetch('/api/stores/1/invitations', {
 *         method: 'POST',
 *         headers: { 'Content-Type': 'application/json' },
 *         body: JSON.stringify({
 *           email: data.email,
 *           phone: data.phone,
 *           roleId: data.roleId,
 *           fullName: data.fullName,
 *         }),
 *       });
 *       const invitation = await createRes.json();
 * 
 *       // 2. Envoyer par la méthode choisie
 *       if (method === 'whatsapp') {
 *         // Générer lien WhatsApp
 *         const whatsappRes = await fetch(
 *           `/api/stores/1/invitations/${invitation.id}/send-whatsapp`,
 *           { method: 'POST' }
 *         );
 *         const whatsappData = await whatsappRes.json();
 * 
 *         // Ouvrir WhatsApp
 *         window.open(whatsappData.whatsappLink, '_blank');
 *         
 *         toast.success('WhatsApp ouvert avec l\'invitation !');
 *       } else {
 *         // Envoyer par email
 *         await fetch(
 *           `/api/stores/1/invitations/${invitation.id}/send-email`,
 *           { method: 'POST' }
 *         );
 *         
 *         toast.success('Invitation envoyée par email !');
 *       }
 *     } catch (error) {
 *       toast.error('Erreur lors de l\'invitation');
 *     } finally {
 *       setLoading(false);
 *     }
 *   };
 * 
 *   return (
 *     <div className="invite-form">
 *       <h2>Inviter un employé</h2>
 *       
 *       <form onSubmit={handleInvite}>
 *         <input name="fullName" placeholder="Nom complet" />
 *         <input name="email" type="email" placeholder="Email (optionnel)" />
 *         <input name="phone" placeholder="Téléphone (optionnel)" />
 *         <select name="roleId">
 *           <option value={2}>Manager</option>
 *           <option value={3}>Caissier</option>
 *         </select>
 * 
 *         <div className="method-selector">
 *           <label>
 *             <input 
 *               type="radio" 
 *               value="whatsapp" 
 *               checked={method === 'whatsapp'}
 *               onChange={(e) => setMethod(e.target.value)}
 *             />
 *             📱 Envoyer via WhatsApp
 *           </label>
 *           
 *           <label>
 *             <input 
 *               type="radio" 
 *               value="email" 
 *               checked={method === 'email'}
 *               onChange={(e) => setMethod(e.target.value)}
 *             />
 *             ✉️ Envoyer par Email
 *           </label>
 *         </div>
 * 
 *         <button type="submit" disabled={loading}>
 *           {loading ? 'Envoi...' : 'Inviter'}
 *         </button>
 *       </form>
 *     </div>
 *   );
 * }
 * ```
 * 
 * EXEMPLE - Rappel d'invitation
 * 
 * ```jsx
 * const handleReminder = async (invitationId, method) => {
 *   const res = await fetch(
 *     `/api/stores/1/invitations/${invitationId}/send-reminder`,
 *     {
 *       method: 'POST',
 *       headers: { 'Content-Type': 'application/json' },
 *       body: JSON.stringify({ method }),
 *     }
 *   );
 *   
 *   const data = await res.json();
 *   
 *   if (method === 'whatsapp') {
 *     window.open(data.whatsappLink, '_blank');
 *   } else {
 *     toast.success('Rappel envoyé par email');
 *   }
 * };
 * ```
 */