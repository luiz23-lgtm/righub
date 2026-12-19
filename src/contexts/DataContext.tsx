import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { dataService, isDemo } from '../services/dataService';
import { fetchNews } from '../services/newsService';
import { getSupabase } from '../lib/supabase';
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
  NewsItem,
  PriceLog,
  Profile,
  Reaction,
  ReactionTargetType,
  Setup,
  Upgrade,
  WishlistItem,
} from '../types';

interface DataContextValue {
  loading: boolean;
  profiles: Profile[];
  setups: Setup[];
  upgrades: Upgrade[];
  wishlist: WishlistItem[];
  priceLogs: PriceLog[];
  posts: BoardPost[];
  interactions: BoardInteraction[];
  monthlyVotes: MonthlyVote[];
  reactions: Reaction[];
  activities: Activity[];
  games: Game[];
  gameInterests: GameInterest[];
  news: NewsItem[];
  chatMessages: ChatMessage[];
  /** `true` quando o Supabase Realtime do chat está conectado. */
  chatLive: boolean;

  refresh: () => Promise<void>;
  refreshNews: () => Promise<void>;
  refreshChat: () => Promise<void>;

  profileById: (id: string) => Profile | null;
  setupById: (id: string) => Setup | null;
  upgradesFor: (setupId: string) => Upgrade[];

  createSetup: (input: Omit<Setup, 'id' | 'created_at' | 'updated_at'>) => Promise<Setup>;
  updateSetup: (id: string, patch: Partial<Setup>) => Promise<void>;
  deleteSetup: (id: string) => Promise<void>;
  createUpgrade: (input: Omit<Upgrade, 'id' | 'created_at'>) => Promise<void>;
  createWishlistItem: (input: Omit<WishlistItem, 'id' | 'created_at'>) => Promise<void>;
  deleteWishlistItem: (id: string) => Promise<void>;
  createPriceLog: (input: Omit<PriceLog, 'id' | 'created_at'>) => Promise<void>;

  createPost: (input: Omit<BoardPost, 'id' | 'created_at'>) => Promise<BoardPost>;
  deletePost: (id: string) => Promise<void>;
  updatePostMetadata: (id: string, metadata: BoardPost['metadata']) => Promise<void>;
  toggleJoinIdea: (postId: string, userId: string) => Promise<void>;
  votePoll: (postId: string, userId: string, choice: string) => Promise<void>;

  setMonthlyVote: (voterId: string, setupId: string, monthKey: string) => Promise<void>;
  toggleReaction: (targetType: ReactionTargetType, targetId: string, userId: string, emoji: string) => Promise<void>;
  addActivity: (userId: string, actionType: string, summary: string, refId: string | null) => Promise<void>;

  createGame: (userId: string, input: GameInput) => Promise<Game>;
  updateGame: (id: string, patch: Partial<GameInput> & { played_at?: string }) => Promise<void>;
  deleteGame: (id: string) => Promise<void>;
  toggleGameInterest: (gameId: string, userId: string) => Promise<void>;

