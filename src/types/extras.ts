/**
 * Tipos do pacote "Extras da Tropa".
 * Arquivo 100% aditivo — nada aqui altera os tipos existentes em `types/index.ts`.
 * Regra: campos opcionais são `null | undefined` no banco e normalizados na UI.
 */

/* ===================== Presença ao vivo ===================== */

export type PresenceStatus = 'de_boa' | 'em_partida' | 'no_gabinete' | 'ausente';

/** Rótulos PT-BR dos status efêmeros de presença. */
export const PRESENCE_STATUS_LABEL: Record<PresenceStatus, string> = {
  de_boa: 'De boa',
  em_partida: 'Em partida',
  no_gabinete: 'No gabinete',
  ausente: 'Ausente',
};

/** Presença efêmera (Realtime Presence — zero escrita no banco). */
export interface PresenceUser {
  userId: string;
  nick: string;
  avatar_url: string | null;
  status: PresenceStatus;
}

/* ===================== Figurinhas ===================== */

export interface Sticker {
  id: string;
  user_id: string;
  name: string;
  image_url: string;
  created_at: string;
}

export interface StickerInput {
  user_id: string;
  name: string;
  image_url: string;
}

/* ===================== Soundboard ===================== */

export interface SoundboardClip {
  id: string;
  user_id: string;
  name: string;
  audio_url: string;
  created_at: string;
}

export interface SoundboardClipInput {
  user_id: string;
  name: string;
  audio_url: string;
}

/** Payload do broadcast de áudio (canal `righub-extras`). */
export interface SoundboardBroadcast {
  clipId: string;
  userId: string;
  nick: string;
  audioUrl: string;
}

/* ===================== Campeonatos ===================== */

export type TournamentFormat = 'mata-mata' | 'pontos-corridos';

export interface Tournament {
  id: string;
  user_id: string;
  name: string;
  game: string;
  format: TournamentFormat;
  participants: string[];
  champion: string | null;
  created_at: string;
}

export interface TournamentInput {
  user_id: string;
  name: string;
  game: string;
  format: TournamentFormat;
  participants: string[];
}

export interface TournamentMatch {
  id: string;
  tournament_id: string;
  round: number;
  position: number;
  player_a: string | null;
  player_b: string | null;
  score_a: number | null;
  score_b: number | null;
  winner: string | null;
  created_at: string;
}

export interface TournamentMatchInput {
  tournament_id: string;
  round: number;
  position: number;
  player_a: string | null;
  player_b: string | null;
}

/* ===================== Bolão (RigCoins) ===================== */

export interface Bet {
  id: string;
  user_id: string;
  question: string;
  options: string[];
  winning_option: number | null;
  /** Derivado no front: `open` enquanto `winning_option` for nulo. */
  closed: boolean;
  created_at: string;
}

export interface BetInput {
  user_id: string;
  question: string;
  options: string[];
}

export interface BetEntry {
  id: string;
  bet_id: string;
  user_id: string;
  option_index: number;
  amount: number;
  created_at: string;
}

export interface BetEntryInput {
  bet_id: string;
  user_id: string;
  option_index: number;
  amount: number;
}

/* ===================== Bingo Semanal ===================== */

export interface BingoTile {
  id: string;
  week_key: string;
  position: number;
  phrase: string;
  checked_by: string[];
  created_by: string;
  created_at: string;
}

/* ===================== Servidores ===================== */

export type ServerStatus = 'online' | 'manutencao' | 'mod_novo';

export interface GameServer {
  id: string;
  user_id: string;
  name: string;
  game: string;
  address: string;
  version: string | null;
  modpack: string | null;
  status: ServerStatus;
  last_backup: string | null;
  notes: string | null;
  created_at: string;
}

export interface GameServerInput {
  user_id: string;
  name: string;
  game: string;
  address: string;
  version?: string | null;
  modpack?: string | null;
  status: ServerStatus;
  last_backup?: string | null;
  notes?: string | null;
}

/* ===================== Vale a Pena? ===================== */

