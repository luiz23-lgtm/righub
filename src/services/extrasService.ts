/**
 * Camada de dados do pacote "Extras da Tropa".
 *
 * Regras:
 * - Modo Demo (`isDemo`) persiste tudo em `localStorage` (chave própria).
 * - Supabase: toda leitura/escrita passa por try/catch. Se a tabela ainda não
 *   existir (`42P01` / `PGRST205`), lançamos `ExtrasTableMissingError` para que
 *   a UI mostre o estado "Módulo pronto — rode o SQL extras no Supabase".
 * - Storage sempre no bucket público `chat-media` com prefixo `<uid>/...`,
 *   respeitando a policy RLS `chat_media_auth_insert` já existente.
 */
import { getSupabase } from '../lib/supabase';
import { isDemo } from './dataService';
import type {
  Bet,
  BetEntry,
  BetEntryInput,
  BetInput,
  BingoTile,
  BuyPoll,
  BuyPollInput,
  BuyPollVote,
  BuyPollVoteInput,
  GameServer,
  GameServerInput,
  GroupSplit,
  GroupSplitInput,
  GroupSplitMember,
  GroupSplitMemberInput,
  MaintenanceLog,
  MaintenanceLogInput,
  PcChecklist,
  SoundboardClip,
  SoundboardClipInput,
  Sticker,
  StickerInput,
  Tournament,
  TournamentInput,
  TournamentMatch,
  TournamentMatchInput,
} from '../types/extras';

/** Mensagem exibida quando a tabela nova ainda não existe no Supabase. */
export const MISSING_MODULE_MESSAGE = 'Módulo pronto — rode o SQL extras no Supabase para ativar';

/** Erro tipado para tabelas que ainda não foram criadas no Supabase. */
export class ExtrasTableMissingError extends Error {
  readonly table: string;
  constructor(table: string) {
    super(MISSING_MODULE_MESSAGE);
    this.name = 'ExtrasTableMissingError';
    this.table = table;
  }
}

/** `true` quando o erro indica que a tabela não existe / não está no schema cache. */
export function isMissingTableError(err: unknown): boolean {
  if (err instanceof ExtrasTableMissingError) return true;
  const e = err as { code?: string; message?: string } | null;
  const code = e?.code ?? '';
  const msg = (e?.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

/* ------------------------------------------------------------------ */
/* Modo Demo: localStorage                                            */
/* ------------------------------------------------------------------ */

const EXTRAS_LS_KEY = 'righub:extras';

interface ExtrasDB {
  stickers: Sticker[];
  soundboard: SoundboardClip[];
  tournaments: Tournament[];
  matches: TournamentMatch[];
  bets: Bet[];
  entries: BetEntry[];
  bingo: BingoTile[];
  servers: GameServer[];
  buyPolls: BuyPoll[];
  buyVotes: BuyPollVote[];
  splits: GroupSplit[];
  splitMembers: GroupSplitMember[];
  maintenance: MaintenanceLog[];
  checklists: PcChecklist[];
}

function emptyDB(): ExtrasDB {
  return {
    stickers: [],
    soundboard: [],
    tournaments: [],
    matches: [],
    bets: [],
    entries: [],
    bingo: [],
    servers: [],
    buyPolls: [],
    buyVotes: [],
    splits: [],
    splitMembers: [],
    maintenance: [],
    checklists: [],
  };
}

let extrasCache: ExtrasDB | null = null;

function loadExtras(): ExtrasDB {
  if (extrasCache) return extrasCache;
  try {
    const raw = localStorage.getItem(EXTRAS_LS_KEY);
    if (raw) {
      extrasCache = { ...emptyDB(), ...(JSON.parse(raw) as Partial<ExtrasDB>) };
      return extrasCache;
    }
  } catch {
    // dado corrompido: recria do zero
  }
  extrasCache = emptyDB();
  return extrasCache;
}

function saveExtras(db: ExtrasDB): void {
  extrasCache = db;
  try {
    localStorage.setItem(EXTRAS_LS_KEY, JSON.stringify(db));
  } catch {
    // localStorage cheio/indisponível: mantém em memória
  }
}

const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const nowIso = (): string => new Date().toISOString();

/* ------------------------------------------------------------------ */
/* Helpers Supabase                                                    */
/* ------------------------------------------------------------------ */

async function fetchRows<T>(table: string, order?: { column: string; ascending?: boolean }): Promise<T[]> {
  const sb = getSupabase();
  let query = sb.from(table).select('*');
  if (order) query = query.order(order.column, { ascending: order.ascending ?? false });
  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) throw new ExtrasTableMissingError(table);
    throw new Error(error.message);
  }
  return (data ?? []) as T[];
}

