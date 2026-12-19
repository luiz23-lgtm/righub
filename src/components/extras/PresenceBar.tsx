import { useState } from 'react';
import { Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Avatar } from '../ui/Avatar';
import { readPresenceStatus, usePresence, writePresenceStatus } from '../../hooks/useExtras';
import { PRESENCE_STATUS_LABEL, type PresenceStatus } from '../../types/extras';

const STATUSES: PresenceStatus[] = ['de_boa', 'em_partida', 'no_gabinete', 'ausente'];

/**
 * Barra compacta "Quem tá on agora".
 * Usa Supabase Realtime Presence (canal `righub-presence`) — zero escrita no banco.
 */
export function PresenceBar({ className = '', bare = false }: { className?: string; bare?: boolean }) {
  const { profile } = useAuth();
  const [status, setStatus] = useState<PresenceStatus>(readPresenceStatus);
  const users = usePresence(
    profile ? { id: profile.id, nick: profile.nick, avatar_url: profile.avatar_url } : null,
    status,
  );

  const changeStatus = (next: PresenceStatus) => {
    setStatus(next);
    writePresenceStatus(next);
  };

  return (
    <div
      className={`flex items-center gap-3 ${
        bare ? '' : 'rounded-lg border border-outline bg-surface-card/70 backdrop-blur-xl px-3 py-2'
      } ${className}`}
    >
      <span className="flex items-center gap-1.5 shrink-0 font-label text-label-md text-on-surface-secondary">
        <Users size={15} className="text-primary" />
        <span className="hidden sm:inline">Quem tá on agora</span>
        <span className="inline-flex items-center justify-center min-w-[18px] h-5 px-1 rounded-full bg-success-container text-on-success-container font-mono text-[10px] tabular-nums">
          {users.length}
        </span>
      </span>

      <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto">
        {users.length === 0 ? (
          <span className="font-mono text-mono-sm text-on-surface-muted">ninguém por aqui…</span>
        ) : (
          users.map((u) => (
            <span key={u.userId} className="relative shrink-0" title={`${u.nick} • ${PRESENCE_STATUS_LABEL[u.status]}`}>
              <Avatar nick={u.nick} url={u.avatar_url} size={28} />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-success border-2 border-surface-card" />
            </span>
          ))
        )}
      </div>

      {profile && (
        <label className="shrink-0 flex items-center gap-1.5">
          <span className="hidden md:inline font-label text-label-sm text-on-surface-muted">Meu status</span>
          <select
            value={status}
            onChange={(e) => changeStatus(e.target.value as PresenceStatus)}
            className="bg-surface-elevated border border-outline rounded-md px-2 py-1 font-label text-label-sm text-on-surface focus:outline-none focus:border-primary"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {PRESENCE_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
