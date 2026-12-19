import { isSupabaseConfigured, getSupabase } from '../lib/supabase';
import { buildSeedData, type DemoDB } from '../data/seedData';
import { AUTH_EMAIL_DOMAIN, CLUB_PASSWORD, LS_KEYS } from '../config/app';
import { nickToEmail } from '../utils/formatters';
import type {
  Activity,
  BoardInteraction,
  BoardPost,
  ChatMessage,
  ChatMessageInput,
  Game,
  GameInput,
  GameInterest,
  MonthlyVote,
  PriceLog,
  Profile,
  Reaction,
  ReactionTargetType,
  Setup,
  Upgrade,
  WishlistItem,
} from '../types';

/** Quando `true`, o app roda 100% em Modo Demo (localStorage). */
export const isDemo = !isSupabaseConfigured;

const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

/* ------------------------------------------------------------------ */
/* Modo Demo: persistência em localStorage                             */
/* ------------------------------------------------------------------ */

let demoCache: DemoDB | null = null;

function loadDemo(): DemoDB {
  if (demoCache) return demoCache;
  try {
    const raw = localStorage.getItem(LS_KEYS.db);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoDB>;
      const seed = buildSeedData();
      demoCache = {
        profiles: parsed.profiles ?? seed.profiles,
        setups: parsed.setups ?? seed.setups,
        upgrades: parsed.upgrades ?? seed.upgrades,
        wishlist: parsed.wishlist ?? seed.wishlist,
        priceLogs: parsed.priceLogs ?? seed.priceLogs,
        boardPosts: parsed.boardPosts ?? seed.boardPosts,
        boardInteractions: parsed.boardInteractions ?? seed.boardInteractions,
        monthlyVotes: parsed.monthlyVotes ?? seed.monthlyVotes,
        reactions: parsed.reactions ?? seed.reactions,
        activities: parsed.activities ?? seed.activities,
        games: parsed.games ?? seed.games,
        gameInterests: parsed.gameInterests ?? seed.gameInterests,
        chatMessages: parsed.chatMessages ?? seed.chatMessages,
      };
      return demoCache;
    }
  } catch {
    // Ignora dados corrompidos e recria do zero.
  }
  demoCache = buildSeedData();
  saveDemo(demoCache);
  return demoCache;
}

function saveDemo(db: DemoDB): void {
  demoCache = db;
  try {
    localStorage.setItem(LS_KEYS.db, JSON.stringify(db));
  } catch {
    // localStorage cheio/indisponível: mantém só em memória.
  }
}

function getDemoSessionId(): string | null {
  return localStorage.getItem(LS_KEYS.session);
}
function setDemoSessionId(id: string | null): void {
  if (id) localStorage.setItem(LS_KEYS.session, id);
  else localStorage.removeItem(LS_KEYS.session);
}