async function insertRow<T>(table: string, payload: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().from(table).insert(payload).select('*').single();
  if (error) {
    if (isMissingTableError(error)) throw new ExtrasTableMissingError(table);
    throw new Error(error.message);
  }
  return data as T;
}

async function updateRow<T>(table: string, id: string, patch: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().from(table).update(patch).eq('id', id).select('*').single();
  if (error) {
    if (isMissingTableError(error)) throw new ExtrasTableMissingError(table);
    throw new Error(error.message);
  }
  return data as T;
}

async function deleteRow(table: string, id: string): Promise<void> {
  const { error } = await getSupabase().from(table).delete().eq('id', id);
  if (error) {
    if (isMissingTableError(error)) throw new ExtrasTableMissingError(table);
    throw new Error(error.message);
  }
}

/** Insere ou atualiza respeitando uma chave única composta (upsert). */
async function upsertRow<T>(table: string, payload: Record<string, unknown>, onConflict: string): Promise<T> {
  const { data, error } = await getSupabase()
    .from(table)
    .upsert(payload, { onConflict })
    .select('*')
    .single();
  if (error) {
    if (isMissingTableError(error)) throw new ExtrasTableMissingError(table);
    throw new Error(error.message);
  }
  return data as T;
}

/** Extrai o caminho dentro do bucket `chat-media` a partir da URL pública. */
function chatMediaPathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = '/storage/v1/object/public/chat-media/';
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

/* ------------------------------------------------------------------ */
/* API pública                                                        */
/* ------------------------------------------------------------------ */

