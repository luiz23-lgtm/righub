import { ACAI_PRICE, PIZZA_PRICE } from '../config/app';

/** Converte qualquer valor em string segura exibível (nunca "null"/"undefined"/"NaN"). */
export function safeText(value: unknown, fallback = '—'): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return fallback;
    return String(value);
  }
  const s = String(value).trim();
  if (!s || s === 'null' || s === 'undefined' || s === 'NaN') return fallback;
  return s;
}

/** Formata um número em BRL. Retorna o fallback se o valor não for um número válido. */
export function formatBRL(value: number | null | undefined, fallback = 'Não informado'): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return fallback;
  return Number(value).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

/** Número "puro" para monospace (ex: 1.800 -> "1.800"). */
export function formatNumber(value: number | null | undefined, fallback = '—'): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return fallback;
  return Number(value).toLocaleString('pt-BR');
}

/** Converte R$ em pizzas (ex: "25,7 pizzas"). */
export function toPizzas(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  const pizzas = Number(value) / PIZZA_PRICE;
  return `${pizzas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} pizzas`;
}

/** Converte R$ em açaís. */
export function toAcai(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  const acai = Number(value) / ACAI_PRICE;
  return `${acai.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} açaís`;
}

/** Texto amigável de "há X". */
export function timeAgo(date: string | null | undefined, now = new Date()): string {
  if (!date) return '—';
  const then = new Date(date);
  if (Number.isNaN(then.getTime())) return '—';
  const diff = Math.max(0, now.getTime() - then.getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'ontem';
  if (d < 30) return `há ${d} dias`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `há ${mo} ${mo === 1 ? 'mês' : 'meses'}`;
  const y = Math.floor(mo / 12);
  return `há ${y} ${y === 1 ? 'ano' : 'anos'}`;
}

/** Data curta por extenso (ex: "12 nov 2026"). */
export function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    .replace('.', '');
}

/** Mês no formato YYYY-MM (usado na votação mensal). */
export function monthKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Iniciais do nick (máx. 2 letras). */
export function initials(nick: string | null | undefined): string {
  const s = safeText(nick, '?');
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Normaliza um número para int válido dentro de um intervalo (evita NaN). */
export function clampInt(
  value: unknown,
  min: number,
  max: number,
): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}

/** Converte campo de preço em número válido ou null. */
export function parsePrice(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/** Contagem regressiva curta até uma data (ex: "expira em 5h"). */
export function formatCountdown(date: string | null | undefined, now = new Date()): string {
  if (!date) return '';
  const target = new Date(date);
  if (Number.isNaN(target.getTime())) return '';
  const diff = target.getTime() - now.getTime();
  if (diff <= 0) return 'expirado';
  const min = Math.floor(diff / 60000);
  if (min < 60) return `expira em ${Math.max(1, min)} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `expira em ${h}h`;
  const d = Math.floor(h / 24);
  return `expira em ${d} ${d === 1 ? 'dia' : 'dias'}`;
}

/** Trim + colapso de espaços. */
export function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}
