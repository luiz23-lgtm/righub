import type { Setup } from '../types';

export interface Badge {
  id: string;
  label: string;
  emoji: string;
}

/** Medalhas automáticas calculadas pelos dados disponíveis. */
export function computeBadges(setup: Setup, opts?: { upgradeCount?: number; promoCount?: number }): Badge[] {
  const badges: Badge[] = [];
  const gpu = (setup.gpu ?? '').toLowerCase();

  if (setup.category === 'igpu' || !gpu.trim() || /(vega|integrad|uhd|iris)/.test(gpu)) {
    badges.push({ id: 'soldado-igpu', label: 'Soldado do Vídeo Integrado', emoji: '🛡️' });
  }
  if (setup.has_rgb) {
    badges.push({ id: 'rgb', label: 'RGB = +20 FPS', emoji: '🌈' });
  }
  if (/(water|aio|liquid)/i.test(setup.cooler ?? '')) {
    badges.push({ id: 'wc', label: 'Water Cooler Club', emoji: '💧' });
  }
  if ((opts?.upgradeCount ?? 0) > 0) {
    badges.push({ id: 'primeiro-upgrade', label: 'Primeiro Upgrade', emoji: '🔧' });
  }
  if (setup.badge_team === '#SniperDePromo' || (opts?.promoCount ?? 0) > 0) {
    badges.push({ id: 'garimpeiro', label: 'Garimpeiro de Promo', emoji: '⛏️' });
  }
  if (setup.has_dual_boot) {
    badges.push({ id: 'dual-boot', label: 'Dual Boot Gang', emoji: '🐧' });
  }
  if ((setup.monitor_hz ?? 0) >= 144) {
    badges.push({ id: '144hz', label: 'Clube dos 144Hz+', emoji: '⚡' });
  }
  if (setup.total_cost !== null && setup.total_cost >= 8000) {
    badges.push({ id: 'investidor', label: 'Investidor de Guerra', emoji: '💰' });
  }
  if (/nvidia|rtx|gtx/i.test(gpu) && setup.badge_team === '#TeamAMD') {
    badges.push({ id: 'traidor', label: 'Traidor de Time', emoji: '🤝' });
  }

  return badges;
}