  createChatMessage: (input: ChatMessageInput) => Promise<ChatMessage>;
  deleteChatMessage: (id: string, mediaUrl: string | null) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [setups, setSetups] = useState<Setup[]>([]);
  const [upgrades, setUpgrades] = useState<Upgrade[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [priceLogs, setPriceLogs] = useState<PriceLog[]>([]);
  const [posts, setPosts] = useState<BoardPost[]>([]);
  const [interactions, setInteractions] = useState<BoardInteraction[]>([]);
  const [monthlyVotes, setMonthlyVotes] = useState<MonthlyVote[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [gameInterests, setGameInterests] = useState<GameInterest[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLive, setChatLive] = useState(false);

  const refresh = useCallback(async () => {
    const [
      prof,
      set,
      upg,
      wish,
      prices,
      board,
      inter,
      votes,
      reacts,
      acts,
      gms,
      interests,
      newsItems,
      chat,
    ] = await Promise.all([
      dataService.listProfiles(),
      dataService.listSetups(),
      dataService.listUpgrades(),
      dataService.listWishlist(),
      dataService.listPriceLogs(),
      dataService.listPosts(),
      dataService.listBoardInteractions(),
      dataService.listMonthlyVotes(),
      dataService.listReactions(),
      dataService.listActivities(),
      dataService.listGames(),
      dataService.listGameInterests(),
      fetchNews().catch(() => [] as NewsItem[]),
      dataService.listChatMessages().catch(() => [] as ChatMessage[]),
    ]);
    setProfiles(prof);
    setSetups(set);
    setUpgrades(upg);
    setWishlist(wish);
    setPriceLogs(prices);
    setPosts(board);
    setInteractions(inter);
    setMonthlyVotes(votes);
    setReactions(reacts);
    setActivities(acts);
    setGames(gms);
    setGameInterests(interests);
    setNews(newsItems);
    setChatMessages(chat);
  }, []);

  /** Recarrega somente as notícias (botão discreto do Radar). */
  const refreshNews = useCallback(async () => {
    try {
      setNews(await fetchNews());
    } catch {
      setNews([]);
    }
  }, []);

  /** Recarrega somente as mensagens do chat (Realtime e mutações). */
  const refreshChat = useCallback(async () => {
    try {
      setChatMessages(await dataService.listChatMessages());
    } catch {
      // mantém o que já está na tela.
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (mounted) await refresh();
      } catch {
        // mantém estados vazios; os estados vazios bonitos cobrem isso.
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refresh]);

  /** Supabase Realtime: mantém o chat atualizado em tempo real (só em produção). */
  useEffect(() => {
    if (isDemo) return;
    const sb = getSupabase();
    const channel = sb
      .channel('righub-chat')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, () => {
        void refreshChat();
      })
      .subscribe((status) => {
        setChatLive(status === 'SUBSCRIBED');
      });
    return () => {
      setChatLive(false);
      void sb.removeChannel(channel);
    };
  }, [refreshChat]);

  const profileById = useCallback((id: string) => profiles.find((p) => p.id === id) ?? null, [profiles]);
  const setupById = useCallback((id: string) => setups.find((s) => s.id === id) ?? null, [setups]);
  const upgradesFor = useCallback(
    (setupId: string) => upgrades.filter((u) => u.setup_id === setupId),
    [upgrades],
  );

  const value = useMemo<DataContextValue>(
    () => ({
      loading,
      profiles,
      setups,
      upgrades,
      wishlist,
      priceLogs,
      posts,
      interactions,
      monthlyVotes,
      reactions,
      activities,
      games,
      gameInterests,
      news,
      chatMessages,
      chatLive,
      refresh,
      refreshNews,
      refreshChat,
      profileById,
      setupById,
      upgradesFor,

      async createSetup(input) {
        const created = await dataService.createSetup(input);
        await refresh();
        return created;
      },
      async updateSetup(id, patch) {
        await dataService.updateSetup(id, patch);
        await refresh();
      },
      async deleteSetup(id) {
        await dataService.deleteSetup(id);
        await refresh();
      },
      async createUpgrade(input) {
        await dataService.createUpgrade(input);
        await refresh();
      },
      async createWishlistItem(input) {
        await dataService.createWishlistItem(input);
        await refresh();
      },
      async deleteWishlistItem(id) {
        await dataService.deleteWishlistItem(id);
        await refresh();
      },
      async createPriceLog(input) {
        await dataService.createPriceLog(input);
        await refresh();
      },
      async createPost(input) {
        const created = await dataService.createPost(input);
        await refresh();
        return created;
      },
      async deletePost(id) {
        await dataService.deletePost(id);
        await refresh();
      },
      async updatePostMetadata(id, metadata) {
        await dataService.updatePostMetadata(id, metadata);
        await refresh();
      },
      async toggleJoinIdea(postId, userId) {
        const existing = interactions.find(
          (i) => i.post_id === postId && i.user_id === userId && i.interaction_type === 'join_idea',
        );
        await dataService.toggleJoinIdea(postId, userId, existing?.id ?? null);
        await refresh();
      },
      async votePoll(postId, userId, choice) {
        const existing = interactions.find(
          (i) => i.post_id === postId && i.user_id === userId && i.interaction_type === 'poll_vote',
        );
        await dataService.votePoll(postId, userId, choice, existing?.id ?? null);
        await refresh();
      },
      async setMonthlyVote(voterId, setupId, monthKey) {
        await dataService.setMonthlyVote(voterId, setupId, monthKey);
        await refresh();
      },
      async toggleReaction(targetType, targetId, userId, emoji) {
        const existing = reactions.find(
          (r) => r.target_type === targetType && r.target_id === targetId && r.user_id === userId && r.emoji === emoji,
        );
        await dataService.toggleReaction(targetType, targetId, userId, emoji, existing?.id ?? null);
        await refresh();
      },
      async addActivity(userId, actionType, summary, refId) {
        await dataService.addActivity(userId, actionType, summary, refId);
        await refresh();
      },
      async createGame(userId, input) {
        const created = await dataService.createGame(userId, input);
        await refresh();
        return created;
      },
      async updateGame(id, patch) {
        await dataService.updateGame(id, patch);
        await refresh();
      },
      async deleteGame(id) {
        await dataService.deleteGame(id);
        await refresh();
      },
      async toggleGameInterest(gameId, userId) {
        const existing = gameInterests.find((i) => i.game_id === gameId && i.user_id === userId);
        await dataService.toggleGameInterest(gameId, userId, existing?.id ?? null);
        await refresh();
      },
      async createChatMessage(input) {
        const created = await dataService.createChatMessage(input);
        await refreshChat();
        return created;
      },
      async deleteChatMessage(id, mediaUrl) {
        await dataService.deleteChatMessage(id, mediaUrl);
        await refreshChat();
      },
    }),
    [
      loading,
      profiles,
      setups,
      upgrades,
      wishlist,
      priceLogs,
      posts,
      interactions,
      monthlyVotes,
      reactions,
      activities,
      games,
      gameInterests,
      news,
      chatMessages,
      chatLive,
      refresh,
      refreshNews,
      refreshChat,
      profileById,
      setupById,
      upgradesFor,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData deve ser usado dentro de DataProvider');
  return ctx;
}
