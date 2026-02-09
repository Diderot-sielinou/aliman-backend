import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class AppConfigService {
  constructor(private readonly config: NestConfigService) {}

  // ═══════════════════════════════════════════════════════════════
  // APPLICATION
  // ═══════════════════════════════════════════════════════════════

  get appPort(): number {
    return this.config.get<number>('APP_PORT', 3000);
  }

  get appName(): string {
    return this.config.get<string>('appName', 'Alimana');
  }

  get defaultCountryCode(): string {
    return this.config.get<string>('defaultCountryCode', '237');
  }

  get nodeEnv(): string {
    return this.config.get<string>('NODE_ENV', 'development');
  }

  get appUrl(): string {
    return this.config.get<string>('APP_URL', 'http://localhost:3000');
  }

  get frontendUrl(): string {
    return this.config.get<string>('FRONTEND_URL', 'http://localhost:3001');
  }

  get backendUrl(): string {
    return this.config.get<string>('BACKEND_URL', 'http://localhost:3000');
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }

  // ═══════════════════════════════════════════════════════════════
  // DATABASE
  // ═══════════════════════════════════════════════════════════════

  get dbHost(): string {
    return this.config.get<string>('DB_HOST', 'localhost');
  }

  get dbPort(): number {
    return this.config.get<number>('DB_PORT', 5432);
  }

  get dbUsername(): string {
    return this.config.get<string>('DB_USERNAME', 'postgres');
  }

  get dbPassword(): string {
    return this.config.get<string>('DB_PASSWORD', '');
  }

  get dbName(): string {
    return this.config.get<string>('DB_NAME', 'alimanadb');
  }

  get databaseUrl(): string | undefined {
    return this.config.get<string>('DATABASE_URL');
  }

  get typeormLogging(): boolean {
    return this.config.get<boolean>('TYPEORM_LOGGING', false);
  }

  // ═══════════════════════════════════════════════════════════════
  // JWT / AUTHENTICATION
  // ═══════════════════════════════════════════════════════════════

  get jwtSecret(): string {
    return this.config.get<string>('JWT_SECRET', 'your-secret-key-change-in-production');
  }

  get jwtAccessTokenExpiration(): string {
    return this.config.get<string>('JWT_ACCESS_TOKEN_EXPIRATION', '15m');
  }

  get jwtRefreshTokenExpiration(): string {
    return this.config.get<string>('JWT_REFRESH_TOKEN_EXPIRATION', '7d');
  }

  get jwtAccessTokenExpirationMs(): number {
    return this.config.get<number>('JWT_ACCESS_TOKEN_EXPIRATION_MS', 900000); // 15 minutes
  }

  get jwtRefreshTokenExpirationMs(): number {
    return this.config.get<number>('JWT_REFRESH_TOKEN_EXPIRATION_MS', 604800000); // 7 days
  }

  /**
   * Retourne l'expiration du JWT access token en SECONDES (nombre)
   */
  get jwtAccessTokenExpirationSeconds(): number {
    const value = this.jwtAccessTokenExpiration;
    return this.parseTimeToSeconds(value);
  }

  /**
   * Retourne l'expiration du refresh token en SECONDES
   */
  get jwtRefreshTokenExpirationSeconds(): number {
    const value = this.jwtRefreshTokenExpiration;
    return this.parseTimeToSeconds(value);
  }

  // ═══════════════════════════════════════════════════════════════
  // GOOGLE OAUTH
  // ═══════════════════════════════════════════════════════════════

  get googleClientId(): string | undefined {
    return this.config.get<string>('GOOGLE_CLIENT_ID');
  }

  get googleClientSecret(): string | undefined {
    return this.config.get<string>('GOOGLE_CLIENT_SECRET');
  }

  get googleCallbackUrl(): string {
    return this.config.get<string>(
      'GOOGLE_CALLBACK_URL',
      'http://localhost:3000/api/auth/google/callback',
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // EMAIL / RESEND
  // ═══════════════════════════════════════════════════════════════

  get resendApiKey(): string | undefined {
    return this.config.get<string>('RESEND_API_KEY');
  }

  get resendSenderEmail(): string {
    return this.config.get<string>('RESEND_SENDER_EMAIL', 'noreply@alimana.cc');
  }

  // ═══════════════════════════════════════════════════════════════
  // MAILING (SMTP)
  // ═══════════════════════════════════════════════════════════════

  get mailHost(): string | undefined {
    return this.config.get<string>('MAIL_HOST');
  }

  get mailPort(): number {
    return this.config.get<number>('MAIL_PORT', 587);
  }

  get mailUser(): string | undefined {
    return this.config.get<string>('MAIL_USER');
  }

  get mailPassword(): string | undefined {
    return this.config.get<string>('MAIL_PASSWORD');
  }

  // ═══════════════════════════════════════════════════════════════
  // CLOUDINARY
  // ═══════════════════════════════════════════════════════════════

  get cloudinaryCloudName(): string | undefined {
    return this.config.get<string>('CLOUDINARY_CLOUD_NAME');
  }

  get cloudinaryApiKey(): string | undefined {
    return this.config.get<string>('CLOUDINARY_API_KEY');
  }

  get cloudinaryApiSecret(): string | undefined {
    return this.config.get<string>('CLOUDINARY_API_SECRET');
  }

  // ═══════════════════════════════════════════════════════════════
  // GEMINI AI
  // ═══════════════════════════════════════════════════════════════

  get geminiApiKey(): string | undefined {
    return this.config.get<string>('GEMINI_API_KEY');
  }

  // ═══════════════════════════════════════════════════════════════
  // SMS / TWILIO
  // ═══════════════════════════════════════════════════════════════

  get smsProvider(): string {
    return this.config.get<string>('SMS_PROVIDER', 'twilio');
  }

  get twilioAccountSid(): string | undefined {
    return this.config.get<string>('TWILIO_ACCOUNT_SID');
  }

  get twilioAuthToken(): string | undefined {
    return this.config.get<string>('TWILIO_AUTH_TOKEN');
  }

  get twilioPhoneNumber(): string | undefined {
    return this.config.get<string>('TWILIO_PHONE_NUMBER');
  }

  // ═══════════════════════════════════════════════════════════════
  // APPLICATION SETTINGS
  // ═══════════════════════════════════════════════════════════════

  get defaultCurrency(): string {
    return this.config.get<string>('DEFAULT_CURRENCY', 'XAF');
  }

  get timezone(): string {
    return this.config.get<string>('TZ', 'Africa/Douala');
  }

  // ═══════════════════════════════════════════════════════════════
  // RATE LIMITING
  // ═══════════════════════════════════════════════════════════════

  get throttleLimit(): number {
    return this.config.get<number>('THROTTLE_LIMIT', 100);
  }

  get throttleAuthLimit(): number {
    return this.config.get<number>('THROTTLE_AUTH_LIMIT', 5);
  }

  get throttleShortLimit(): number {
    return this.config.get<number>('THROTTLE_SHORT_LIMIT', 10);
  }

  get skipThrottle(): boolean {
    return this.config.get<boolean>('SKIP_THROTTLE', false);
  }

  // ═══════════════════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════════════════

  /**
   * Parse une durée au format '15m', '1h', '7d' en secondes
   */
  private parseTimeToSeconds(duration: string): number {
    // Si c'est déjà un nombre
    if (/^\d+$/.test(duration)) {
      return parseInt(duration, 10);
    }

    // Parser les formats comme '15m', '1h', '7d', '900s'
    const match = duration.match(/^(\d+)([smhd])$/);

    if (!match) {
      console.warn(`Invalid duration format: ${duration}, using 900s default`);
      return 900; // 15 minutes par défaut
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    const multipliers: Record<string, number> = {
      s: 1, // secondes
      m: 60, // minutes
      h: 3600, // heures
      d: 86400, // jours
    };

    return value * (multipliers[unit] || 1);
  }

  /**
   * Vérifie si une variable d'environnement est définie
   */
  has(key: string): boolean {
    return this.config.get(key) !== undefined;
  }

  /**
   * Obtient une valeur avec un type générique
   */
  get<T = any>(key: string, defaultValue: T): T | undefined {
    return this.config.get<T>(key, defaultValue);
  }

  /**
   * Vérifie si toutes les variables critiques sont définies
   */
  validateCriticalEnvVars(): void {
    const criticalVars = [
      'DB_HOST',
      'DB_PORT',
      'DB_USERNAME',
      'DB_PASSWORD',
      'DB_NAME',
      'JWT_SECRET',
    ];

    const missing = criticalVars.filter((varName) => !this.has(varName));

    if (missing.length > 0) {
      throw new Error(`Missing critical environment variables: ${missing.join(', ')}`);
    }
  }
}
