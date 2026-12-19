import type { Patente, Profile, RankedSetup, Setup, Upgrade } from '../types';
import {
  scoreCpu,
  scoreGpu,
  scoreMonitor,
  scoreRam,
  scoreStorage,
} from '../data/hardwareScores';

/** Power Score total (100% frontend, tolera campos vazios). */
export function computePowerScore(setup: Setup): number {
  const cpu = scoreCpu(setup.cpu);
  const gpu = setup.category === 'igpu' && !setup.gpu ? { score: 40 } : scoreGpu(setup.gpu);
  const ram = scoreRam(setup.ram_gb, setup.ram_info);
  const storage = scoreStorage(setup.storage_info);
  const monitor = scoreMonitor(setup.monitor_hz);
  const extras = (setup.has_rgb ? 5 : 0) + (setup.has_dual_boot ? 5 : 0);

  const total = cpu.score + gpu.score + ram.score + storage.score + monitor.score + extras;
  return Math.max(0, Math.round(total));
}

/** Patente visual a partir do Power Score. */
export function patenteFor(score: number): Patente {
  if (score >= 900) return 'NASA';
  if (score >= 700) return 'Platina';
  if (score >= 500) return 'Ouro';
  if (score >= 300) return 'Prata';
  return 'Bronze';
}

export function patenteClasses(patente: Patente): string {
  switch (patente) {
    case 'NASA':
      return 'bg-secondary-container text-on-secondary-container';
    case 'Platina':
      return 'bg-primary-container text-on-primary-container';
    case 'Ouro':
      return 'bg-warning-container text-on-warning-container';
    case 'Prata':
      return 'bg-surface-elevated border border-outline-strong text-on-surface-secondary';
    default:
      return 'bg-surface-elevated border border-warning/20 text-warning';
  }
}

/** Custo-benefício = Power Score / total_cost (só faz sentido com custo > 0). */
export function computeCostBenefit(score: number, totalCost: number | null): number | null {
  if (totalCost === null || !Number.isFinite(totalCost) || totalCost <= 0) return null;
  return Number((score / totalCost).toFixed(4));
}

export function computeEvolution(upgrades: Upgrade[]): { last90: number; total: number } {
  const total = upgrades.length;
  const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const last90 = upgrades.filter((u) => new Date(u.created_at).getTime() >= cutoff).length;
  return { last90, total };
}

export function buildRankedSetups(
  setups: Setup[],
  profiles: Profile[],
  upgradesBySetup: Record<string, Upgrade[]>,
): RankedSetup[] {
  const byId = new Map(profiles.map((p) => [p.id, p]));
  return setups.map((setup) => {
    const powerScore = computePowerScore(setup);
    const upgrades = upgradesBySetup[setup.id] ?? [];
    const { total } = computeEvolution(upgrades);
    return {
      setup,
      profile: byId.get(setup.user_id) ?? null,
      powerScore,
      patente: patenteFor(powerScore),
      costBenefit: computeCostBenefit(powerScore, setup.total_cost),
      evolutionPoints: total,
    };
  });
}

/** Resumo textual de specs para tabelas/listas. */
export function specsSummary(setup: Setup): string {
  const parts = [
    setup.cpu,
    setup.gpu && setup.gpu.trim() ? setup.gpu : 'Vídeo integrado',
    setup.ram_gb ? `${setup.ram_gb} GB` : null,
  ].filter(Boolean) as string[];
  return parts.join(' • ');
}
