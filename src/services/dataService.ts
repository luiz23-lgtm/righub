import { isSupabaseConfigured, getSupabase } from '../lib/supabase';
import { buildSeedData, type DemoDB } from '../data/seedData';
import { CLUB_CODE, CLUB_PASSWORD, LS_KEYS } from '../config/app';
import type {
  Activity,
  AppNotification,
  BoardInteraction,
  BoardPost,
  CallRsvp,
  CallRsvpStatus,
  CallSession,
  ChatMessage,
  ChatMessageInput,
  ChatPinned,
  ChatReaction,
  Game,
  GameIds,
  GameInput,
  GameInterest,
  MonthlyVote,
  Notice,
  NoticeAck,
  NoticeInput,
  NotificationInput,
  PriceLog,
  Profile,
  Reaction,
  ReactionTargetType,
  Setup,
  SetupComment,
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
        notices: parsed.notices ?? seed.notices,
        noticeAcks: parsed.noticeAcks ?? seed.noticeAcks,
        chatReactions: parsed.chatReactions ?? seed.chatReactions,
        chatPinned: parsed.chatPinned ?? seed.chatPinned,
        callSessions: parsed.callSessions ?? seed.callSessions,
        callRsvps: parsed.callRsvps ?? seed.callRsvps,
        setupComments: parsed.setupComments ?? seed.setupComments,
        notifications: parsed.notifications ?? seed.notifications,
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
  if (m.includes('invalid login') || m.includes('invalid credentials')) return 'E-mail ou senha incorretos. Confere aí e tenta de novo.';
  if (m.includes('email not confirmed')) return 'Confirma teu e-mail pra entrar (checa a caixa de entrada).';
  if (m.includes('user already registered') || m.includes('already registered')) return 'Esse e-mail já tem conta. Usa a aba "Entrar".';
  if (m.includes('password should be') || m.includes('at least 6')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('unable to validate email') || m.includes('invalid email')) return 'Esse e-mail não parece válido. Confere e tenta de novo.';
  if (m.includes('duplicate') || m.includes('unique')) return 'Esse nick já está em uso na panela.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Espera um pouco e tenta de novo.';
  return msg || 'Algo deu errado. Tenta de novo.';
}

/** Validação simples de e-mail (evita depender de regex complexa). */
function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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

/** Cria/retorna um perfil demo por nick (usado no Modo Demo). */
function demoProfileForNick(db: DemoDB, nick: string): Profile {
  const clean = nick.trim();
  const key = clean.toLowerCase().replace(/\s+/g, '');
  const first = clean.toLowerCase().split(/\s+/)[0];
  const existing =
    db.profiles.find((p) => p.nick.toLowerCase() === clean.toLowerCase()) ??
    db.profiles.find((p) => p.nick.toLowerCase().replace(/\s+/g, '') === key) ??
    db.profiles.find((p) => p.nick.toLowerCase().split(/\s+/)[0] === first);
  if (existing) return existing;
  const profile: Profile = {
    id: uid(),
    nick: clean,
    avatar_url: null,
    status_tag: null,
    archetype: null,
    game_ids: null,
    is_admin: db.profiles.length === 0,
    created_at: new Date().toISOString(),
  };
  db.profiles.push(profile);
  saveDemo(db);
  return profile;
}

/** Login com e-mail real + senha própria (Modo Demo aceita nick no lugar do e-mail). */
async function signIn(email: string, password: string): Promise<Profile> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) throw new Error('Digita teu e-mail pra entrar.');
  if (!password) throw new Error('Digita a senha aí.');

  if (isDemo) {
    if (password !== CLUB_PASSWORD) throw new Error('Senha incorreta. No Modo Demo, usa "righub2026".');
    const db = loadDemo();
    // No Modo Demo não existe e-mail salvo: usa o que veio (ou a parte antes do @).
    const guess = cleanEmail.includes('@') ? cleanEmail.split('@')[0] : cleanEmail;
    const profile = demoProfileForNick(db, guess);
    setDemoSessionId(profile.id);
    return profile;
  }

  const sb = getSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email: cleanEmail, password });
  if (error || !data.user) throw new Error(traduzErro(error?.message ?? 'Falha ao entrar.'));
  const metaNick = (data.user.user_metadata?.nick as string | undefined)?.trim();
  await ensureProfile(data.user.id, metaNick || cleanEmail.split('@')[0]);
  const p = await getSession();
  if (!p) throw new Error('Não consegui carregar teu perfil. Tenta de novo.');
  return p;
}

