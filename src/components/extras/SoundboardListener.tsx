import { useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getSupabase } from '../../lib/supabase';
import { extrasService } from '../../services/extrasService';
import { isSafeUrl, isSoundboardMuted } from '../../utils/extras';

const BROADCAST_CHANNEL = 'righub-extras';

/**
 * Escuta o canal `righub-extras` e reproduz os sons do Soundboard disparados
 * pela tropa (Realtime Broadcast — zero escrita no banco). Fica montado no Layout.
 */
export function SoundboardListener() {
  const { profile } = useAuth();
  const myId = profile?.id ?? null;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastPlayRef = useRef(0);

  useEffect(() => {
    if (extrasService.isDemo) return;
    const sb = getSupabase();
    const channel = sb.channel(BROADCAST_CHANNEL);
    channel.on('broadcast', { event: 'soundboard_play' }, (message) => {
      const payload = message.payload as { userId?: string; audioUrl?: string } | null;
      if (!payload?.audioUrl || payload.userId === myId) return;
      if (isSoundboardMuted() || !isSafeUrl(payload.audioUrl)) return;
      const now = Date.now();
      if (now - lastPlayRef.current < 1500) return;
      lastPlayRef.current = now;
      let audio = audioRef.current;
      if (!audio) {
        audio = new Audio();
        audioRef.current = audio;
      }
      audio.src = payload.audioUrl;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        // autoplay bloqueado: ignora
      });
    });
    channel.subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [myId]);

  return null;
}
