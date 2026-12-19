import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import { Avatar } from './Avatar';
import { timeAgo } from '../../utils/formatters';

/** Sininho de notificações in-app com contador de não lidas e popover. */
export function BellMenu() {
  const { notifications, profileById, markNotificationRead, markAllNotificationsRead } = useData();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!profile) return null;

  const unread = notifications.filter((n) => !n.read).length;

  const openItem = async (id: string, link: string, read: boolean) => {
    if (!read) {
      try {
        await markNotificationRead(id);
      } catch {
        // ignora; a navegação segue
      }
    }
    setOpen(false);
    navigate(link || '/');
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? `Notificações (${unread} não lidas)` : 'Notificações'}
        className="btn-ghost !p-2 rounded-full relative"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-danger text-on-danger font-mono text-[10px] tabular-nums border border-surface">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Fechar notificações"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div className="absolute right-0 mt-2 z-50 w-[min(92vw,360px)] glass rounded-lg shadow-2xl overflow-hidden">
            <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-outline">
              <span className="font-label text-label-md text-on-surface">Notificações</span>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="inline-flex items-center gap-1 font-mono text-mono-sm text-primary hover:underline"
                >
                  <CheckCheck size={13} />
                  marcar todas
                </button>
              )}
            </header>
            <div className="max-h-[60vh] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-6 text-center font-body text-body-sm text-on-surface-secondary">
                  Nada por aqui ainda. 👀
                </p>
              ) : (
                <ul className="divide-y divide-outline">
                  {notifications.slice(0, 20).map((n) => {
                    const actor = profileById(n.actor_id);
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => void openItem(n.id, n.link, n.read)}
                          className={`w-full text-left flex items-start gap-2.5 px-4 py-3 hover:bg-surface-elevated transition-colors duration-state-change ${
                            n.read ? '' : 'bg-primary-container/15'
                          }`}
                        >
                          <Avatar nick={actor?.nick} url={actor?.avatar_url} size={30} />
                          <div className="min-w-0 flex-1">
                            <p className="font-body text-body-sm text-on-surface">{n.title}</p>
                            <span className="font-mono text-mono-sm text-on-surface-muted">{timeAgo(n.created_at)}</span>
                          </div>
                          {!n.read && <span className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