export const extrasService = {
  isDemo,
  MISSING_MODULE_MESSAGE,

  /* ------------------------- Figurinhas ------------------------- */

  async listStickers(): Promise<Sticker[]> {
    if (isDemo) return [...loadExtras().stickers];
    return fetchRows<Sticker>('stickers', { column: 'created_at', ascending: false });
  },

  async createSticker(input: StickerInput): Promise<Sticker> {
    if (isDemo) {
      const db = loadExtras();
      const row: Sticker = { id: uid(), created_at: nowIso(), ...input };
      db.stickers = [row, ...db.stickers];
      saveExtras(db);
      return row;
    }
    return insertRow<Sticker>('stickers', { ...input });
  },

  async deleteSticker(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.stickers = db.stickers.filter((s) => s.id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('stickers', id);
  },

  /* ------------------------- Soundboard ------------------------- */

  async listSoundboard(): Promise<SoundboardClip[]> {
    if (isDemo) return [...loadExtras().soundboard];
    return fetchRows<SoundboardClip>('soundboard_clips', { column: 'created_at', ascending: false });
  },

  async createSoundboardClip(input: SoundboardClipInput): Promise<SoundboardClip> {
    if (isDemo) {
      const db = loadExtras();
      const row: SoundboardClip = { id: uid(), created_at: nowIso(), ...input };
      db.soundboard = [row, ...db.soundboard];
      saveExtras(db);
      return row;
    }
    return insertRow<SoundboardClip>('soundboard_clips', { ...input });
  },

  async deleteSoundboardClip(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.soundboard = db.soundboard.filter((s) => s.id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('soundboard_clips', id);
  },

  /* ------------------------- Campeonatos ------------------------- */

  async listTournaments(): Promise<Tournament[]> {
    if (isDemo) return [...loadExtras().tournaments];
    return fetchRows<Tournament>('tournaments', { column: 'created_at', ascending: false });
  },

  async updateTournament(id: string, patch: Partial<Tournament>): Promise<Tournament> {
    if (isDemo) {
      const db = loadExtras();
      const row = db.tournaments.find((t) => t.id === id);
      if (!row) throw new Error('Campeonato não encontrado.');
      Object.assign(row, patch);
      saveExtras(db);
      return row;
    }
    return updateRow<Tournament>('tournaments', id, patch as Record<string, unknown>);
  },

  async createTournament(input: TournamentInput): Promise<Tournament> {
    if (isDemo) {
      const db = loadExtras();
      const row: Tournament = { id: uid(), champion: null, created_at: nowIso(), ...input };
      db.tournaments = [row, ...db.tournaments];
      saveExtras(db);
      return row;
    }
    return insertRow<Tournament>('tournaments', { champion: null, ...input });
  },

  async deleteTournament(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.tournaments = db.tournaments.filter((t) => t.id !== id);
      db.matches = db.matches.filter((m) => m.tournament_id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('tournaments', id);
  },

  async listTournamentMatches(): Promise<TournamentMatch[]> {
    if (isDemo) return [...loadExtras().matches];
    return fetchRows<TournamentMatch>('tournament_matches', { column: 'created_at', ascending: true });
  },

  async createTournamentMatch(input: TournamentMatchInput): Promise<TournamentMatch> {
    if (isDemo) {
      const db = loadExtras();
      const row: TournamentMatch = { id: uid(), score_a: null, score_b: null, winner: null, created_at: nowIso(), ...input };
      db.matches = [...db.matches, row];
      saveExtras(db);
      return row;
    }
    return insertRow<TournamentMatch>('tournament_matches', { score_a: null, score_b: null, winner: null, ...input });
  },

  async updateTournamentMatch(id: string, patch: Partial<TournamentMatch>): Promise<TournamentMatch> {
    if (isDemo) {
      const db = loadExtras();
      const row = db.matches.find((m) => m.id === id);
      if (!row) throw new Error('Partida não encontrada.');
      Object.assign(row, patch);
      saveExtras(db);
      return row;
    }
    return updateRow<TournamentMatch>('tournament_matches', id, patch as Record<string, unknown>);
  },

  async deleteTournamentMatch(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.matches = db.matches.filter((m) => m.id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('tournament_matches', id);
  },

  /* ------------------------- Bolão ------------------------- */

  async listBets(): Promise<Bet[]> {
    if (isDemo) return [...loadExtras().bets];
    return fetchRows<Bet>('bets', { column: 'created_at', ascending: false });
  },

  async createBet(input: BetInput): Promise<Bet> {
    if (isDemo) {
      const db = loadExtras();
      const row: Bet = { id: uid(), winning_option: null, closed: false, created_at: nowIso(), ...input };
      db.bets = [row, ...db.bets];
      saveExtras(db);
      return row;
    }
    return insertRow<Bet>('bets', { winning_option: null, ...input });
  },

  async updateBet(id: string, patch: Partial<Bet>): Promise<Bet> {
    if (isDemo) {
      const db = loadExtras();
      const row = db.bets.find((b) => b.id === id);
      if (!row) throw new Error('Bolão não encontrado.');
      Object.assign(row, patch);
      saveExtras(db);
      return row;
    }
    return updateRow<Bet>('bets', id, patch as Record<string, unknown>);
  },

  async deleteBet(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.bets = db.bets.filter((b) => b.id !== id);
      db.entries = db.entries.filter((e) => e.bet_id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('bets', id);
  },

  async listBetEntries(): Promise<BetEntry[]> {
    if (isDemo) return [...loadExtras().entries];
    return fetchRows<BetEntry>('bet_entries', { column: 'created_at', ascending: true });
  },

  async createBetEntry(input: BetEntryInput): Promise<BetEntry> {
    if (isDemo) {
      const db = loadExtras();
      const existing = db.entries.find((e) => e.bet_id === input.bet_id && e.user_id === input.user_id);
      if (existing) {
        existing.option_index = input.option_index;
        existing.amount = input.amount;
        saveExtras(db);
        return existing;
      }
      const row: BetEntry = { id: uid(), created_at: nowIso(), ...input };
      db.entries = [...db.entries, row];
      saveExtras(db);
      return row;
    }
    return upsertRow<BetEntry>('bet_entries', { ...input }, 'bet_id,user_id');
  },

  async deleteBetEntry(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.entries = db.entries.filter((e) => e.id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('bet_entries', id);
  },

  /* ------------------------- Bingo ------------------------- */

  async listBingoTiles(weekKey: string): Promise<BingoTile[]> {
    if (isDemo) return loadExtras().bingo.filter((t) => t.week_key === weekKey).sort((a, b) => a.position - b.position);
    const rows = await fetchRows<BingoTile>('bingo_tiles');
    return rows.filter((t) => t.week_key === weekKey).sort((a, b) => a.position - b.position);
  },

  async upsertBingoTile(tile: { week_key: string; position: number; phrase: string; checked_by: string[]; created_by: string }): Promise<BingoTile> {
    if (isDemo) {
      const db = loadExtras();
      const existing = db.bingo.find((t) => t.week_key === tile.week_key && t.position === tile.position);
      if (existing) {
        Object.assign(existing, tile);
        saveExtras(db);
        return existing;
      }
      const row: BingoTile = { id: uid(), created_at: nowIso(), ...tile };
      db.bingo = [...db.bingo, row];
      saveExtras(db);
      return row;
    }
    return upsertRow<BingoTile>('bingo_tiles', { ...tile }, 'week_key,position');
  },

  /* ------------------------- Servidores ------------------------- */

  async listGameServers(): Promise<GameServer[]> {
    if (isDemo) return [...loadExtras().servers];
    return fetchRows<GameServer>('game_servers', { column: 'created_at', ascending: false });
  },

  async createGameServer(input: GameServerInput): Promise<GameServer> {
    if (isDemo) {
      const db = loadExtras();
      const row: GameServer = {
        id: uid(),
        created_at: nowIso(),
        version: null,
        modpack: null,
        last_backup: null,
        notes: null,
        ...input,
      };
      db.servers = [row, ...db.servers];
      saveExtras(db);
      return row;
    }
    return insertRow<GameServer>('game_servers', { ...input });
  },

  async updateGameServer(id: string, patch: Partial<GameServer>): Promise<GameServer> {
    if (isDemo) {
      const db = loadExtras();
      const row = db.servers.find((s) => s.id === id);
      if (!row) throw new Error('Servidor não encontrado.');
      Object.assign(row, patch);
      saveExtras(db);
      return row;
    }
    return updateRow<GameServer>('game_servers', id, patch as Record<string, unknown>);
  },

  async deleteGameServer(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.servers = db.servers.filter((s) => s.id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('game_servers', id);
  },

  /* ------------------------- Vale a Pena? ------------------------- */

  async listBuyPolls(): Promise<BuyPoll[]> {
    if (isDemo) return [...loadExtras().buyPolls];
    return fetchRows<BuyPoll>('buy_polls', { column: 'created_at', ascending: false });
  },

  async createBuyPoll(input: BuyPollInput): Promise<BuyPoll> {
    if (isDemo) {
      const db = loadExtras();
      const row: BuyPoll = { id: uid(), created_at: nowIso(), price: null, store: null, url: null, image_url: null, note: null, ...input };
      db.buyPolls = [row, ...db.buyPolls];
      saveExtras(db);
      return row;
    }
    return insertRow<BuyPoll>('buy_polls', { ...input });
  },

  async deleteBuyPoll(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.buyPolls = db.buyPolls.filter((p) => p.id !== id);
      db.buyVotes = db.buyVotes.filter((v) => v.poll_id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('buy_polls', id);
  },

  async listBuyPollVotes(): Promise<BuyPollVote[]> {
    if (isDemo) return [...loadExtras().buyVotes];
    return fetchRows<BuyPollVote>('buy_poll_votes', { column: 'created_at', ascending: true });
  },

  async upsertBuyPollVote(input: BuyPollVoteInput): Promise<BuyPollVote> {
    if (isDemo) {
      const db = loadExtras();
      const existing = db.buyVotes.find((v) => v.poll_id === input.poll_id && v.user_id === input.user_id);
      if (existing) {
        Object.assign(existing, { verdict: input.verdict, comment: input.comment ?? null });
        saveExtras(db);
        return existing;
      }
      const row: BuyPollVote = { id: uid(), created_at: nowIso(), comment: null, ...input };
      db.buyVotes = [...db.buyVotes, row];
      saveExtras(db);
      return row;
    }
    return upsertRow<BuyPollVote>('buy_poll_votes', { ...input }, 'poll_id,user_id');
  },

  /* ------------------------- Rachar ------------------------- */

  async listGroupSplits(): Promise<GroupSplit[]> {
    if (isDemo) return [...loadExtras().splits];
    return fetchRows<GroupSplit>('group_splits', { column: 'created_at', ascending: false });
  },

  async createGroupSplit(input: GroupSplitInput): Promise<GroupSplit> {
    if (isDemo) {
      const db = loadExtras();
      const row: GroupSplit = { id: uid(), created_at: nowIso(), notes: null, ...input };
      db.splits = [row, ...db.splits];
      saveExtras(db);
      return row;
    }
    return insertRow<GroupSplit>('group_splits', { ...input });
  },

  async updateGroupSplit(id: string, patch: Partial<GroupSplit>): Promise<GroupSplit> {
    if (isDemo) {
      const db = loadExtras();
      const row = db.splits.find((s) => s.id === id);
      if (!row) throw new Error('Racha não encontrado.');
      Object.assign(row, patch);
      saveExtras(db);
      return row;
    }
    return updateRow<GroupSplit>('group_splits', id, patch as Record<string, unknown>);
  },

  async deleteGroupSplit(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.splits = db.splits.filter((s) => s.id !== id);
      db.splitMembers = db.splitMembers.filter((m) => m.split_id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('group_splits', id);
  },

  async listGroupSplitMembers(): Promise<GroupSplitMember[]> {
    if (isDemo) return [...loadExtras().splitMembers];
    return fetchRows<GroupSplitMember>('group_split_members', { column: 'created_at', ascending: true });
  },

  async createSplitMember(input: GroupSplitMemberInput): Promise<GroupSplitMember> {
    if (isDemo) {
      const db = loadExtras();
      const row: GroupSplitMember = { id: uid(), created_at: nowIso(), item: null, paid: false, ...input };
      db.splitMembers = [...db.splitMembers, row];
      saveExtras(db);
      return row;
    }
    return insertRow<GroupSplitMember>('group_split_members', { ...input });
  },

  async updateSplitMember(id: string, patch: Partial<GroupSplitMember>): Promise<GroupSplitMember> {
    if (isDemo) {
      const db = loadExtras();
      const row = db.splitMembers.find((m) => m.id === id);
      if (!row) throw new Error('Parte não encontrada.');
      Object.assign(row, patch);
      saveExtras(db);
      return row;
    }
    return updateRow<GroupSplitMember>('group_split_members', id, patch as Record<string, unknown>);
  },

  async deleteSplitMember(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.splitMembers = db.splitMembers.filter((m) => m.id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('group_split_members', id);
  },

  /* ------------------------- Manutenção ------------------------- */

  async listMaintenanceLogs(): Promise<MaintenanceLog[]> {
    if (isDemo) return [...loadExtras().maintenance].sort((a, b) => (a.logged_at < b.logged_at ? 1 : -1));
    return fetchRows<MaintenanceLog>('maintenance_logs', { column: 'logged_at', ascending: false });
  },

  async createMaintenanceLog(input: MaintenanceLogInput): Promise<MaintenanceLog> {
    if (isDemo) {
      const db = loadExtras();
      const row: MaintenanceLog = {
        id: uid(),
        created_at: nowIso(),
        setup_id: null,
        cpu_idle: null,
        cpu_load: null,
        gpu_idle: null,
        gpu_load: null,
        note: null,
        ...input,
      };
      db.maintenance = [row, ...db.maintenance];
      saveExtras(db);
      return row;
    }
    return insertRow<MaintenanceLog>('maintenance_logs', { ...input });
  },

  async deleteMaintenanceLog(id: string): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      db.maintenance = db.maintenance.filter((m) => m.id !== id);
      saveExtras(db);
      return;
    }
    await deleteRow('maintenance_logs', id);
  },

  /* ------------------------- Checklist PC ------------------------- */

  async getPcChecklist(userId: string): Promise<string[]> {
    if (isDemo) return loadExtras().checklists.find((c) => c.user_id === userId)?.done_items ?? [];
    const rows = await fetchRows<PcChecklist>('pc_checklists');
    return rows.find((c) => c.user_id === userId)?.done_items ?? [];
  },

  async savePcChecklist(userId: string, doneItems: string[]): Promise<void> {
    if (isDemo) {
      const db = loadExtras();
      const existing = db.checklists.find((c) => c.user_id === userId);
      if (existing) existing.done_items = doneItems;
      else db.checklists.push({ id: uid(), user_id: userId, done_items: doneItems, updated_at: nowIso() });
      saveExtras(db);
      return;
    }
    const { error } = await getSupabase()
      .from('pc_checklists')
      .upsert({ user_id: userId, done_items: doneItems, updated_at: nowIso() }, { onConflict: 'user_id' });
    if (error) {
      if (isMissingTableError(error)) throw new ExtrasTableMissingError('pc_checklists');
      throw new Error(error.message);
    }
  },

  /* ------------------------- Storage ------------------------- */

  async uploadSticker(file: File, userId: string): Promise<string> {
    if (isDemo) return fileToDataUrl(file);
    const sb = getSupabase();
    const path = `${userId}/stickers/${uid()}.webp`;
    const { error } = await sb.storage.from('chat-media').upload(path, file, {
      upsert: false,
      contentType: file.type || 'image/webp',
    });
    if (error) throw new Error(error.message);
    return sb.storage.from('chat-media').getPublicUrl(path).data.publicUrl;
  },

  async uploadSound(file: File, userId: string): Promise<string> {
    if (isDemo) return fileToDataUrl(file);
    const sb = getSupabase();
    const ext = (file.name.split('.').pop() ?? 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
    const path = `${userId}/sounds/${uid()}.${ext}`;
    const { error } = await sb.storage.from('chat-media').upload(path, file, {
      upsert: false,
      contentType: file.type || 'audio/mpeg',
    });
    if (error) throw new Error(error.message);
    return sb.storage.from('chat-media').getPublicUrl(path).data.publicUrl;
  },

  /** Remove um arquivo do bucket `chat-media` a partir da URL pública. */
  async removeChatMediaUrl(url: string | null | undefined): Promise<void> {
    if (isDemo) return;
    const path = chatMediaPathFromUrl(url);
    if (!path) return;
    try {
      await getSupabase().storage.from('chat-media').remove([path]);
    } catch {
      // limpeza de arquivo nunca deve quebrar a ação principal
    }
  },
};

export type { ExtrasDB };
