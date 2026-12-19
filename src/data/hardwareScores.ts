/**
 * Pontuação aproximada de hardware (100% frontend).
 * Funciona mesmo se só a CPU estiver preenchida, usando fallback por palavras-chave.
 */

export interface HardwareScore {
  score: number;
  label: string;
}

interface ScoreRule {
  match: RegExp;
  score: number;
  label: string;
}

const CPU_RULES: ScoreRule[] = [
  { match: /(14900|13900|14700|13700|12900|12700)/, score: 220, label: 'CPU high-end Intel' },
  { match: /(9800x3d|9950x|9700x|9600x|7950x3d|7900x3d|7800x3d|5950x)/, score: 230, label: 'CPU high-end AMD' },
  { match: /(7700x3d|7600x|5800x3d|5900x|5700x3d|5600x3d)/, score: 200, label: 'CPU gamer AMD' },
  { match: /(5800x|5700x|5600x|5600|5500|12400|12490|13400|14400)/, score: 160, label: 'CPU mid AMD/Intel' },
  { match: /(4600g|5600g|5600gt|5700g|8600g|8700g|3200g|2400g)/, score: 120, label: 'APU com vídeo integrado' },
  { match: /(i3|10100|10105|12100|ryzen 3|3100|4100)/, score: 90, label: 'CPU de entrada' },
  { match: /(i5-8|i5-9|i7-7|i7-8|ryzen 5 2|ryzen 5 3)/, score: 70, label: 'CPU antiga' },
];

const GPU_RULES: ScoreRule[] = [
  { match: /(4090|4080|7900 xtx|7900 xt|3090|6950)/, score: 300, label: 'GPU topo de linha' },
  { match: /(4070|3080|6800|7800 xt|7900 gre)/, score: 240, label: 'GPU high-end' },
  { match: /(3060|4060|2070|5700|6600|6700|7600|7700 xt)/, score: 180, label: 'GPU mid-range' },
  { match: /(1650|1660|3050|5500|6500|2060|1050|1050 ti)/, score: 110, label: 'GPU de entrada' },
  { match: /(rtx 4050|gtx 1650 mobile|mobile)/, score: 120, label: 'GPU de notebook' },
  { match: /(vega|radeon graphics|uhd|iris|integrado|igpu)/, score: 40, label: 'Vídeo integrado' },
];

const STORAGE_RULES: ScoreRule[] = [
  { match: /(nvme|gen4|gen3|m\.2)/, score: 40, label: 'SSD NVMe' },
  { match: /(ssd|sata)/, score: 25, label: 'SSD SATA' },
  { match: /(hd|hdd|mecânico|mecanico)/, score: 5, label: 'HD mecânico' },
];

function scoreByRules(value: string | null | undefined, rules: ScoreRule[]): HardwareScore | null {
  const v = (value ?? '').toLowerCase();
  if (!v.trim()) return null;
  for (const rule of rules) {
    if (rule.match.test(v)) return { score: rule.score, label: rule.label };
  }
  // Fallback inteligente: tenta extrair números (ex: "RTX 5090", "Ryzen 9 9950X").
  const num = Number((v.match(/\d{3,4}/) ?? [])[0]);
  if (Number.isFinite(num) && num > 0) {
    return { score: Math.min(300, Math.round(num / 3)), label: 'Peça não catalogada' };
  }
  return { score: 60, label: 'Peça não catalogada' };
}

export function scoreCpu(cpu: string | null | undefined): HardwareScore {
  return scoreByRules(cpu, CPU_RULES) ?? { score: 0, label: 'Não informado' };
}

export function scoreGpu(gpu: string | null | undefined): HardwareScore {
  return scoreByRules(gpu, GPU_RULES) ?? { score: 40, label: 'Vídeo integrado' };
}

export function scoreRam(ramGb: number | null | undefined, ramInfo?: string | null): HardwareScore {
  let gb = ramGb ?? null;
  if (gb === null && ramInfo) {
    const m = ramInfo.match(/(\d{1,3})\s*gb/i);
    if (m) gb = Number(m[1]);
  }
  if (gb === null || !Number.isFinite(gb) || gb <= 0) return { score: 0, label: 'Não informado' };
  const base = Math.min(120, gb * 7);
  const dual = /(dual|2x|kit)/i.test(ramInfo ?? '') ? 20 : 0;
  return { score: base + dual, label: `${gb} GB` };
}

export function scoreStorage(storage: string | null | undefined): HardwareScore {
  return scoreByRules(storage, STORAGE_RULES) ?? { score: 10, label: 'Não informado' };
}

export function scoreMonitor(hz: number | null | undefined): HardwareScore {
  if (hz === null || hz === undefined || !Number.isFinite(hz) || hz <= 0) {
    return { score: 0, label: 'Não informado' };
  }
  if (hz >= 240) return { score: 40, label: `${hz} Hz` };
  if (hz >= 144) return { score: 30, label: `${hz} Hz` };
  if (hz >= 100) return { score: 18, label: `${hz} Hz` };
  return { score: 6, label: `${hz} Hz` };
}
