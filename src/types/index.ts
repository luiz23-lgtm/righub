/**
 * Tipos globais do RigHub.
 * Regra: campos opcionais são `null | undefined` no banco e normalizados na UI
 * (nunca renderizamos "null", "undefined" ou "NaN").
 */

export type BadgeTeam = '#TeamAMD' | '#TeamIntel' | '#TeamNVIDIA' | '#SniperDePromo';

export type SetupCategory = 'igpu' | 'gpu' | 'notebook';

export type ArchetypeId =
  | 'sniper'
  | 'sommelier'
  | 'gambiarra'
  | 'cable'
  | 'minimalista';

export type Patente = 'Bronze' | 'Prata' | 'Ouro' | 'Platina' | 'NASA';

/** Status rápido exibido no card do setup. */
export type SetupStatus = string;

/** IDs de jogo/plataforma do membro (todos opcionais). */
export interface GameIds {
  steam?: string | null;
  epic?: string | null;
  discord?: string | null;
  riot?: string | null;
  psn?: string | null;
}

export interface Profile {
  id: string;
  nick: string;
  avatar_url: string | null;
  status_tag: string | null;
  archetype: ArchetypeId | null;
  /** IDs de jogos pra galera adicionar (jsonb nullable). */
  game_ids: GameIds | null;
  is_admin: boolean;
  created_at: string;
}

export interface Peripherals {
  mouse?: string | null;
  keyboard?: string | null;
  headset?: string | null;
  monitor?: string | null;
}

export interface Setup {
  id: string;
  user_id: string;
  title: string;
  photo_url: string | null;
  badge_team: BadgeTeam | null;
  category: SetupCategory;
  cpu: string;
  gpu: string | null;
  motherboard: string | null;
  ram_gb: number | null;
  ram_info: string | null;
  storage_info: string | null;
  psu: string | null;
  cooler: string | null;
  case_name: string | null;
  monitor_name: string | null;
  monitor_hz: number | null;
  total_cost: number | null;
  chair_preset: string | null;
  peripherals: Peripherals | null;
  best_buy: string | null;
  worst_buy: string | null;
  playing_now: string | null;
  last_cleaning_date: string | null;
  game_overrides: Record<string, string> | null;
  has_rgb: boolean;
  has_dual_boot: boolean;
  updated_at: string;
  created_at: string;
}

export interface Upgrade {
  id: string;
  setup_id: string;
  user_id: string;
  part_category: string;
  old_part: string | null;
  new_part: string;
  price_paid: number | null;
  photo_before_url: string | null;
  photo_after_url: string | null;
  note: string | null;
  created_at: string;
}

export interface WishlistItem {
  id: string;
  setup_id: string;
  user_id: string;
  name: string;
  target_price: number | null;
  category: string | null;
  store_url: string | null;
  purchased: boolean;
  created_at: string;
}

export interface PriceLog {
  id: string;
  user_id: string;
  part_name: string;
  normalized_key: string;
  store: string;
  price: number;
  url: string | null;
  created_at: string;
}

export type BoardPostType = 'dream' | 'idea' | 'poll' | 'quote' | 'news_debate';

export interface DreamChecklistItem {
  label: string;
  done: boolean;
}

export interface DreamMetadata {
  items: DreamChecklistItem[];
  budget?: number | null;
}

export interface PollMetadata {
  options: { label: string; votes: number }[];
  closesAt?: string | null;
}

export interface PostMetadata {
  tags?: string[];
  budget?: number | null;
  items?: DreamChecklistItem[];
  options?: { label: string; votes: number }[];
  link?: string | null;
  source?: string | null;
  emoji?: string | null;
  [key: string]: unknown;
}

export interface BoardPost {
  id: string;
  user_id: string;
  type: BoardPostType;
  title: string;
  content: string | null;
  metadata: PostMetadata | null;
  created_at: string;
}

export type BoardInteractionType = 'join_idea' | 'poll_vote';

export interface BoardInteraction {
  id: string;
  post_id: string;
  user_id: string;
  interaction_type: BoardInteractionType;
  choice: string | null;
  created_at: string;
}

export interface MonthlyVote {
  id: string;
  voter_id: string;
  setup_id: string;
  month_key: string;
  created_at: string;
}

export type ReactionTargetType = 'news' | 'setup' | 'post';

