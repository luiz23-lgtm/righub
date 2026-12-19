import type { Game, PriceLog, Setup, SetupComment, Upgrade, BoardPost } from '../types';

/**
 * XP da Bancada — 100% calculado no frontend a partir dos dados já carregados.
 * Não existe tabela de XP: evita spam e mantém o banco enxuto.
 */

/** Quanto cada conquista vale. */
export const XP_RULES = {
  setup: 100,
  upgrade: 50,
  game: 20,
  gameFinished: 40,
  promo: 25,
  post: 20,
  comment: 10,
} as const;

export interface Patente {
  /** Nome da patente exibida. */
  label: string;
  /** XP mínimo para alcançar. */
  min: number;
  /** Emoji do selo. */
  emoji: string;
}

/** Curioso → Montador → Técnico de Bairro → Especialista → Lenda da Bancada. */
export const PATENTES: Patente[] = [
  { label: 'Curioso', min: 0, emoji: '🔰' },
  { label: 'Montador', min: 120, emoji: '🔧' },
  { label: 'Técnico de Bairro', min: 300, emoji: '🛠️' },
  { label: 'Especialista', min: 600, emoji: '🧠' },
  { label: 'Lenda da Bancada', min: 1000, emoji: '👑' },
];

export interface XpResult {
  xp: number;
  patente: Patente;
  /** Próxima patente (null quando já é Lenda). */
  next: Patente | null;
  /** XP necessário para a próxima patente (null quando já é Lenda). */
  nextAt: number | null;
  /** Progresso 0–1 dentro da patente atual. */
  progress: number;
}

/** Calcula a patente correspondente a um XP. */
export function patenteFor(xp: number): Patente {
  let current = PATENTES[0];
  for (const p of PATENTES) {
    if (xp >= p.min) current = p;
  }
  return current;
}

/** Monta o resultado completo (XP, patente, progresso) a partir de um total. */
export function xpResult(xp: number): XpResult {
  const total = Math.max(0, Math.floor(xp));
  const patente = patenteFor(total);
  const idx = PATENTES.indexOf(patente);
  const next = PATENTES[idx + 1] ?? null;
  if (!next) return { xp: total, patente, next: null, nextAt: null, progress: 1 };
  const span = next.min - patente.min;
  const progress = span > 0 ? Math.min(1, Math.max(0, (total - patente.min) / span)) : 0;
  return { xp: total, patente, next, nextAt: next.min, progress };
}

export interface XpData {
  setups: Setup[];
  upgrades: Upgrade[];
  games: Game[];
  priceLogs: PriceLog[];
  posts: BoardPost[];
  comments: SetupComment[];
}

/** XP de um membro específico, com base nos dados reais carregados. */
export function xpForUser(userId: string | null | undefined, data: XpData): XpResult {
  if (!userId) return xpResult(0);
  const xp =
    data.setups.filter((s) => s.user_id === userId).length * XP_RULES.setup +
    data.upgrades.filter((u) => u.user_id === userId).length * XP_RULES.upgrade +
    data.games.filter((g) => g.user_id === userId).length * XP_RULES.game +
    data.games.filter((g) => g.user_id === userId && g.status === 'finished').length * XP_RULES.gameFinished +
    data.priceLogs.filter((p) => p.user_id === userId).length * XP_RULES.promo +
    data.posts.filter((p) => p.user_id === userId).length * XP_RULES.post +
    data.comments.filter((c) => c.user_id === userId).length * XP_RULES.comment;
  return xpResult(xp);
}