function traduzErro(msg: string): string {
  const m = (msg || '').toLowerCase();
  if (m.includes('invalid login')) return 'Senha incorreta. Confere aí e tenta de novo.';
  if (m.includes('user already registered')) return 'Esse nick já existe. Usa a senha pessoal dele pra entrar.';
  if (m.includes('password should be')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('email')) return 'Confere o nick digitado, algo saiu errado.';
  if (m.includes('duplicate') || m.includes('unique')) return 'Esse nick já está em uso na panela.';
  return msg || 'Algo deu errado. Tenta de novo.';
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

async function getSession(): Promise<Profile | null> {
  if (isDemo) {
    const id = getDemoSessionId();
    if (!id) return null;
    const db = loadDemo();
    return db.profiles.find((p) => p.id === id) ?? null;
  }
  const sb = getSupabase();
  const { data } = await sb.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  return (profile as Profile) ?? null;
}

async function ensureProfile(id: string, nick: string): Promise<void> {
  const sb = getSupabase();
  const { data } = await sb.from('profiles').select('id').eq('id', id).maybeSingle();
  if (!data) {
    await sb.from('profiles').insert({ id, nick });
  }
}

async function signIn(nick: string, password: string, useClubPassword: boolean): Promise<Profile> {
  const cleanNick = nick.trim();
  if (!cleanNick) throw new Error('Digita teu nick pra entrar.');
  if (!password) throw new Error('Digita a senha aí.');

  if (isDemo) {
    const validPass = password === CLUB_PASSWORD || password === 'righub2026';
    if (!validPass) throw new Error('Senha incorreta. No Modo Demo, usa "righub2026".');
    const db = loadDemo();
    let profile = db.profiles.find((p) => p.nick.toLowerCase() === cleanNick.toLowerCase());
    if (!profile) {
      profile = {
        id: uid(),
        nick: cleanNick,
        avatar_url: null,
        status_tag: null,
        archetype: null,
        is_admin: false,
        created_at: new Date().toISOString(),
      };
      db.profiles.push(profile);
      saveDemo(db);
    }
    setDemoSessionId(profile.id);
    return profile;
  }

  const sb = getSupabase();
  const email = nickToEmail(cleanNick);
  const { data: signInData, error: signInErr } = await sb.auth.signInWithPassword({ email, password });

  if (!signInErr && signInData.user) {
    await ensureProfile(signInData.user.id, cleanNick);
    const p = await getSession();
    if (!p) throw new Error('Não consegui carregar teu perfil. Tenta de novo.');
    return p;
  }

  if (useClubPassword && password === CLUB_PASSWORD) {
    const { data: up, error: upErr } = await sb.auth.signUp({ email, password });
    if (upErr) throw new Error(traduzErro(upErr.message));
    if (up.user) await ensureProfile(up.user.id, cleanNick);
    const p = await getSession();
    if (!p) {
      throw new Error('Conta criada! Se o Supabase pedir confirmação de e-mail, desliga essa opção no painel Auth.');
    }
    return p;
  }

  throw new Error(traduzErro(signInErr?.message ?? 'Falha ao entrar.'));
}

async function signOut(): Promise<void> {
  if (isDemo) {
    setDemoSessionId(null);
    return;
  }
  await getSupabase().auth.signOut();
}

/** Troca rápida de usuário (apenas Modo Demo, para testes). */
function demoSwitchUser(profileId: string): void {
  if (!isDemo) return;
  setDemoSessionId(profileId);
}

function demoReset(): void {
  if (!isDemo) return;
  demoCache = null;
  try {
    localStorage.removeItem(LS_KEYS.db);
    localStorage.removeItem(LS_KEYS.session);
  } catch {
    // ignora
  }
}

/* ------------------------------------------------------------------ */
/* Coletas genéricas (Supabase)                                        */
/* ------------------------------------------------------------------ */

async function selectAll<T>(table: string, order?: { column: string; ascending?: boolean }): Promise<T[]> {
  const sb = getSupabase();
  let query = sb.from(table).select('*');
  if (order) query = query.order(order.column, { ascending: order.ascending ?? false });
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

export const dataService = {
  isDemo,

  auth: {
    getSession,
    signIn,
    signOut,
    demoSwitchUser,
    demoReset,
  },

  async listProfiles(): Promise<Profile[]> {
    if (isDemo) return [...loadDemo().profiles];
    return selectAll<Profile>('profiles', { column: 'created_at', ascending: true });
  },

  async listSetups(): Promise<Setup[]> {
    if (isDemo) return [...loadDemo().setups];
    return selectAll<Setup>('setups', { column: 'created_at', ascending: false });
  },

  async listUpgrades(): Promise<Upgrade[]> {
    if (isDemo) return [...loadDemo().upgrades];
    return selectAll<Upgrade>('upgrades', { column: 'created_at', ascending: false });
  },

  async listWishlist(): Promise<WishlistItem[]> {
    if (isDemo) return [...loadDemo().wishlist];
    return selectAll<WishlistItem>('wishlist_items', { column: 'created_at', ascending: false });
  },

  async listPriceLogs(): Promise<PriceLog[]> {
    if (isDemo) return [...loadDemo().priceLogs];
    return selectAll<PriceLog>('price_logs', { column: 'created_at', ascending: true });
  },

  async listPosts(): Promise<BoardPost[]> {
    if (isDemo) return [...loadDemo().boardPosts];
    return selectAll<BoardPost>('board_posts', { column: 'created_at', ascending: false });
  },

  async listBoardInteractions(): Promise<BoardInteraction[]> {
    if (isDemo) return [...loadDemo().boardInteractions];
    return selectAll<BoardInteraction>('board_interactions');
  },

  async listMonthlyVotes(): Promise<MonthlyVote[]> {
    if (isDemo) return [...loadDemo().monthlyVotes];
    return selectAll<MonthlyVote>('monthly_votes');
  },

  async listReactions(): Promise<Reaction[]> {
    if (isDemo) return [...loadDemo().reactions];
    return selectAll<Reaction>('reactions');
  },

  async listActivities(): Promise<Activity[]> {
    if (isDemo) return [...loadDemo().activities];
    return selectAll<Activity>('activities', { column: 'created_at', ascending: false });
  },

  async listGames(): Promise<Game[]> {
    if (isDemo) return [...loadDemo().games];
    return selectAll<Game>('games', { column: 'created_at', ascending: false });
  },

  async listGameInterests(): Promise<GameInterest[]> {
    if (isDemo) return [...loadDemo().gameInterests];
    return selectAll<GameInterest>('game_interests');
  },

  /* ------------------------- Mutations: status/perfil ------------------------- */

  async updateProfileStatus(profileId: string, statusTag: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const p = db.profiles.find((x) => x.id === profileId);
      if (p) p.status_tag = statusTag;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('profiles').update({ status_tag: statusTag }).eq('id', profileId);
    if (error) throw new Error(error.message);
  },

  async updateProfileArchetype(profileId: string, archetype: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const p = db.profiles.find((x) => x.id === profileId);
      if (p) p.archetype = (archetype as Profile['archetype']) ?? null;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('profiles').update({ archetype }).eq('id', profileId);
    if (error) throw new Error(error.message);
  },

  async updateProfileAvatar(profileId: string, avatarUrl: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const p = db.profiles.find((x) => x.id === profileId);
      if (p) p.avatar_url = avatarUrl;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('profiles').update({ avatar_url: avatarUrl }).eq('id', profileId);
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Mutations: setups ------------------------- */

  async createSetup(input: Omit<Setup, 'id' | 'created_at' | 'updated_at'>): Promise<Setup> {
    if (isDemo) {
      const db = loadDemo();
      const setup: Setup = { ...input, id: uid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      db.setups.unshift(setup);
      saveDemo(db);
      return setup;
    }
    const { data, error } = await getSupabase().from('setups').insert(input).select('*').single();
    if (error) throw new Error(error.message);
    return data as Setup;
  },

  async updateSetup(id: string, patch: Partial<Setup>): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const idx = db.setups.findIndex((s) => s.id === id);
      if (idx >= 0) db.setups[idx] = { ...db.setups[idx], ...patch, updated_at: new Date().toISOString() };
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('setups').update(patch).eq('id', id);
    if (error) throw new Error(error.message);
  },

  async deleteSetup(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.setups = db.setups.filter((s) => s.id !== id);
      db.upgrades = db.upgrades.filter((u) => u.setup_id !== id);
      db.wishlist = db.wishlist.filter((w) => w.setup_id !== id);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('setups').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Mutations: upgrades/wishlist ------------------------- */

  async createUpgrade(input: Omit<Upgrade, 'id' | 'created_at'>): Promise<Upgrade> {
    if (isDemo) {
      const db = loadDemo();
      const up: Upgrade = { ...input, id: uid(), created_at: new Date().toISOString() };
      db.upgrades.unshift(up);
      saveDemo(db);
      return up;
    }
    const { data, error } = await getSupabase().from('upgrades').insert(input).select('*').single();
    if (error) throw new Error(error.message);
    return data as Upgrade;
  },

  async createWishlistItem(input: Omit<WishlistItem, 'id' | 'created_at'>): Promise<WishlistItem> {
    if (isDemo) {
      const db = loadDemo();
      const item: WishlistItem = { ...input, id: uid(), created_at: new Date().toISOString() };
      db.wishlist.unshift(item);
      saveDemo(db);
      return item;
    }
    const { data, error } = await getSupabase().from('wishlist_items').insert(input).select('*').single();
    if (error) throw new Error(error.message);
    return data as WishlistItem;
  },

  async deleteWishlistItem(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.wishlist = db.wishlist.filter((w) => w.id !== id);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('wishlist_items').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async createPriceLog(input: Omit<PriceLog, 'id' | 'created_at'>): Promise<PriceLog> {
    if (isDemo) {
      const db = loadDemo();
      const log: PriceLog = { ...input, id: uid(), created_at: new Date().toISOString() };
      db.priceLogs.push(log);
      saveDemo(db);
      return log;
    }
    const { data, error } = await getSupabase().from('price_logs').insert(input).select('*').single();
    if (error) throw new Error(error.message);
    return data as PriceLog;
  },

  /* ------------------------- Mutations: mural ------------------------- */

  async createPost(input: Omit<BoardPost, 'id' | 'created_at'>): Promise<BoardPost> {
    if (isDemo) {
      const db = loadDemo();
      const post: BoardPost = { ...input, id: uid(), created_at: new Date().toISOString() };
      db.boardPosts.unshift(post);
      saveDemo(db);
      return post;
    }
    const { data, error } = await getSupabase().from('board_posts').insert(input).select('*').single();
    if (error) throw new Error(error.message);
    return data as BoardPost;
  },

  async deletePost(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.boardPosts = db.boardPosts.filter((p) => p.id !== id);
      db.boardInteractions = db.boardInteractions.filter((i) => i.post_id !== id);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('board_posts').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async updatePostMetadata(id: string, metadata: BoardPost['metadata']): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const p = db.boardPosts.find((x) => x.id === id);
      if (p) p.metadata = metadata;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('board_posts').update({ metadata }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  async toggleJoinIdea(postId: string, userId: string, existingId: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      if (existingId) {
        db.boardInteractions = db.boardInteractions.filter((i) => i.id !== existingId);
      } else {
        db.boardInteractions.push({
          id: uid(),
          post_id: postId,
          user_id: userId,
          interaction_type: 'join_idea',
          choice: null,
          created_at: new Date().toISOString(),
        });
      }
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    if (existingId) {
      const { error } = await sb.from('board_interactions').delete().eq('id', existingId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb
        .from('board_interactions')
        .insert({ post_id: postId, user_id: userId, interaction_type: 'join_idea' });
      if (error) throw new Error(error.message);
    }
  },

  async votePoll(postId: string, userId: string, choice: string, existingId: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.boardInteractions = db.boardInteractions.filter(
        (i) => !(i.post_id === postId && i.user_id === userId && i.interaction_type === 'poll_vote'),
      );
      db.boardInteractions.push({
        id: uid(),
        post_id: postId,
        user_id: userId,
        interaction_type: 'poll_vote',
        choice,
        created_at: new Date().toISOString(),
      });
      const post = db.boardPosts.find((p) => p.id === postId);
      if (post && post.metadata?.options) {
        const options = post.metadata.options.map((o) => ({
          label: o.label,
          votes: o.votes + (o.label === choice ? 1 : 0),
        }));
        post.metadata = { ...post.metadata, options };
      }
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    if (existingId) {
      const { error } = await sb.from('board_interactions').update({ choice }).eq('id', existingId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb
        .from('board_interactions')
        .insert({ post_id: postId, user_id: userId, interaction_type: 'poll_vote', choice });
      if (error) throw new Error(error.message);
    }
  },

  /* ------------------------- Mutations: votos/reactions ------------------------- */

  async setMonthlyVote(voterId: string, setupId: string, monthKey: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.monthlyVotes = db.monthlyVotes.filter((v) => !(v.voter_id === voterId && v.month_key === monthKey));
      db.monthlyVotes.push({ id: uid(), voter_id: voterId, setup_id: setupId, month_key: monthKey, created_at: new Date().toISOString() });
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    const { error } = await sb
      .from('monthly_votes')
      .upsert({ voter_id: voterId, setup_id: setupId, month_key: monthKey }, { onConflict: 'voter_id,month_key' });
    if (error) throw new Error(error.message);
  },

  async toggleReaction(
    targetType: ReactionTargetType,
    targetId: string,
    userId: string,
    emoji: string,
    existingId: string | null,
  ): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      if (existingId) {
        db.reactions = db.reactions.filter((r) => r.id !== existingId);
      } else {
        db.reactions.push({
          id: uid(),
          target_type: targetType,
          target_id: targetId,
          user_id: userId,
          emoji,
          created_at: new Date().toISOString(),
        });
      }
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    if (existingId) {
      const { error } = await sb.from('reactions').delete().eq('id', existingId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from('reactions').insert({ target_type: targetType, target_id: targetId, user_id: userId, emoji });
      if (error) throw new Error(error.message);
    }
  },

  /* ------------------------- Activities ------------------------- */

  async addActivity(userId: string, actionType: string, summary: string, refId: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.activities.unshift({
        id: uid(),
        user_id: userId,
        action_type: actionType,
        summary,
        ref_id: refId,
        created_at: new Date().toISOString(),
      });
      db.activities = db.activities.slice(0, 60);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase()
      .from('activities')
      .insert({ user_id: userId, action_type: actionType, summary, ref_id: refId });
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Jogos ------------------------- */

  async createGame(userId: string, input: GameInput): Promise<Game> {
    const payload = {
      user_id: userId,
      title: input.title.trim(),
      status: input.status,
      platform: input.platform ?? null,
      genre: input.genre ?? null,
      cover_url: input.cover_url ?? null,
      price: input.price ?? null,
      is_coop: Boolean(input.is_coop),
      rating: input.rating ?? null,
      comment: input.comment ?? null,
      played_at: new Date().toISOString(),
    };
    if (isDemo) {
      const db = loadDemo();
      const game: Game = { ...payload, id: uid(), created_at: new Date().toISOString() };
      db.games.unshift(game);
      saveDemo(db);
      return game;
    }
    const { data, error } = await getSupabase().from('games').insert(payload).select('*').single();
    if (error) throw new Error(error.message);
    return data as Game;
  },

  async updateGame(id: string, patch: Partial<GameInput> & { played_at?: string }): Promise<void> {
    const clean: Record<string, unknown> = {};
    if (patch.title !== undefined) clean.title = patch.title.trim();
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.platform !== undefined) clean.platform = patch.platform ?? null;
    if (patch.genre !== undefined) clean.genre = patch.genre ?? null;
    if (patch.cover_url !== undefined) clean.cover_url = patch.cover_url ?? null;
    if (patch.price !== undefined) clean.price = patch.price ?? null;
    if (patch.is_coop !== undefined) clean.is_coop = Boolean(patch.is_coop);
    if (patch.rating !== undefined) clean.rating = patch.rating ?? null;
    if (patch.comment !== undefined) clean.comment = patch.comment ?? null;
    if (patch.played_at !== undefined) clean.played_at = patch.played_at;

    if (isDemo) {
      const db = loadDemo();
      const idx = db.games.findIndex((g) => g.id === id);
      if (idx >= 0) db.games[idx] = { ...db.games[idx], ...clean } as Game;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('games').update(clean).eq('id', id);
    if (error) throw new Error(error.message);
  },

  async deleteGame(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.games = db.games.filter((g) => g.id !== id);
      db.gameInterests = db.gameInterests.filter((i) => i.game_id !== id);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('games').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async toggleGameInterest(gameId: string, userId: string, existingId: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      if (existingId) {
        db.gameInterests = db.gameInterests.filter((i) => i.id !== existingId);
      } else {
        db.gameInterests.push({ id: uid(), game_id: gameId, user_id: userId, created_at: new Date().toISOString() });
      }
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    if (existingId) {
      const { error } = await sb.from('game_interests').delete().eq('id', existingId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from('game_interests').insert({ game_id: gameId, user_id: userId });
      if (error) throw new Error(error.message);
    }
  },

  /* ------------------------- Chat ------------------------- */

  async listChatMessages(): Promise<ChatMessage[]> {
    if (isDemo) {
      return [...loadDemo().chatMessages].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
    }
    return selectAll<ChatMessage>('chat_messages', { column: 'created_at', ascending: true });
  },

  async createChatMessage(input: ChatMessageInput): Promise<ChatMessage> {
    const payload = {
      user_id: input.user_id,
      type: input.type,
      content: input.content ?? null,
      media_url: input.media_url ?? null,
      file_name: input.file_name ?? null,
      file_size: input.file_size ?? null,
      mime_type: input.mime_type ?? null,
      audio_duration: input.audio_duration ?? null,
      reply_to_id: input.reply_to_id ?? null,
    };
    if (isDemo) {
      const db = loadDemo();
      const msg: ChatMessage = { ...payload, id: uid(), created_at: new Date().toISOString() };
      db.chatMessages.push(msg);
      saveDemo(db);
      return msg;
    }
    const { data, error } = await getSupabase().from('chat_messages').insert(payload).select('*').single();
    if (error) throw new Error(error.message);
    return data as ChatMessage;
  },

  async deleteChatMessage(id: string, mediaUrl: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.chatMessages = db.chatMessages.filter((m) => m.id !== id);
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    // Remove o arquivo do bucket (se houver) antes de apagar a linha.
    const path = chatMediaPathFromUrl(mediaUrl);
    if (path) await sb.storage.from('chat-media').remove([path]);
    const { error } = await sb.from('chat_messages').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Storage ------------------------- */

  async uploadChatMedia(file: File, userId: string): Promise<string> {
    if (isDemo) return fileToDataUrl(file);
    const sb = getSupabase();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'midia';
    const path = `${userId}/${Date.now()}-${safeName}`;
    const { error } = await sb.storage.from('chat-media').upload(path, file, {
      upsert: false,
      contentType: file.type || 'application/octet-stream',
    });
    if (error) throw new Error(error.message);
    const { data } = sb.storage.from('chat-media').getPublicUrl(path);
    return data.publicUrl;
  },

  async uploadPhoto(file: File, folder: string): Promise<string> {
    if (isDemo) return fileToDataUrl(file);
    const sb = getSupabase();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${folder}/${Date.now()}-${safeName}`;
    const { error } = await sb.storage.from('setup-photos').upload(path, file, {
      upsert: false,
      contentType: file.type,
    });
    if (error) throw new Error(error.message);
    const { data } = sb.storage.from('setup-photos').getPublicUrl(path);
    return data.publicUrl;
  },
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Não consegui ler a imagem.'));
    reader.readAsDataURL(file);
  });
}

/** Extrai o caminho dentro do bucket `chat-media` a partir da URL pública. */
function chatMediaPathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = '/storage/v1/object/public/chat-media/';
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

/** AUTH_EMAIL_DOMAIN é reexportado para telas que mostram dicas de login. */
export const authEmailDomain = AUTH_EMAIL_DOMAIN;
export type { DemoDB };
