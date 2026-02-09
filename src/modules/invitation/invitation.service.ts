import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

import { Invitation, InvitationStatus } from '../../entities/invitation.entity';
import { StoreUser, StoreUserStatus } from '../../entities/store-user.entity';
import { User } from '../../entities/User.entity';
import { Store } from '../../entities/store.entity';
import { Role } from '../../entities/role.entity';

import { RequestContextService } from '../../common/context/request-context/request-context.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';
import { EmailService } from '../../common/email/email.service';
import { WhatsAppService } from '../../common/WHATSAPP/whatsapp.service';

import { CreateInvitationDto, AcceptInvitationDto } from './dto/invitation.dto';

@Injectable()
export class InvitationService {
  private readonly ctx = InvitationService.name;

  constructor(
    @InjectRepository(Invitation)
    private readonly invitationRepo: Repository<Invitation>,
    @InjectRepository(StoreUser)
    private readonly storeUserRepo: Repository<StoreUser>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Store)
    private readonly storeRepo: Repository<Store>,
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    private readonly requestContext: RequestContextService,
    private readonly logger: MyLoggerService,
    private readonly emailService: EmailService,
    private readonly whatsappService: WhatsAppService,
    private readonly configService: ConfigService,
  ) {}

  // ═══════════════════════════════════════════════════════════════
  // CRÉATION D'INVITATION
  // ═══════════════════════════════════════════════════════════════

  /**
   * Créer une invitation pour un employé
   */
  async createInvitation(storeId: number, dto: CreateInvitationDto): Promise<Invitation> {
    const { storeUserId } = this.requestContext.getContext();

    // Validation : au moins email OU phone
    if (!dto.email && !dto.phone) {
      throw new BadRequestException({
        code: 'EMAIL_OR_PHONE_REQUIRED',
        message: 'Au moins un email ou un numéro de téléphone est requis',
      });
    }

    this.logger.log(`Creating invitation for store ${storeId}, role ${dto.roleId}`, this.ctx);

    // Vérifier que le store existe
    const store = await this.storeRepo.findOne({ where: { id: storeId } });
    if (!store) {
      throw new NotFoundException({
        code: 'STORE_NOT_FOUND',
        message: 'Boutique introuvable',
      });
    }

    // Vérifier que le rôle existe
    const role = await this.roleRepo.findOne({ where: { id: dto.roleId } });
    if (!role) {
      throw new NotFoundException({
        code: 'ROLE_NOT_FOUND',
        message: 'Rôle introuvable',
      });
    }

    // Vérifier qu'il n'existe pas déjà une invitation en attente
    const existingInvitation = await this.invitationRepo.findOne({
      where: [
        { email: dto.email, storeId, status: InvitationStatus.PENDING },
        { phone: dto.phone, storeId, status: InvitationStatus.PENDING },
      ],
    });

    if (existingInvitation) {
      throw new ConflictException({
        code: 'INVITATION_ALREADY_EXISTS',
        message: 'Une invitation en attente existe déjà pour cet email ou téléphone',
      });
    }

    // Vérifier que l'utilisateur n'existe pas déjà dans ce store
    if (dto.email) {
      const existingUser = await this.userRepo.findOne({
        where: { email: dto.email },
        relations: ['storeUsers', 'storeUsers.store'],
      });
      
      if (existingUser) {
        const alreadyInStore = existingUser.storeUsers?.some(
          (su) => su.store?.id === storeId || su.storeId === storeId,
        );
        if (alreadyInStore) {
          throw new ConflictException({
            code: 'USER_ALREADY_IN_STORE',
            message: 'Un utilisateur avec cet email fait déjà partie de cette boutique',
          });
        }
      }
    }

    // Générer token d'invitation
    const token = this.generateInvitationToken();

    // Calculer date d'expiration (7 jours)
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Créer l'invitation
    const invitation = this.invitationRepo.create({
      storeId,
      email: dto.email,
      phone: dto.phone,
      roleId: dto.roleId,
      roleName: role.name,
      fullName: dto.fullName,
      token,
      status: InvitationStatus.PENDING,
      expiresAt,
      invitedById: storeUserId || undefined,
    });

    const savedInvitation = await this.invitationRepo.save(invitation);
    
    this.logger.log(
      `Invitation created: ID ${savedInvitation.id}, token ${token}`,
      this.ctx,
    );
    
    return savedInvitation;
  }

  // ═══════════════════════════════════════════════════════════════
  // ENVOI D'INVITATION (Email ET WhatsApp)
  // ═══════════════════════════════════════════════════════════════

  /**
   * Envoyer l'invitation par email
   */
  async sendInvitationEmail(invitationId: number): Promise<{
    success: boolean;
    method: 'email';
  }> {
    const invitation = await this.invitationRepo.findOne({
      where: { id: invitationId },
      relations: ['store', 'invitedBy'],
    });

    if (!invitation) {
      throw new NotFoundException({
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation introuvable',
      });
    }

    if (!invitation.email) {
      throw new BadRequestException({
        code: 'NO_EMAIL',
        message: "Cette invitation n'a pas d'adresse email",
      });
    }

    // Générer le lien d'invitation
    const frontendUrl = this.configService.get('FRONTEND_URL', 'https://app.alimana.cm');
    const invitationLink = `${frontendUrl}/invitation/accept/${invitation.token}`;

    const inviterName = invitation.invitedBy?.fullName || "Un membre de l'équipe";
    const storeName = invitation.store.storeName || invitation.store.name;

    await this.emailService.sendInvitationEmail(
      invitation.email,
      storeName,
      inviterName,
      invitationLink,
      invitation.expiresAt.toISOString(),
    );

    // Mettre à jour la date d'envoi
    invitation.sentAt = new Date();
    await this.invitationRepo.save(invitation);

    this.logger.log(`Invitation email sent: ${invitation.email}`, this.ctx);

    return {
      success: true,
      method: 'email',
    };
  }

  /**
   * Générer un lien WhatsApp pour l'invitation
   */
  async generateInvitationWhatsAppLink(invitationId: number): Promise<{
    whatsappLink: string;
    mobileLink: string;
    desktopLink: string;
    success: boolean;
  }> {
    const invitation = await this.invitationRepo.findOne({
      where: { id: invitationId },
      relations: ['store', 'invitedBy'],
    });

    if (!invitation) {
      throw new NotFoundException({
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation introuvable',
      });
    }

    if (!invitation.phone) {
      throw new BadRequestException({
        code: 'NO_PHONE',
        message: "Cette invitation n'a pas de numéro de téléphone",
      });
    }

    const storeName = invitation.store.storeName || invitation.store.name;
    const inviterName = invitation.invitedBy?.fullName || "Un membre de l'équipe";

    const result = this.whatsappService.generateEmployeeInviteLink(
      invitation.phone,
      storeName,
      inviterName,
      invitation.roleName,
      invitation.token,
    );

    if (!result.success) {
      throw new BadRequestException({
        code: 'INVALID_PHONE',
        message: 'Numéro de téléphone invalide',
        details: {
          phone: invitation.phone,
          cleanedPhone: result.cleanPhoneNumber,
        },
      });
    }

    const bothLinks = this.whatsappService.getBothLinks({
      phoneNumber: invitation.phone,
      message: `Invitation à rejoindre ${storeName}`,
    });

    invitation.sentAt = new Date();
    await this.invitationRepo.save(invitation);

    this.logger.log(`WhatsApp invitation link generated for: ${invitation.phone}`, this.ctx);

    return {
      whatsappLink: result.whatsappLink,
      mobileLink: bothLinks.mobile,
      desktopLink: bothLinks.desktop,
      success: true,
    };
  }

  /**
   * Envoyer un rappel d'invitation
   */
  async sendInvitationReminder(
    invitationId: number,
    method: 'email' | 'whatsapp',
  ): Promise<{
    success: boolean;
    method: 'email' | 'whatsapp';
    whatsappLink?: string;
  }> {
    const invitation = await this.invitationRepo.findOne({
      where: { id: invitationId },
      relations: ['store', 'invitedBy'],
    });

    if (!invitation) {
      throw new NotFoundException({
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation introuvable',
      });
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException({
        code: 'INVITATION_NOT_PENDING',
        message: "Cette invitation n'est plus en attente",
      });
    }

    const storeName = invitation.store.storeName || invitation.store.name;
    const inviterName = invitation.invitedBy?.fullName || "Un membre de l'équipe";

    if (method === 'email') {
      if (!invitation.email) {
        throw new BadRequestException({
          code: 'NO_EMAIL',
          message: "Cette invitation n'a pas d'adresse email",
        });
      }

      const frontendUrl = this.configService.get('FRONTEND_URL', 'https://app.alimana.cm');
      const invitationLink = `${frontendUrl}/invitation/accept/${invitation.token}`;

      await this.emailService.sendInvitationEmail(
        invitation.email,
        storeName,
        inviterName,
        invitationLink,
        invitation.expiresAt.toISOString(),
      );

      return {
        success: true,
        method: 'email',
      };
    } else {
      if (!invitation.phone) {
        throw new BadRequestException({
          code: 'NO_PHONE',
          message: "Cette invitation n'a pas de numéro de téléphone",
        });
      }

      const result = this.whatsappService.generateInvitationReminderLink(
        invitation.phone,
        storeName,
        inviterName,
        invitation.token,
      );

      return {
        success: true,
        method: 'whatsapp',
        whatsappLink: result.whatsappLink,
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACCEPTATION D'INVITATION
  // ═══════════════════════════════════════════════════════════════

  /**
   * Accepter une invitation
   */
  async acceptInvitation(dto: AcceptInvitationDto): Promise<StoreUser> {
    const invitation = await this.invitationRepo.findOne({
      where: { token: dto.token },
      relations: ['store', 'role'],
    });

    if (!invitation) {
      throw new NotFoundException({
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation invalide ou expirée',
      });
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException({
        code: 'INVITATION_ALREADY_USED',
        message: 'Cette invitation a déjà été utilisée',
      });
    }

    if (invitation.expiresAt && new Date() > invitation.expiresAt) {
      invitation.status = InvitationStatus.EXPIRED;
      await this.invitationRepo.save(invitation);

      throw new BadRequestException({
        code: 'INVITATION_EXPIRED',
        message: 'Cette invitation a expiré',
      });
    }

    // ✅ ÉTAPE 1 : Vérifier si un User existe déjà avec cet email
    let user: User | null = null;

    if (invitation.email) {
      user = await this.userRepo.findOne({
        where: { email: invitation.email },
        relations: ['storeUsers'],
      });

      if (user) {
        // Vérifier s'il est déjà dans ce store
        const existingStoreUser = await this.storeUserRepo.findOne({
          where: {
            userId: user.id,
            storeId: invitation.storeId,
          },
        });

        if (existingStoreUser) {
          throw new ConflictException({
            code: 'USER_ALREADY_IN_STORE',
            message: 'Vous faites déjà partie de cette boutique',
          });
        }
      }
    }

    // ✅ ÉTAPE 2 : Si User n'existe pas, le créer
    if (!user) {
      const hashedPassword = dto.password
        ? await bcrypt.hash(dto.password, 10)
        : undefined;

      user = this.userRepo.create({
        email: invitation.email,
        fullName: dto.fullName,
        phone: dto.phone || invitation.phone,
        password: hashedPassword,
        avatarUrl: dto.avatarUrl,
        isEmailVerified: true,
        isActive: true,
        canCreateStore: false,
      });

      user = await this.userRepo.save(user);
      this.logger.log(`User created: ID ${user.id}, email ${user.email}`, this.ctx);
    }

    // ✅ ÉTAPE 3 : Créer le StoreUser (lien User <-> Store)
    const storeUser = this.storeUserRepo.create({
      userId: user.id,
      storeId: invitation.storeId,
      roleId: invitation.roleId,
      status: StoreUserStatus.ACTIVE,
      joinedAt: new Date(),
      // Dénormalisation pour faciliter les requêtes
      email: invitation.email,
      fullName: dto.fullName,
    });

    const savedStoreUser = await this.storeUserRepo.save(storeUser);

    // ✅ ÉTAPE 4 : Marquer l'invitation comme acceptée
    invitation.status = InvitationStatus.ACCEPTED;
    invitation.acceptedAt = new Date();
    invitation.acceptedById = savedStoreUser.id;
    await this.invitationRepo.save(invitation);

    this.logger.log(
      `Invitation accepted: StoreUser ${savedStoreUser.id} created for User ${user.id} in Store ${invitation.storeId}`,
      this.ctx,
    );

    return savedStoreUser;
  }

  // ═══════════════════════════════════════════════════════════════
  // GESTION DES INVITATIONS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Lister les invitations d'une boutique
   */
  async getStoreInvitations(storeId: number, status?: InvitationStatus): Promise<Invitation[]> {
    const where: any = { storeId };
    if (status) {
      where.status = status;
    }

    return this.invitationRepo.find({
      where,
      relations: ['role', 'invitedBy'],
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Obtenir une invitation par token
   */
  async getInvitationByToken(token: string): Promise<Invitation> {
    const invitation = await this.invitationRepo.findOne({
      where: { token },
      relations: ['store', 'role'],
    });

    if (!invitation) {
      throw new NotFoundException({
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation introuvable',
      });
    }

    return invitation;
  }

  /**
   * Annuler une invitation
   */
  async cancelInvitation(invitationId: number): Promise<void> {
    const invitation = await this.invitationRepo.findOne({
      where: { id: invitationId },
    });

    if (!invitation) {
      throw new NotFoundException({
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation introuvable',
      });
    }

    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException({
        code: 'INVITATION_NOT_PENDING',
        message: 'Cette invitation ne peut pas être annulée',
      });
    }

    invitation.status = InvitationStatus.CANCELLED;
    await this.invitationRepo.save(invitation);

    this.logger.log(`Invitation ${invitationId} cancelled`, this.ctx);
  }

  /**
   * Supprimer les invitations expirées
   */
  async cleanExpiredInvitations(): Promise<number> {
    const result = await this.invitationRepo
      .createQueryBuilder()
      .update(Invitation)
      .set({ status: InvitationStatus.EXPIRED })
      .where('status = :status', { status: InvitationStatus.PENDING })
      .andWhere('expiresAt < :now', { now: new Date() })
      .execute();

    this.logger.log(`${result.affected} expired invitations cleaned`, this.ctx);

    return result.affected || 0;
  }

  // ═══════════════════════════════════════════════════════════════
  // UTILITIES
  // ═══════════════════════════════════════════════════════════════

  /**
   * Générer un token d'invitation sécurisé
   */
  private generateInvitationToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}