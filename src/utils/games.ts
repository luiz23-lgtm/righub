import type { GameGenre, GamePlatform, GameStatus } from '../types';

export interface StatusMeta {
  value: GameStatus;
  label: string;
  emoji: string;
  chipClass: string;
}

export const GAME_STATUSES: StatusMeta[] = [
  {
    value: 'want',
    label: 'Quero jogar',
    emoji: '🎯',
    chipClass: 'bg-primary-container text-on-primary-container',
  },
  {
    value: 'playing',
    label: 'Jogando agora',
    emoji: '🟢',
    chipClass: 'bg-success-container text-on-success-container',
  },
  {
    value: 'recent',
    label: 'Último jogado',
    emoji: '🕹️',
    chipClass: 'bg-surface-elevated border border-outline-strong text-on-surface-secondary',
  },
  {
    value: 'finished',
    label: 'Zerado 🏆',
    emoji: '🏆',
    chipClass: 'bg-warning-container text-on-warning-container',
  },
  {
    value: 'dropped',
    label: 'Dropado 💀',
    emoji: '💀',
    chipClass: 'bg-danger-container text-on-danger-container',
  },
];

export function statusMeta(status: GameStatus): StatusMeta {
  return GAME_STATUSES.find((s) => s.value === status) ?? GAME_STATUSES[0];
}

export const GAME_PLATFORMS: GamePlatform[] = ['PC', 'PS4', 'Crossplay', 'Console', 'Mobile'];

export const GAME_GENRES: GameGenre[] = ['Co-op', 'FPS', 'História', 'RP', 'Terror', 'Grátis'];

/** Filtros da aba Jogos. */
export type GameFilter = 'all' | GameStatus | 'coop';

export interface GameFilterMeta {
  value: GameFilter;
  label: string;
}

export const GAME_FILTERS: GameFilterMeta[] = [
  { value: 'all', label: 'Todos' },
  { value: 'want', label: 'Quero jogar' },
  { value: 'playing', label: 'Jogando agora' },
  { value: 'recent', label: 'Últimos jogados' },
  { value: 'finished', label: 'Zerados' },
  { value: 'coop', label: 'Co-op' },
];

/** Sugestões rápidas de plataforma/gênero para o cadastro veloz. */
export const QUICK_TITLE_SUGGESTIONS = [
  'Fortnite',
  'Valorant',
  'GTA RP',
  'Minecraft',
  'Rocket League',
  'Call of Duty: Warzone',
  'Elden Ring',
  'Red Dead Redemption 2',
];

/** Um jogo entra no sorteio se estiver em "Quero jogar" ou for Co-op. */
export function isDraftable(game: { status: GameStatus; is_coop: boolean }): boolean {
  return game.status === 'want' || game.is_coop;
}
