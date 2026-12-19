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
import { useAuth } from './AuthContext';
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
  GameInput,
  GameInterest,
  MonthlyVote,
  NewsItem,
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
  chatReactions: ChatReaction[];
  chatPinned: ChatPinned | null;
  notices: Notice[];
  noticeAcks: NoticeAck[];
  callSessions: CallSession[];
  callRsvps: CallRsvp[];
  setupComments: SetupComment[];
  notifications: AppNotification[];
  /** `true` quando o Supabase Realtime do chat está conectado. */
  chatLive: boolean;

  refresh: () => Promise<void>;
  refreshNews: () => Promise<void>;
  refreshChat: () => Promise<void>;
  refreshNotices: () => Promise<void>;
  refreshCalls: () => Promise<void>;
  refreshComments: () => Promise<void>;
  refreshNotifications: () => Promise<void>;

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
  toggleChatReaction: (messageId: string, userId: string, emoji: string) => Promise<void>;
  pinChatMessage: (messageId: string | null, pinnedBy: string) => Promise<void>;

  createNotice: (input: NoticeInput) => Promise<Notice>;
  deleteNotice: (id: string) => Promise<void>;
  toggleNoticeAck: (noticeId: string, userId: string) => Promise<void>;

  createCallSession: (input: Omit<CallSession, 'id' | 'created_at' | 'is_active'>) => Promise<CallSession>;
  closeCallSession: (id: string) => Promise<void>;
  deleteCallSession: (id: string) => Promise<void>;
  setCallRsvp: (sessionId: string, userId: string, status: CallRsvpStatus) => Promise<void>;

  createSetupComment: (input: Omit<SetupComment, 'id' | 'created_at'>) => Promise<SetupComment>;
  deleteSetupComment: (id: string) => Promise<void>;

  createNotification: (input: NotificationInput) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const myId = profile?.id ?? null;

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
  const [chatReactions, setChatReactions] = useState<ChatReaction[]>([]);
  const [chatPinned, setChatPinned] = useState<ChatPinned | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticeAcks, setNoticeAcks] = useState<NoticeAck[]>([]);
  const [callSessions, setCallSessions] = useState<CallSession[]>([]);
  const [callRsvps, setCallRsvps] = useState<CallRsvp[]>([]);
  const [setupComments, setSetupComments] = useState<SetupComment[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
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
      cReacts,
      cPinned,
      ntc,
      nAcks,
      calls,
      rsvps,
      comments,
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
      dataService.listChatReactions().catch(() => [] as ChatReaction[]),
      dataService.getPinnedChat().catch(() => null),
      dataService.listNotices().catch(() => [] as Notice[]),
      dataService.listNoticeAcks().catch(() => [] as NoticeAck[]),
      dataService.listCallSessions().catch(() => [] as CallSession[]),
      dataService.listCallRsvps().catch(() => [] as CallRsvp[]),
      dataService.listSetupComments().catch(() => [] as SetupComment[]),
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
    setChatReactions(cReacts);
    setChatPinned(cPinned);
    setNotices(ntc);
    setNoticeAcks(nAcks);
    setCallSessions(calls);
    setCallRsvps(rsvps);
    setSetupComments(comments);
  }, []);

  /** Recarrega somente as notícias (botão discreto do Radar). */
  const refreshNews = useCallback(async () => {
    try {
      setNews(await fetchNews());
    } catch {
      setNews([]);
    }
  }, []);

  /** Recarrega mensagens, reações e mensagem fixada do chat. */
  const refreshChat = useCallback(async () => {
    try {
      const [msgs, reacts, pinned] = await Promise.all([
        dataService.listChatMessages(),
        dataService.listChatReactions(),
        dataService.getPinnedChat(),
      ]);
      setChatMessages(msgs);
      setChatReactions(reacts);
      setChatPinned(pinned);
    } catch {
      // mantém o que já está na tela.
    }
  }, []);

  const refreshNotices = useCallback(async () => {
    try {
      const [ntc, acks] = await Promise.all([dataService.listNotices(), dataService.listNoticeAcks()]);
      setNotices(ntc);
      setNoticeAcks(acks);
    } catch {
      // mantém.
    }
  }, []);

  const refreshCalls = useCallback(async () => {
    try {
      const [calls, rsvps] = await Promise.all([dataService.listCallSessions(), dataService.listCallRsvps()]);
      setCallSessions(calls);
      setCallRsvps(rsvps);
    } catch {
      // mantém.
    }
  }, []);

  const refreshComments = useCallback(async () => {
    try {
      setSetupComments(await dataService.listSetupComments());
    } catch {
      // mantém.
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!myId) {
      setNotifications([]);
      return;
    }
    try {
      setNotifications(await dataService.listNotifications(myId));
    } catch {
      // mantém.
    }
  }, [myId]);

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

  /** Carrega as notificações do usuário logado (muda quando troca de conta). */
  useEffect(() => {
    void refreshNotifications();
  }, [refreshNotifications]);

  /** Supabase Realtime: mantém chats, avisos, calls e comentários ao vivo. */
  useEffect(() => {
    if (isDemo) return;
    const sb = getSupabase();
    const channel = sb
      .channel('righub-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, () => void refreshChat())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reactions' }, () => void refreshChat())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_pinned' }, () => void refreshChat())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, () => void refreshNotices())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notice_acks' }, () => void refreshNotices())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'call_sessions' }, () => void refreshCalls())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'call_rsvps' }, () => void refreshCalls())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'setup_comments' }, () => void refreshComments())
      .subscribe((status) => {
        setChatLive(status === 'SUBSCRIBED');
      });
    return () => {
      setChatLive(false);
      void sb.removeChannel(channel);
    };
  }, [refreshChat, refreshNotices, refreshCalls, refreshComments]);

  /** Realtime das notificações, filtrado pelo destinatário logado. */
  useEffect(() => {
    if (isDemo || !myId) return;
    const sb = getSupabase();
    const channel = sb
      .channel(`righub-notifs-${myId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${myId}` },
        () => void refreshNotifications(),
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [myId, refreshNotifications]);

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
      chatReactions,
      chatPinned,
      notices,
      noticeAcks,
      callSessions,
      callRsvps,
      setupComments,
      notifications,
      chatLive,
      refresh,
      refreshNews,
      refreshChat,
      refreshNotices,
      refreshCalls,
      refreshComments,
      refreshNotifications,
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
      async toggleChatReaction(messageId, userId, emoji) {
        const existing = chatReactions.find(
          (r) => r.message_id === messageId && r.user_id === userId && r.emoji === emoji,
        );
        await dataService.toggleChatReaction(messageId, userId, emoji, existing?.id ?? null);
        await refreshChat();
      },
      async pinChatMessage(messageId, pinnedBy) {
        await dataService.setPinnedChat(messageId, pinnedBy);
        await refreshChat();
      },

      async createNotice(input) {
        const created = await dataService.createNotice(input);
        await refreshNotices();
        return created;
      },
      async deleteNotice(id) {
        await dataService.deleteNotice(id);
        await refreshNotices();
      },
      async toggleNoticeAck(noticeId, userId) {
        const existing = noticeAcks.find((a) => a.notice_id === noticeId && a.user_id === userId);
        await dataService.toggleNoticeAck(noticeId, userId, existing?.id ?? null);
        await refreshNotices();
      },

      async createCallSession(input) {
        const created = await dataService.createCallSession(input);
        await refreshCalls();
        return created;
      },
      async closeCallSession(id) {
        await dataService.closeCallSession(id);
        await refreshCalls();
      },
      async deleteCallSession(id) {
        await dataService.deleteCallSession(id);
        await refreshCalls();
      },
      async setCallRsvp(sessionId, userId, status) {
        const existing = callRsvps.find((r) => r.session_id === sessionId && r.user_id === userId);
        await dataService.setCallRsvp(sessionId, userId, status, existing?.id ?? null);
        await refreshCalls();
      },

      async createSetupComment(input) {
        const created = await dataService.createSetupComment(input);
        await refreshComments();
        return created;
      },
      async deleteSetupComment(id) {
        await dataService.deleteSetupComment(id);
        await refreshComments();
      },

      async createNotification(input) {
        await dataService.createNotification(input);
        await refreshNotifications();
      },
      async markNotificationRead(id) {
        await dataService.markNotificationRead(id);
        await refreshNotifications();
      },
      async markAllNotificationsRead() {
        if (!myId) return;
        await dataService.markAllNotificationsRead(myId);
        await refreshNotifications();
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
      chatReactions,
      chatPinned,
      notices,
      noticeAcks,
      callSessions,
      callRsvps,
      setupComments,
      notifications,
      chatLive,
      myId,
      refresh,
      refreshNews,
      refreshChat,
      refreshNotices,
      refreshCalls,
      refreshComments,
      refreshNotifications,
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
