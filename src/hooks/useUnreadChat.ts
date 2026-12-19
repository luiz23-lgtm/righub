import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { CHAT_SEEN_EVENT, countUnreadChat } from '../utils/chat';

/**
 * Quantidade de mensagens não lidas no chat (de outras pessoas, após o
 * último `last_seen_chat_at`). Recalcula quando o chat é marcado como visto
 * ou quando outra aba mexe no localStorage.
 */
export function useUnreadChat(): number {
  const { profile } = useAuth();
  const { chatMessages } = useData();
  const [, bump] = useState(0);

  useEffect(() => {
    const handler = () => bump((n) => n + 1);
    window.addEventListener(CHAT_SEEN_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(CHAT_SEEN_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  return countUnreadChat(chatMessages, profile?.id);
}
