import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class WhatsAppService {
  private readonly defaultCountryCode: string;
  private readonly appName: string;
  private readonly frontendUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.defaultCountryCode = this.configService.get<string>('DEFAULT_COUNTRY_CODE', '237');
    this.appName = this.configService.get<string>('APP_NAME', 'Alimana POS');
    this.frontendUrl = this.configService.get<string>('FRONTEND_URL', 'https://app.alimana.cm');
  }

  // ═══════════════════════════════════════════════════════════════
  // CORE - GÉNÉRATION DE LIENS WHATSAPP
  // ═══════════════════════════════════════════════════════════════

  /**
   * Génère un lien WhatsApp universel
   */
  generateWhatsAppLink(params: {
    phoneNumber: string;
    message: string;
    countryCode?: string;
  }): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    const { phoneNumber, message, countryCode } = params;

    // Nettoyer et valider le numéro
    const cleanPhone = this.cleanPhoneNumber(phoneNumber, countryCode);

    if (!this.isValidPhoneNumber(cleanPhone)) {
      return {
        whatsappLink: '',
        cleanPhoneNumber: cleanPhone,
        success: false,
      };
    }

    // Encoder le message pour URL
    const encodedMessage = encodeURIComponent(message);

    // Lien universel (fonctionne sur mobile et desktop)
    const whatsappLink = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;

    return {
      whatsappLink,
      cleanPhoneNumber: cleanPhone,
      success: true,
    };
  }

  /**
   * Obtenir les liens mobile ET desktop séparément
   */
  getBothLinks(params: { phoneNumber: string; message: string; countryCode?: string }): {
    mobile: string;
    desktop: string;
  } {
    const { phoneNumber, message, countryCode } = params;

    const cleanPhone = this.cleanPhoneNumber(phoneNumber, countryCode);
    const encodedMessage = encodeURIComponent(message);

    return {
      mobile: `https://wa.me/${cleanPhone}?text=${encodedMessage}`,
      desktop: `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedMessage}`,
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // PURCHASE ORDERS - BONS DE COMMANDE
  // ═══════════════════════════════════════════════════════════════

  /**
   * Génère un lien WhatsApp pour envoyer un bon de commande
   */
  generatePurchaseOrderLink(
    supplierName: string,
    phoneNumber: string,
    orderNumber: string,
    totalAmount: number,
    currency: string = 'FCFA',
    pdfUrl?: string,
  ): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    const message = this.buildPurchaseOrderMessage(
      supplierName,
      orderNumber,
      totalAmount,
      currency,
      pdfUrl,
    );

    return this.generateWhatsAppLink({ phoneNumber, message });
  }

  private buildPurchaseOrderMessage(
    supplierName: string,
    orderNumber: string,
    totalAmount: number,
    currency: string,
    pdfUrl?: string,
  ): string {
    const formattedAmount = this.formatCurrency(totalAmount, currency);

    let message = `Bonjour ${supplierName}, 👋\n\n`;
    message += `Nous sommes ${this.appName} et nous aimerions passer une commande.\n\n`;
    message += `📋 Bon de commande n°${orderNumber}\n`;
    message += `💰 Montant total : ${formattedAmount}\n\n`;

    if (pdfUrl) {
      message += `📄 Détails : ${pdfUrl}\n\n`;
    }

    message += `Merci de confirmer la disponibilité et le délai de livraison.\n\n`;
    message += `Cordialement, 😊`;

    return message;
  }

  /**
   * Génère un message de rappel pour commande en retard
   */
  generateOrderReminderLink(
    phoneNumber: string,
    supplierName: string,
    orderNumber: string,
    daysOverdue: number,
  ): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    let message = `Bonjour ${supplierName}, 👋\n\n`;
    message += `Petit rappel concernant notre commande ${orderNumber}`;

    if (daysOverdue > 0) {
      message += ` qui devait être livrée il y a ${daysOverdue} jour(s).\n\n`;
    } else {
      message += `.\n\n`;
    }

    message += `Pouvez-vous nous donner une mise à jour ?\n\n`;
    message += `Merci ! 😊`;

    return this.generateWhatsAppLink({ phoneNumber, message });
  }

  /**
   * Génère un message de confirmation de réception
   */
  generateDeliveryConfirmationLink(
    phoneNumber: string,
    supplierName: string,
    orderNumber: string,
  ): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    let message = `Bonjour ${supplierName}, 👋\n\n`;
    message += `Nous confirmons la réception de la commande ${orderNumber}.\n\n`;
    message += `Merci pour votre service ! 😊`;

    return this.generateWhatsAppLink({ phoneNumber, message });
  }

  // ═══════════════════════════════════════════════════════════════
  // EMPLOYEE INVITATIONS - INVITATIONS EMPLOYÉS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Génère un lien WhatsApp pour inviter un employé
   */
  generateEmployeeInviteLink(
    phoneNumber: string,
    storeName: string,
    inviterName: string,
    roleName: string,
    invitationToken: string,
  ): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    const invitationUrl = `${this.frontendUrl}/invitation/accept/${invitationToken}`;

    let message = `Bonjour ! 👋\n\n`;
    message += `${inviterName} vous invite à rejoindre la boutique "${storeName}" sur ${this.appName}.\n\n`;
    message += `📋 Rôle : ${roleName}\n\n`;
    message += `Pour accepter l'invitation, cliquez sur le lien ci-dessous :\n`;
    message += `${invitationUrl}\n\n`;
    message += `Bienvenue dans l'équipe ! 🎉`;

    return this.generateWhatsAppLink({ phoneNumber, message });
  }

  /**
   * Génère un message de rappel d'invitation
   */
  generateInvitationReminderLink(
    phoneNumber: string,
    storeName: string,
    inviterName: string,
    invitationToken: string,
  ): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    const invitationUrl = `${this.frontendUrl}/invitation/accept/${invitationToken}`;

    let message = `Bonjour ! 👋\n\n`;
    message += `Rappel : ${inviterName} vous a invité(e) à rejoindre "${storeName}".\n\n`;
    message += `Lien d'invitation :\n`;
    message += `${invitationUrl}\n\n`;
    message += `À bientôt ! 😊`;

    return this.generateWhatsAppLink({ phoneNumber, message });
  }

  // ═══════════════════════════════════════════════════════════════
  // SALES - VENTES (POUR CLIENTS)
  // ═══════════════════════════════════════════════════════════════

  /**
   * Génère un lien pour envoyer une facture client
   */
  generateInvoiceLink(
    phoneNumber: string,
    customerName: string,
    invoiceNumber: string,
    totalAmount: number,
    currency: string = 'FCFA',
    invoiceUrl?: string,
  ): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    const formattedAmount = this.formatCurrency(totalAmount, currency);

    let message = `Bonjour ${customerName}, 👋\n\n`;
    message += `Merci pour votre achat chez ${this.appName} !\n\n`;
    message += `📋 Facture n°${invoiceNumber}\n`;
    message += `💰 Montant total : ${formattedAmount}\n\n`;

    if (invoiceUrl) {
      message += `📄 Facture : ${invoiceUrl}\n\n`;
    }

    message += `Merci de votre confiance ! 😊`;

    return this.generateWhatsAppLink({ phoneNumber, message });
  }

  /**
   * Génère un message de rappel de paiement
   */
  generatePaymentReminderLink(
    phoneNumber: string,
    customerName: string,
    invoiceNumber: string,
    amountDue: number,
    currency: string = 'FCFA',
    daysOverdue: number,
  ): {
    whatsappLink: string;
    cleanPhoneNumber: string;
    success: boolean;
  } {
    const formattedAmount = this.formatCurrency(amountDue, currency);

    let message = `Bonjour ${customerName}, 👋\n\n`;
    message += `Rappel amical concernant la facture ${invoiceNumber}`;

    if (daysOverdue > 0) {
      message += ` en retard de ${daysOverdue} jour(s).\n\n`;
    } else {
      message += `.\n\n`;
    }

    message += `💰 Montant dû : ${formattedAmount}\n\n`;
    message += `Merci de régulariser votre paiement.\n\n`;
    message += `Cordialement 😊`;

    return this.generateWhatsAppLink({ phoneNumber, message });
  }

  // ═══════════════════════════════════════════════════════════════
  // UTILITIES - UTILITAIRES
  // ═══════════════════════════════════════════════════════════════

  /**
   * Nettoie et formate un numéro de téléphone
   */
  cleanPhoneNumber(phoneNumber: string, countryCode?: string): string {
    // Retirer tous les caractères non-numériques sauf le +
    let cleaned = phoneNumber.replace(/[^\d+]/g, '');

    // Si commence par +, retirer le +
    if (cleaned.startsWith('+')) {
      cleaned = cleaned.substring(1);
    }

    // Si commence par 0, retirer le 0 et ajouter le code pays
    if (cleaned.startsWith('0')) {
      cleaned = (countryCode || this.defaultCountryCode) + cleaned.substring(1);
    }

    // Si ne commence pas par un code pays, ajouter le code pays par défaut
    if (!this.startsWithCountryCode(cleaned)) {
      cleaned = (countryCode || this.defaultCountryCode) + cleaned;
    }

    return cleaned;
  }

  /**
   * Vérifie si un numéro commence par un code pays
   */
  private startsWithCountryCode(phoneNumber: string): boolean {
    // Liste des codes pays courants en Afrique
    const countryCodes = [
      '237', // Cameroun
      '242', // Congo
      '243', // RDC
      '225', // Côte d'Ivoire
      '221', // Sénégal
      '226', // Burkina Faso
      '223', // Mali
      '227', // Niger
      '229', // Bénin
      '228', // Togo
      '241', // Gabon
      '236', // Centrafrique
      '235', // Tchad
      '257', // Burundi
      '250', // Rwanda
      '256', // Ouganda
      '254', // Kenya
      '255', // Tanzanie
      '234', // Nigeria
      '233', // Ghana
      '27', // Afrique du Sud
    ];

    return countryCodes.some((code) => phoneNumber.startsWith(code));
  }

  /**
   * Valide un numéro de téléphone
   */
  isValidPhoneNumber(phoneNumber: string): boolean {
    // Doit être entre 10 et 15 chiffres
    const digitsOnly = phoneNumber.replace(/\D/g, '');
    return digitsOnly.length >= 10 && digitsOnly.length <= 15;
  }

  /**
   * Formate un montant avec devise
   */
  private formatCurrency(amount: number, currency: string): string {
    const formatted = new Intl.NumberFormat('fr-FR').format(amount);

    if (currency === 'FCFA' || currency === 'XAF') {
      return `${formatted} FCFA`;
    }

    return `${formatted} ${currency}`;
  }

  /**
   * Raccourcit un message trop long (WhatsApp limite à ~4096 caractères)
   */
  truncateMessage(message: string, maxLength: number = 4000): string {
    if (message.length <= maxLength) {
      return message;
    }

    return message.substring(0, maxLength - 3) + '...';
  }

  /**
   * Échapper les caractères spéciaux pour URL
   */
  escapeForUrl(text: string): string {
    return encodeURIComponent(text);
  }
}