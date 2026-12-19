import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { dataService, isDemo } from '../services/dataService';
import type { ArchetypeId, GameIds, Profile } from '../types';

export const VISITING_KEY = 'righub:visiting';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  isDemo: boolean;
  isVisitor: boolean;
  /** `true` quando o usuário optou por explorar sem login. */
  visiting: boolean;
  enterVisitor: () => void;
  signIn: (email: string, password: string) => Promise<Profile>;
  signUp: (nick: string, email: string, password: string, clubCode: string) => Promise<Profile>;
  signOut: () => Promise<void>;
  switchDemoUser: (profileId: string) => Promise<void>;
  resetDemo: () => Promise<void>;
  setStatusTag: (status: string | null) => Promise<void>;
  setArchetype: (archetype: ArchetypeId) => Promise<void>;
  setAvatar: (avatarUrl: string | null) => Promise<void>;
  updateNick: (nick: string) => Promise<void>;
  setGameIds: (gameIds: GameIds | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [visiting, setVisiting] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VISITING_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const p = await dataService.auth.getSession();
        if (mounted) setProfile(p);
      } catch {
        if (mounted) setProfile(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const p = await dataService.auth.signIn(email, password);
    setProfile(p);
    setVisiting(false);
    try {
      localStorage.removeItem(VISITING_KEY);
    } catch {
      // ignora
    }
    return p;
  }, []);

  const signUp = useCallback(async (nick: string, email: string, password: string, clubCode: string) => {
    const p = await dataService.auth.signUp(nick, email, password, clubCode);
    setProfile(p);
    setVisiting(false);
    try {
      localStorage.removeItem(VISITING_KEY);
    } catch {
      // ignora
    }
    return p;
  }, []);

  const enterVisitor = useCallback(() => {
    setVisiting(true);
    try {
      localStorage.setItem(VISITING_KEY, '1');
    } catch {
      // ignora
    }
  }, []);

  const signOut = useCallback(async () => {
    await dataService.auth.signOut();
    setProfile(null);
    setVisiting(false);
    try {
      localStorage.removeItem(VISITING_KEY);
    } catch {
      // ignora
    }
  }, []);

  const switchDemoUser = useCallback(async (profileId: string) => {
    dataService.auth.demoSwitchUser(profileId);
    const p = await dataService.auth.getSession();
    setProfile(p);
  }, []);

  const resetDemo = useCallback(async () => {
    dataService.auth.demoReset();
    const p = await dataService.auth.getSession();
    setProfile(p);
  }, []);

  const setStatusTag = useCallback(
    async (status: string | null) => {
      if (!profile) return;
      await dataService.updateProfileStatus(profile.id, status);
      setProfile((prev) => (prev ? { ...prev, status_tag: status } : prev));
    },
    [profile],
  );

  const setArchetype = useCallback(
    async (archetype: ArchetypeId) => {
      if (!profile) return;
      await dataService.updateProfileArchetype(profile.id, archetype);
      setProfile((prev) => (prev ? { ...prev, archetype } : prev));
    },
    [profile],
  );

  const setAvatar = useCallback(
    async (avatarUrl: string | null) => {
      if (!profile) return;
      await dataService.updateProfileAvatar(profile.id, avatarUrl);
      setProfile((prev) => (prev ? { ...prev, avatar_url: avatarUrl } : prev));
    },
    [profile],
  );

  const updateNick = useCallback(
    async (nick: string) => {
      if (!profile) return;
      await dataService.updateProfileNick(profile.id, nick);
      setProfile((prev) => (prev ? { ...prev, nick: nick.trim() } : prev));
    },
    [profile],
  );

  const setGameIds = useCallback(
    async (gameIds: GameIds | null) => {
      if (!profile) return;
      await dataService.updateProfileGameIds(profile.id, gameIds);
      setProfile((prev) => (prev ? { ...prev, game_ids: gameIds } : prev));
    },
    [profile],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      profile,
      loading,
      isDemo,
      isVisitor: profile === null,
      visiting,
      enterVisitor,
      signIn,
      signUp,
      signOut,
      switchDemoUser,
      resetDemo,
      setStatusTag,
      setArchetype,
      setAvatar,
      updateNick,
      setGameIds,
    }),
    [profile, loading, visiting, enterVisitor, signIn, signUp, signOut, switchDemoUser, resetDemo, setStatusTag, setArchetype, setAvatar, updateNick, setGameIds],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
