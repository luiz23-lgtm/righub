import type { Setup } from '../types';

/**
 * Veredito Sincerão: detector de gargalo zoado.
 * Cada regra só dispara se os campos necessários estiverem preenchidos.
 */
interface Rule {
  id: string;
  test: (s: Setup) => boolean;
  verdict: string;
}

const RULES: Rule[] = [
  {
    id: 'ferrari-tanque-biz',
    test: (s) => hasStrongGpu(s) && (s.ram_gb ?? 999) <= 8,
    verdict: '⚠️ Motor de Ferrari com tanque de Biz — essa RAM vai segurar tua GPU.',
  },
  {
    id: 'fps-desperdicado',
    test: (s) => hasStrongGpu(s) && (s.monitor_hz ?? 999) <= 60,
    verdict: 'Tá desperdiçando FPS, irmão. GPU forte com monitor 60 Hz é crime.',
  },
  {
    id: 'monitor-f1',
    test: (s) => s.category === 'igpu' && (s.monitor_hz ?? 0) >= 144,
    verdict: 'Monitor de piloto de F1 esperando o motor V8 chegar (a GPU).',
  },
  {
    id: 'gpu-fraco-cpu-forte',
    test: (s) => hasStrongCpu(s) && (s.category === 'igpu' || isWeakGpu(s.gpu)),
    verdict: 'CPU de foguete empurrando bicicleta: falta uma GPU dedicada aí.',
  },
  {
    id: 'equilibrado',
    test: (s) => hasStrongGpu(s) && (s.ram_gb ?? 0) >= 16 && (s.monitor_hz ?? 0) >= 144,
    verdict: 'Equilibrado, pode dormir em paz. Esse setup tá redondo.',
  },
  {
    id: 'single-channel',
    test: (s) => s.category === 'igpu' && (s.ram_gb ?? 0) >= 8 && !/(dual|2x|kit)/i.test(s.ram_info ?? ''),
    verdict: 'Vídeo integrado em single channel sofre — um segundo pente muda tua vida.',
  },
  {
    id: 'fonte-suspeita',
    test: (s) => Boolean(s.gpu) && !isWeakGpu(s.gpu) && (s.psu ?? '').toLowerCase().includes('500'),
    verdict: 'Fonte de 500W com GPU parruda? Pede um up aí antes do cheiro de queimado.',
  },
  {
    id: 'hd-mecanico',
    test: (s) => /hd|hdd|mec/i.test(s.storage_info ?? ''),
    verdict: 'Ainda no HD mecânico? O Windows demora mais que tua paciência.',
  },
  {
    id: 'gabinete-forno',
    test: (s) => hasStrongGpu(s) && /(mancer|cv500|gen[ée]rico)/i.test(`${s.case_name ?? ''}`),
    verdict: 'GPU boa em gabinete forno = aquecedor de inverno. Cuida do airflow.',
  },
  {
    id: 'limpo-demais',
    test: (s) => Boolean(s.cooler) && /water|aio|liquid/i.test(s.cooler ?? '') && (s.ram_gb ?? 0) <= 8,
    verdict: 'Water cooler num PC de 8 GB de RAM: refrescando o gargalo com estilo.',
  },
];

function hasStrongGpu(s: Setup): boolean {
  const g = (s.gpu ?? '').toLowerCase();
  return /(4070|4080|4090|3080|3090|6800|7800|7900|6700|7700)/.test(g);
}
function hasStrongCpu(s: Setup): boolean {
  return /(5700x3d|5800x3d|5900x|5950x|7700|7800|7900|9800|9950|13700|13900|14700|14900)/i.test(
    s.cpu ?? '',
  );
}
function isWeakGpu(gpu: string | null): boolean {
  const g = (gpu ?? '').toLowerCase();
  if (!g.trim()) return true;
  return /(vega|integrad|uhd|iris|gt 1030|710|730)/.test(g);
}

export function vereditoSincerao(setup: Setup): string {
  for (const rule of RULES) {
    try {
      if (rule.test(setup)) return rule.verdict;
    } catch {
      // regra ignorada com segurança
    }
  }
  if (!setup.gpu || !setup.gpu.trim()) {
    return 'Vídeo integrado na veia: econômico e guerreiro, mas sem ilusão de 4K.';
  }
  return 'Sem gargalo criminoso detectado. Segue o jogo, soldado.';
}

/** Termômetro "Roda o Quê?" — estimativas por Power Score, ajustáveis via game_overrides. */
export const THERMOMETER_GAMES = [
  'Fortnite',
  'GTA RP',
  'Valorant',
  'Minecraft c/ Shaders',
  'Red Dead Redemption 2',
  'Cyberpunk 2077',
] as const;

export interface GameTier {
  label: string;
  className: string;
}

export function estimateGameTier(score: number, game: string): GameTier {
  // Fator de exigência por jogo (0 = leve, 1 = pesado).
  const demand: Record<string, number> = {
    Valorant: 0.15,
    Fortnite: 0.35,
    'GTA RP': 0.65,
    'Minecraft c/ Shaders': 0.6,
    'Red Dead Redemption 2': 0.8,
    'Cyberpunk 2077': 0.95,
  };
  const d = demand[game] ?? 0.5;
  // "Folga" = quão acima do exigido o PC está.
  const perf = score / 900;
  const margin = perf / (d + 0.2);

  if (margin >= 1.1) return { label: 'Liso 144+', className: 'bg-success-container text-on-success-container' };
  if (margin >= 0.7) return { label: '60 FPS sofrido', className: 'bg-warning-container text-on-warning-container' };
  if (margin >= 0.4) return { label: 'Modo Batata', className: 'bg-warning-container text-on-warning-container' };
  return { label: 'Vai de Vasco', className: 'bg-danger-container text-on-danger-container' };
}

/** Comparação divertida "PC da NASA vs PC da Xuxa". */
export function nasaVsXuxa(score: number): { nasaPercent: number; xuxaCount: number } {
  const nasaScore = 1500;
  const xuxaScore = 180;
  return {
    nasaPercent: Math.round((score / nasaScore) * 100),
    xuxaCount: Math.max(1, Math.round(score / xuxaScore)),
  };
}