export type BuyVerdict = 'compra_ontem' | 'espera_promo' | 'furada';

export const BUY_VERDICT_LABEL: Record<BuyVerdict, string> = {
  compra_ontem: 'Compra ontem',
  espera_promo: 'Espera promo',
  furada: 'Furada ou golpe',
};

export interface BuyPoll {
  id: string;
  user_id: string;
  title: string;
  price: number | null;
  store: string | null;
  url: string | null;
  image_url: string | null;
  note: string | null;
  created_at: string;
}

export interface BuyPollInput {
  user_id: string;
  title: string;
  price?: number | null;
  store?: string | null;
  url?: string | null;
  image_url?: string | null;
  note?: string | null;
}

export interface BuyPollVote {
  id: string;
  poll_id: string;
  user_id: string;
  verdict: BuyVerdict;
  comment: string | null;
  created_at: string;
}

export interface BuyPollVoteInput {
  poll_id: string;
  user_id: string;
  verdict: BuyVerdict;
  comment?: string | null;
}

/* ===================== Rachar / Compra coletiva ===================== */

export type SplitKind = 'frete_gratis' | 'assinatura_host' | 'outro';

export const SPLIT_KIND_LABEL: Record<SplitKind, string> = {
  frete_gratis: 'Frete grátis',
  assinatura_host: 'Assinatura / Host',
  outro: 'Outro',
};

export interface GroupSplit {
  id: string;
  user_id: string;
  title: string;
  kind: SplitKind;
  target_amount: number;
  notes: string | null;
  created_at: string;
}

export interface GroupSplitInput {
  user_id: string;
  title: string;
  kind: SplitKind;
  target_amount: number;
  notes?: string | null;
}

export interface GroupSplitMember {
  id: string;
  split_id: string;
  user_id: string;
  item: string | null;
  amount: number;
  paid: boolean;
  created_at: string;
}

export interface GroupSplitMemberInput {
  split_id: string;
  user_id: string;
  item?: string | null;
  amount: number;
  paid?: boolean;
}

/* ===================== Manutenção / Temperaturas ===================== */

export type MaintenanceKind = 'limpeza' | 'pasta_termica' | 'formatacao' | 'upgrade' | 'outro';

export const MAINTENANCE_KIND_LABEL: Record<MaintenanceKind, string> = {
  limpeza: 'Limpeza',
  pasta_termica: 'Pasta térmica',
  formatacao: 'Formatação',
  upgrade: 'Upgrade',
  outro: 'Outro',
};

export interface MaintenanceLog {
  id: string;
  user_id: string;
  setup_id: string | null;
  kind: MaintenanceKind;
  cpu_idle: number | null;
  cpu_load: number | null;
  gpu_idle: number | null;
  gpu_load: number | null;
  note: string | null;
  logged_at: string;
  created_at: string;
}

export interface MaintenanceLogInput {
  user_id: string;
  setup_id?: string | null;
  kind: MaintenanceKind;
  cpu_idle?: number | null;
  cpu_load?: number | null;
  gpu_idle?: number | null;
  gpu_load?: number | null;
  note?: string | null;
  logged_at: string;
}

/* ===================== Checklist "Formatei / PC Novo" ===================== */

export interface PcChecklist {
  id: string;
  user_id: string;
  done_items: string[];
  updated_at: string;
}

/* ===================== Comandos do chat ===================== */

export type ChatCommandKind = 'dado' | 'moeda' | 'sortear' | 'spoiler' | 'enquete' | 'vs';

/** Payload validado embutido em mensagens de comando (prefixo `::cmd::`). */
export interface ChatCommandPayload {
  kind: ChatCommandKind;
  /** `/dado` */
  sides?: number;
  result?: number;
  /** `/moeda` */
  face?: string;
  /** `/sortear` | `/enquete` */
  options?: string[];
  picked?: string;
  question?: string;
  /** `/spoiler` */
  text?: string;
  /** `/vs` */
  target?: string;
}

/** Marcador seguro usado no conteúdo das mensagens de comando. */
export const CHAT_CMD_PREFIX = '::cmd::';
