/**
 * Configuração central do RigHub.
 * Tudo que é "ajustável" fica aqui para facilitar a manutenção.
 */

export const APP_NAME = 'RigHub';
export const APP_VERSION = '2.4.0';

/** Senha genérica da panela (usada só no Modo Demo / fallback local). */
export const CLUB_PASSWORD =
  (import.meta.env.VITE_CLUB_PASSWORD as string | undefined)?.trim() || 'righub2026';

/**
 * Código da Panela exigido no cadastro (chave `VITE_CLUB_PASSWORD`).
 * Quando a env está vazia, o cadastro NÃO exige código.
 */
export const CLUB_CODE = (import.meta.env.VITE_CLUB_PASSWORD as string | undefined)?.trim() ?? '';

/** Valores divertidos para a conversão de preços. */
export const PIZZA_PRICE = 70; // R$
export const ACAI_PRICE = 30; // R$

/** Cores de acento (usadas em gráficos e badges). */
export const ACCENTS = {
  primary: '#22D3EE',
  secondary: '#8B5CF6',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#F43F5E',
} as const;

/** Chaves de localStorage do Modo Demo. */
export const LS_KEYS = {
  db: 'righub:demo:db',
  session: 'righub:demo:session',
  turbo: 'righub:turbo-rgb',
  chatSeen: 'righub:chat:last_seen',
  noticesSeen: 'righub:notices:last_seen',
} as const;