export interface Reaction {
  id: string;
  target_type: ReactionTargetType;
  target_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface Activity {
  id: string;
  user_id: string;
  action_type: string;
  summary: string;
  ref_id: string | null;
  created_at: string;
}

/* ============================ JOGOS ============================ */

export type GameStatus = 'want' | 'playing' | 'recent' | 'finished' | 'dropped';

export type GamePlatform = 'PC' | 'PS4' | 'Crossplay' | 'Console' | 'Mobile';

export type GameGenre =
  | 'Co-op'
  | 'FPS'
  | 'História'
  | 'RP'
  | 'Terror'
  | 'Grátis';

export interface Game {
  id: string;
  user_id: string;
  title: string;
  status: GameStatus;
  platform: GamePlatform | null;
  genre: GameGenre | null;
  cover_url: string | null;
  price: number | null;
  is_coop: boolean;
  rating: number | null;
  comment: string | null;
  played_at: string;
  created_at: string;
}

export interface GameInterest {
  id: string;
  game_id: string;
  user_id: string;
  created_at: string;
}

/** Jogo enriquecido para exibição (com quem topou jogar). */
export interface GameWithInterests extends Game {
  owner: NickLite | null;
  /** Perfis de quem marcou "Eu topo". */
  interested: NickLite[];
  /** O usuário logado já topou? */
  iAmInterested: boolean;
}

export interface NickLite {
  id: string;
  nick: string;
  avatar_url: string | null;
}

/* ============================ NOTÍCIAS ============================ */

export type NewsTag = '#BigTech' | '#Startups' | '#IA' | '#GPU' | '#CPU' | '#Lançamentos';

export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  tag: NewsTag;
  publishedAt: string;
  /** Resumo curto sem HTML (nullable). */
  summary?: string | null;
  /** URL de imagem de capa (nullable). */
  imageUrl?: string | null;
  /** Todas as tags aplicadas (a primeira é a principal). */
  tags?: string[];
}

/* ============================ CHAT ============================ */

export type ChatMessageType = 'text' | 'image' | 'audio' | 'file';

export interface ChatMessage {
  id: string;
  user_id: string;
  type: ChatMessageType;
  /** Texto ou legenda opcional (nullable). */
  content: string | null;
  /** URL pública no bucket `chat-media` (nullable). */
  media_url: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  /** Duração do áudio em segundos (nullable). */
  audio_duration: number | null;
  reply_to_id: string | null;
  created_at: string;
}

/** Entrada do formulário de mensagem (id/created_at gerados no serviço). */
export interface ChatMessageInput {
  user_id: string;
  type: ChatMessageType;
  content?: string | null;
  media_url?: string | null;
  file_name?: string | null;
  file_size?: number | null;
  mime_type?: string | null;
  audio_duration?: number | null;
  reply_to_id?: string | null;
}

/* ============================ AVISOS ============================ */

export type NoticeCategory = 'ausencia' | 'online' | 'pc' | 'geral' | 'urgente';

export interface Notice {
  id: string;
  user_id: string;
  category: NoticeCategory;
  content: string;
  /** Fim da validade (nullable = sem validade). */
  expires_at: string | null;
  created_at: string;
}

export interface NoticeInput {
  user_id: string;
  category: NoticeCategory;
  content: string;
  expires_at: string | null;
}

export interface NoticeAck {
  id: string;
  notice_id: string;
  user_id: string;
  created_at: string;
}

/* ======================= CHAT: reações e fixada ======================= */

export interface ChatReaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

/** Mensagem fixada (linha única, `id = 1`). */
export interface ChatPinned {
  id: number;
  message_id: string | null;
  pinned_by: string | null;
  pinned_at: string | null;
}

/* ======================= BORA CALL? (check-in) ======================= */

export interface CallSession {
  id: string;
  user_id: string;
  game_title: string;
  scheduled_for: string | null;
  note: string | null;
  is_active: boolean;
  created_at: string;
}

export type CallRsvpStatus = 'in' | 'late' | 'out';

export interface CallRsvp {
  id: string;
  session_id: string;
  user_id: string;
  status: CallRsvpStatus;
  created_at: string;
}

/* ======================= COMENTÁRIOS EM SETUPS ======================= */

export interface SetupComment {
  id: string;
  setup_id: string;
  upgrade_id: string | null;
  user_id: string;
  content: string;
  created_at: string;
}

/* ======================= NOTIFICAÇÕES (sininho) ======================= */

export interface AppNotification {
  id: string;
  recipient_id: string;
  actor_id: string;
  type: string;
  title: string;
  link: string;
  read: boolean;
  created_at: string;
}

export interface NotificationInput {
  recipient_id: string;
  actor_id: string;
  type: string;
  title: string;
  link: string;
}

/* ============================ UI ============================ */

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: { label: string; archetype: ArchetypeId }[];
}

/** Ranking computado de um setup (não persistido). */
export interface RankedSetup {
  setup: Setup;
  profile: Profile | null;
  powerScore: number;
  patente: Patente;
  costBenefit: number | null;
  evolutionPoints: number;
}

/** Entrada do formulário de jogo (todos opcionais exceto title/status). */
export interface GameInput {
  title: string;
  status: GameStatus;
  platform?: GamePlatform | null;
  genre?: GameGenre | null;
  cover_url?: string | null;
  price?: number | null;
  is_coop?: boolean;
  rating?: number | null;
  comment?: string | null;
}
