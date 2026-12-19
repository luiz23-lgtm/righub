/**
 * Hooks compartilhados do pacote "Extras da Tropa".
 * Centralizam: carregamento de dados com fallback gracioso, assinatura Realtime
 * e presença ao vivo (Supabase Presence — zero escrita no banco).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '../lib/supabase';
import { extrasService, isMissingTableError } from '../services/extrasService';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { PresenceStatus, PresenceUser } from '../types/extras';

interface LoadableRows<T> {
  rows: T[];
  loading: boolean;
  /** `true` quando a tabela ainda não existe no Supabase (mostrar aviso do módulo). */
  missing: boolean;
  reload: () => Promise<void>;
}

/**
 * Carrega uma lista com fallback: em caso de tabela ausente marca `missing`
 * (a UI mostra o aviso do módulo) e nunca quebra a tela.
 */
export function useExtraRows<T>(loader: () => Promise<T[]>, deps: unknown[] = []): LoadableRows<T> {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async () => {
    try {
      const data = await loaderRef.current();
      setRows(data);
      setMissing(false);
    } catch (err) {
      setRows([]);
      setMissing(isMissingTableError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { rows, loading, missing, reload };
}

/** Assina mudanças Realtime (`postgres_changes`) de uma ou mais tabelas. */
export function useExtrasRealtime(tables: string[], onChange: () => void): void {
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  const key = tables.join(',');

  useEffect(() => {
    if (extrasService.isDemo) return;
    const list = key.split(',');
    const sb = getSupabase();
    const channel = sb.channel(`righub-extras-db-${key}`);
    for (const table of list) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => cbRef.current());
    }
    channel.subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [key]);
}

interface PresenceIdentity {
  id: string;
  nick: string;
  avatar_url: string | null;
}

/**
 * Presença ao vivo no canal `righub-presence` (Realtime Presence).
 * Em Modo Demo devolve apenas o próprio usuário.
 */
export function usePresence(profile: PresenceIdentity | null, status: PresenceStatus): PresenceUser[] {
  const [users, setUsers] = useState<PresenceUser[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const profileId = profile?.id ?? null;

  useEffect(() => {
    if (!profile) {
      setUsers([]);
      return;
    }
    if (extrasService.isDemo) {
      setUsers([{ userId: profile.id, nick: profile.nick, avatar_url: profile.avatar_url, status }]);
      return;
    }
    const sb = getSupabase();
    const channel = sb.channel('righub-presence', { config: { presence: { key: profile.id } } });
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState() as Record<string, unknown>;
      const list: PresenceUser[] = [];
      for (const key of Object.keys(state)) {
        const metas = state[key] as PresenceUser[];
        for (const meta of metas) list.push(meta);
      }
      setUsers(list);
    });
    channel.subscribe((subscribeStatus) => {
      if (subscribeStatus === 'SUBSCRIBED') {
        void channel.track({ userId: profile.id, nick: profile.nick, avatar_url: profile.avatar_url, status });
      }
    });
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void sb.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  // Reenvia a presença quando o status efêmero muda.
  useEffect(() => {
    const channel = channelRef.current;
    if (!channel || !profile) return;
    void channel.track({ userId: profile.id, nick: profile.nick, avatar_url: profile.avatar_url, status });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, profileId]);

  return users;
}

/** Status efêmero persistido no localStorage (não vai pro banco). */
const PRESENCE_LS_KEY = 'righub:presence:status';

export function readPresenceStatus(): PresenceStatus {
  try {
    const raw = localStorage.getItem(PRESENCE_LS_KEY);
    if (raw === 'de_boa' || raw === 'em_partida' || raw === 'no_gabinete' || raw === 'ausente') return raw;
  } catch {
    // ignora
  }
  return 'de_boa';
}

export function writePresenceStatus(status: PresenceStatus): void {
  try {
    localStorage.setItem(PRESENCE_LS_KEY, status);
  } catch {
    // ignora
  }
}