/** Cadastro com Nick + E-mail real + Senha + Código da Panela. */
async function signUp(nick: string, email: string, password: string, clubCode: string): Promise<Profile> {
  const cleanNick = nick.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanNick) throw new Error('Escolhe um nick pra galera te achar.');
  if (!isEmail(cleanEmail)) throw new Error('Digita um e-mail válido (ex: voce@gmail.com).');
  if (password.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
  if (CLUB_CODE && clubCode.trim() !== CLUB_CODE) throw new Error('Código da Panela incorreto. Confere com o admin.');

  if (isDemo) {
    const db = loadDemo();
    const taken = db.profiles.some((p) => p.nick.toLowerCase() === cleanNick.toLowerCase());
    if (taken) throw new Error('Esse nick já está em uso na panela. Escolhe outro.');
    const profile: Profile = {
      id: uid(),
      nick: cleanNick,
      avatar_url: null,
      status_tag: null,
      archetype: null,
      game_ids: null,
      is_admin: db.profiles.length === 0,
      created_at: new Date().toISOString(),
    };
    db.profiles.push(profile);
    saveDemo(db);
    setDemoSessionId(profile.id);
    return profile;
  }

  const sb = getSupabase();
  const { data, error } = await sb.auth.signUp({
    email: cleanEmail,
    password,
    options: { data: { nick: cleanNick } },
  });
  if (error) throw new Error(traduzErro(error.message));
  if (data.user) await ensureProfile(data.user.id, cleanNick);
  const p = await getSession();
  if (!p) throw new Error('Conta criada! Confirma o e-mail pra entrar (ou desliga a confirmação no Supabase Auth).');
  return p;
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
    signUp,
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
      db.chatReactions = db.chatReactions.filter((r) => r.message_id !== id);
      db.chatPinned = db.chatPinned.map((p) => (p.message_id === id ? { ...p, message_id: null } : p));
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

  /* ------------------------- Perfil: nick / game_ids ------------------------- */

  async updateProfileNick(profileId: string, nick: string): Promise<void> {
    const clean = nick.trim();
    if (!clean) throw new Error('Escolhe um nick válido.');
    if (isDemo) {
      const db = loadDemo();
      const taken = db.profiles.some((p) => p.id !== profileId && p.nick.toLowerCase() === clean.toLowerCase());
      if (taken) throw new Error('Esse nick já está em uso na panela. Escolhe outro.');
      const p = db.profiles.find((x) => x.id === profileId);
      if (p) p.nick = clean;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('profiles').update({ nick: clean }).eq('id', profileId);
    if (error) {
      if (error.code === '23505' || /duplicate|unique/i.test(error.message)) {
        throw new Error('Esse nick já está em uso na panela. Escolhe outro.');
      }
      throw new Error(error.message);
    }
  },

  async updateProfileGameIds(profileId: string, gameIds: GameIds | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const p = db.profiles.find((x) => x.id === profileId);
      if (p) p.game_ids = gameIds;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('profiles').update({ game_ids: gameIds }).eq('id', profileId);
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Avisos ------------------------- */

  async listNotices(): Promise<Notice[]> {
    if (isDemo) {
      return [...loadDemo().notices].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }
    return selectAll<Notice>('notices', { column: 'created_at', ascending: false });
  },

  async createNotice(input: NoticeInput): Promise<Notice> {
    const payload = {
      user_id: input.user_id,
      category: input.category,
      content: input.content.trim(),
      expires_at: input.expires_at,
    };
    if (isDemo) {
      const db = loadDemo();
      const notice: Notice = { ...payload, id: uid(), created_at: new Date().toISOString() };
      db.notices.unshift(notice);
      saveDemo(db);
      return notice;
    }
    const { data, error } = await getSupabase().from('notices').insert(payload).select('*').single();
    if (error) throw new Error(error.message);
    return data as Notice;
  },

  async deleteNotice(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.notices = db.notices.filter((n) => n.id !== id);
      db.noticeAcks = db.noticeAcks.filter((a) => a.notice_id !== id);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('notices').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async listNoticeAcks(): Promise<NoticeAck[]> {
    if (isDemo) return [...loadDemo().noticeAcks];
    return selectAll<NoticeAck>('notice_acks');
  },

  async toggleNoticeAck(noticeId: string, userId: string, existingId: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      if (existingId) db.noticeAcks = db.noticeAcks.filter((a) => a.id !== existingId);
      else db.noticeAcks.push({ id: uid(), notice_id: noticeId, user_id: userId, created_at: new Date().toISOString() });
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    if (existingId) {
      const { error } = await sb.from('notice_acks').delete().eq('id', existingId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from('notice_acks').insert({ notice_id: noticeId, user_id: userId });
      if (error) throw new Error(error.message);
    }
  },

  /* ------------------------- Chat: reações / fixada ------------------------- */

  async listChatReactions(): Promise<ChatReaction[]> {
    if (isDemo) return [...loadDemo().chatReactions];
    return selectAll<ChatReaction>('chat_reactions');
  },

  async toggleChatReaction(messageId: string, userId: string, emoji: string, existingId: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      if (existingId) db.chatReactions = db.chatReactions.filter((r) => r.id !== existingId);
      else db.chatReactions.push({ id: uid(), message_id: messageId, user_id: userId, emoji, created_at: new Date().toISOString() });
      saveDemo(db);
      return;
    }
    const sb = getSupabase();
    if (existingId) {
      const { error } = await sb.from('chat_reactions').delete().eq('id', existingId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from('chat_reactions').insert({ message_id: messageId, user_id: userId, emoji });
      if (error) throw new Error(error.message);
    }
  },

  async getPinnedChat(): Promise<ChatPinned | null> {
    if (isDemo) return loadDemo().chatPinned.find((p) => p.id === 1) ?? null;
    const { data, error } = await getSupabase().from('chat_pinned').select('*').eq('id', 1).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as ChatPinned) ?? null;
  },

  async setPinnedChat(messageId: string | null, pinnedBy: string): Promise<void> {
    const row: ChatPinned = { id: 1, message_id: messageId, pinned_by: pinnedBy, pinned_at: new Date().toISOString() };
    if (isDemo) {
      const db = loadDemo();
      db.chatPinned = [row];
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('chat_pinned').upsert(row, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Bora Call? ------------------------- */

  async listCallSessions(): Promise<CallSession[]> {
    if (isDemo) {
      return [...loadDemo().callSessions].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }
    return selectAll<CallSession>('call_sessions', { column: 'created_at', ascending: false });
  },

  async createCallSession(input: Omit<CallSession, 'id' | 'created_at' | 'is_active'>): Promise<CallSession> {
    const payload = {
      user_id: input.user_id,
      game_title: input.game_title.trim(),
      scheduled_for: input.scheduled_for,
      note: input.note,
      is_active: true,
    };
    if (isDemo) {
      const db = loadDemo();
      const session: CallSession = { ...payload, id: uid(), created_at: new Date().toISOString() };
      db.callSessions.unshift(session);
      saveDemo(db);
      return session;
    }
    const { data, error } = await getSupabase().from('call_sessions').insert(payload).select('*').single();
    if (error) throw new Error(error.message);
    return data as CallSession;
  },

  async closeCallSession(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const s = db.callSessions.find((x) => x.id === id);
      if (s) s.is_active = false;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('call_sessions').update({ is_active: false }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  async deleteCallSession(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.callSessions = db.callSessions.filter((s) => s.id !== id);
      db.callRsvps = db.callRsvps.filter((r) => r.session_id !== id);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('call_sessions').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async listCallRsvps(): Promise<CallRsvp[]> {
    if (isDemo) return [...loadDemo().callRsvps];
    return selectAll<CallRsvp>('call_rsvps');
  },

  async setCallRsvp(sessionId: string, userId: string, status: CallRsvpStatus, _existingId: string | null): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.callRsvps = db.callRsvps.filter((r) => !(r.session_id === sessionId && r.user_id === userId));
      db.callRsvps.push({ id: uid(), session_id: sessionId, user_id: userId, status, created_at: new Date().toISOString() });
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase()
      .from('call_rsvps')
      .upsert({ session_id: sessionId, user_id: userId, status }, { onConflict: 'session_id,user_id' });
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Comentários de setup ------------------------- */

  async listSetupComments(): Promise<SetupComment[]> {
    if (isDemo) {
      return [...loadDemo().setupComments].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }
    return selectAll<SetupComment>('setup_comments', { column: 'created_at', ascending: false });
  },

  async createSetupComment(input: Omit<SetupComment, 'id' | 'created_at'>): Promise<SetupComment> {
    const payload = {
      setup_id: input.setup_id,
      upgrade_id: input.upgrade_id,
      user_id: input.user_id,
      content: input.content.trim(),
    };
    if (isDemo) {
      const db = loadDemo();
      const comment: SetupComment = { ...payload, id: uid(), created_at: new Date().toISOString() };
      db.setupComments.push(comment);
      saveDemo(db);
      return comment;
    }
    const { data, error } = await getSupabase().from('setup_comments').insert(payload).select('*').single();
    if (error) throw new Error(error.message);
    return data as SetupComment;
  },

  async deleteSetupComment(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      db.setupComments = db.setupComments.filter((c) => c.id !== id);
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('setup_comments').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  /* ------------------------- Notificações ------------------------- */

  async listNotifications(recipientId: string): Promise<AppNotification[]> {
    if (isDemo) {
      return [...loadDemo().notifications]
        .filter((n) => n.recipient_id === recipientId)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    const { data, error } = await getSupabase()
      .from('notifications')
      .select('*')
      .eq('recipient_id', recipientId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as AppNotification[];
  },

  async createNotification(input: NotificationInput): Promise<AppNotification> {
    if (input.recipient_id === input.actor_id) {
      throw new Error('Não dá pra notificar o próprio autor.');
    }
    const payload = {
      recipient_id: input.recipient_id,
      actor_id: input.actor_id,
      type: input.type,
      title: input.title,
      link: input.link,
      read: false,
    };
    if (isDemo) {
      const db = loadDemo();
      const ntf: AppNotification = { ...payload, id: uid(), created_at: new Date().toISOString() };
      db.notifications.unshift(ntf);
      saveDemo(db);
      return ntf;
    }
    const { data, error } = await getSupabase().from('notifications').insert(payload).select('*').single();
    if (error) throw new Error(error.message);
    return data as AppNotification;
  },

  async markNotificationRead(id: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      const n = db.notifications.find((x) => x.id === id);
      if (n) n.read = true;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('notifications').update({ read: true }).eq('id', id);
    if (error) throw new Error(error.message);
  },

  async markAllNotificationsRead(recipientId: string): Promise<void> {
    if (isDemo) {
      const db = loadDemo();
      for (const n of db.notifications) if (n.recipient_id === recipientId) n.read = true;
      saveDemo(db);
      return;
    }
    const { error } = await getSupabase().from('notifications').update({ read: true }).eq('recipient_id', recipientId);
    if (error) throw new Error(error.message);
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

export type { DemoDB };
