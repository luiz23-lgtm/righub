import { LS_KEYS } from '../config/app';
import type { Notice, NoticeCategory } from '../types';

/** Evento disparado quando o usuário marca os avisos como vistos. */
export const NOTICES_SEEN_EVENT = 'righub:notices-seen';

export interface NoticeCategoryMeta {
  value: NoticeCategory;
  /** Rótulo do chip. */
  label: string;
  emoji: string;
  /** Classes tailwind do chip. */
  chipClass: string;
}

/** Categorias de aviso (chips opcionais do formulário). */
export const NOTICE_CATEGORIES: NoticeCategoryMeta[] = [
  { value: 'ausencia', label: 'Não vou poder', emoji: '🚶', chipClass: 'bg-warning-container text-on-warning-container' },
  { value: 'online', label: 'Tô de volta', emoji: '🟢', chipClass: 'bg-success-container text-on-success-container' },
  { value: 'pc', label: 'PC parado', emoji: '🔧', chipClass: 'bg-secondary-container text-on-secondary-container' },
  { value: 'geral', label: 'Geral', emoji: '📢', chipClass: 'bg-surface-elevated border border-outline text-on-surface-secondary' },
  { value: 'urgente', label: 'Importante', emoji: '⚠️', chipClass: 'bg-danger-container text-on-danger-container' },
];

export function categoryMeta(value: NoticeCategory): NoticeCategoryMeta {
  return NOTICE_CATEGORIES.find((c) => c.value === value) ?? NOTICE_CATEGORIES[3];
}

export interface NoticeValidity {
  value: string;
  label: string;
  /** Horas a partir de agora (`null` = sem validade / fim do dia). */
  hours: number | null;
  /** Expira ao fim do dia atual. */
  endOfDay?: boolean;
}

/** Opções de validade automática (padrão `24h`). */
export const NOTICE_VALIDITIES: NoticeValidity[] = [
  { value: 'today', label: 'Hoje (fim do dia)', hours: null, endOfDay: true },
  { value: '24h', label: '24h', hours: 24 },
  { value: '3d', label: '3 dias', hours: 72 },
  { value: '7d', label: '7 dias', hours: 168 },
  { value: 'none', label: 'Sem validade', hours: null },
];

/** Calcula o `expires_at` (ISO) a partir de uma opção de validade. */
export function expiresAtFor(validity: string, from: Date = new Date()): string | null {
  const opt = NOTICE_VALIDITIES.find((v) => v.value === validity) ?? NOTICE_VALIDITIES[1];
  if (opt.endOfDay) {
    const end = new Date(from);
    end.setHours(23, 59, 59, 999);
    return end.toISOString();
  }
  if (!opt.hours) return null;
  return new Date(from.getTime() + opt.hours * 3_600_000).toISOString();
}

/** Aviso ativo (sem validade ou ainda não expirou). */
export function isNoticeActive(n: Notice, now: number = Date.now()): boolean {
  if (!n.expires_at) return true;
  const t = new Date(n.expires_at).getTime();
  return Number.isNaN(t) ? true : t > now;
}

/* ------------------- "visto" (última vez que olhou os avisos) ------------------- */

/** Timestamp (ms) do último "visto" dos avisos. */
export function getNoticesSeen(): number {
  try {
    const raw = localStorage.getItem(LS_KEYS.noticesSeen);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

/** Marca os avisos como vistos agora (ou num instante específico) e avisa a UI. */
export function markNoticesSeen(at: number = Date.now()): void {
  try {
    localStorage.setItem(LS_KEYS.noticesSeen, String(at));
  } catch {
    // ignora localStorage indisponível
  }
  try {
    window.dispatchEvent(new Event(NOTICES_SEEN_EVENT));
  } catch {
    // ignora
  }
}

/** Avisos ativos de outras pessoas que chegaram depois do último "visto". */
export function countUnreadNotices(notices: Notice[], myId: string | null | undefined): number {
  const seen = getNoticesSeen();
  return notices.filter(
    (n) => n.user_id !== myId && isNoticeActive(n) && new Date(n.created_at).getTime() > seen,
  ).length;
}
