import { LS_KEYS } from '../config/app';
import type { ChatMessage } from '../types';

/** Evento disparado quando o usuário marca o chat como visto. */
export const CHAT_SEEN_EVENT = 'righub:chat-seen';

/** Timestamp (ms) do último "visto" do chat. */
export function getChatLastSeen(): number {
  try {
    const raw = localStorage.getItem(LS_KEYS.chatSeen);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

/** Marca o chat como visto agora (ou num instante específico) e avisa a UI. */
export function markChatSeen(at: number = Date.now()): void {
  try {
    localStorage.setItem(LS_KEYS.chatSeen, String(at));
  } catch {
    // ignora localStorage indisponível
  }
  try {
    window.dispatchEvent(new Event(CHAT_SEEN_EVENT));
  } catch {
    // ignora
  }
}

/** Quantas mensagens de outras pessoas chegaram depois do último "visto". */
export function countUnreadChat(messages: ChatMessage[], myId: string | null | undefined): number {
  const seen = getChatLastSeen();
  return messages.filter((m) => m.user_id !== myId && new Date(m.created_at).getTime() > seen).length;
}

/** Última mensagem da lista já ordenada por data. */
export function latestChatMessage(messages: ChatMessage[]): ChatMessage | null {
  return messages.length ? messages[messages.length - 1] : null;
}

/** "48 KB" / "2,1 MB". */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

/** Segundos → "0:14". */
export function formatDuration(seconds: number | null | undefined): string {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${String(rest).padStart(2, '0')}`;
}

/** ISO → "HH:mm". */
export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** Rótulo do separador de data: Hoje / Ontem / dd/mm/aaaa. */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Mesmo dia? (usado para separadores de data). */
export function sameDay(a: string, b: string): boolean {
  const da = new Date(a);
  const db = new Date(b);
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return false;
  return da.toDateString() === db.toDateString();
}
