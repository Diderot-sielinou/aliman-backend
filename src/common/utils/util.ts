/**
 * Convertit une durée string en secondes
 * @param duration - Format: '15m', '1h', '7d', '900s' ou '900'
 * @returns Nombre de secondes
 */
export function parseExpiration(duration: string | undefined): number {
  if (!duration) return 86400; // Par défaut 1 jour

  // Si c'est déjà un nombre pur
  if (/^\d+$/.test(duration)) {
    return parseInt(duration, 10);
  }

  // Parser les formats comme '15m', '1h', '7d', '900s'
  const match = duration.match(/^(\d+)([smhd])$/);
  
  if (!match) {
    console.warn(`Format de durée invalide: ${duration}, utilisation de 1 jour par défaut`);
    return 86400;
  }

  const value = parseInt(match[1], 10);
  const unit = match[2];

  const multipliers: Record<string, number> = {
    s: 1,        // secondes
    m: 60,       // minutes
    h: 3600,     // heures
    d: 86400,    // jours
  };

  return value * (multipliers[unit] || 1);
}