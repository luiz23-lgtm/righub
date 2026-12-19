import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { NOTICES_SEEN_EVENT, countUnreadNotices } from '../utils/notices';

/**
 * Quantidade de avisos ativos não vistos (de outras pessoas, após o último
 * `last_seen_notices_at`). Recalcula quando os avisos são marcados como vistos
 * ou quando outra aba mexe no localStorage.
 */
export function useUnreadNotices(): number {
  const { profile } = useAuth();
  const { notices } = useData();
  const [, bump] = useState(0);

  useEffect(() => {
    const handler = () => bump((n) => n + 1);
    window.addEventListener(NOTICES_SEEN_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(NOTICES_SEEN_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  return countUnreadNotices(notices, profile?.id);
}
