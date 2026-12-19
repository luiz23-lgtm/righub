import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getSupabase } from '../../lib/supabase';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { isSoundboardMuted, isWithinUploadLimit, setSoundboardMuted } from '../../utils/extras';
import { ModuleNotReady } from './ModuleNotReady';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { SoundboardClip, SoundboardBroadcast } from '../../types/extras';

const BROADCAST_CHANNEL = 'righub-extras';
const RATE_LIMIT_MS = 3000;
const ACCEPT_AUDIO = '.mp3,.ogg,.wav,audio/mpeg,audio/ogg,audio/wav';

/** Painel do Soundboard: upload de sons curtos + disparo via Broadcast. */
export function SoundboardPanel() {
  const { profile } = useAuth();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastFireRef = useRef(0);
  const [uploading, setUploading] = useState(false);
  const [muted, setMuted] = useState(isSoundboardMuted);
  const { rows, loading, missing, reload } = useExtraRows<SoundboardClip>(() => extrasService.listSoundboard(), []);
  useExtrasRealtime(['soundboard_clips'], reload);

  // Canal persistente para disparar os sons (Realtime Broadcast — sem escrita no banco).
  useEffect(() => {
    if (extrasService.isDemo || !profile) return;
    const sb = getSupabase();
    const channel = sb.channel(BROADCAST_CHANNEL);
    channel.subscribe();
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void sb.removeChannel(channel);
    };
  }, [profile]);

  const fire = useCallback(
    async (clip: SoundboardClip) => {
      if (!profile) {
        toast.error('Entra pra usar o soundboard.');
        return;
      }
      const now = Date.now();
      if (now - lastFireRef.current < RATE_LIMIT_MS) {
        toast.info('Calma aí! Espera ~3s entre os sons.');
        return;
      }
      lastFireRef.current = now;

      // Reproduz localmente.
      try {
        await new Audio(clip.audio_url).play();
      } catch {
        // alguns navegadores bloqueiam autoplay; ignora
      }

      // Avisa a galera com a aba aberta.
      if (extrasService.isDemo) return;
      const payload: SoundboardBroadcast = {
        clipId: clip.id,
        userId: profile.id,
        nick: profile.nick,
        audioUrl: clip.audio_url,
      };
      try {
        await channelRef.current?.send({ type: 'broadcast', event: 'soundboard_play', payload });
      } catch {
        // broadcast nunca deve quebrar o clique
      }
    },
    [profile, toast],
  );

  const handleFile = async (file: File) => {
    if (!profile) {
      toast.error('Entra pra subir sons.');
      return;
    }
    if (!isWithinUploadLimit(file)) {
      toast.error('Áudio grande demais (máx. 100 KB).');
      return;
    }
    setUploading(true);
    try {
      const url = await extrasService.uploadSound(file, profile.id);
      const name = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Som';
      await extrasService.createSoundboardClip({ user_id: profile.id, name, audio_url: url });
      await reload();
      toast.success('Som adicionado ao soundboard!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui subir o som.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (clip: SoundboardClip) => {
    if (!window.confirm(`Apagar o som "${clip.name}"?`)) return;
    try {
      await extrasService.deleteSoundboardClip(clip.id);
      await extrasService.removeChatMediaUrl(clip.audio_url);
      await reload();
      toast.info('Som apagado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundboardMuted(next);
    toast.info(next ? 'Soundboard mutado.' : 'Soundboard ativado.');
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Soundboard da Tropa</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">
            Sons curtos (.mp3/.ogg/.wav ≤ 100 KB). Tocam pra quem tá com o app aberto.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className={muted ? 'btn-secondary' : 'btn-primary'}
            aria-pressed={muted}
            title={muted ? 'Ativar soundboard' : 'Mutar soundboard'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            {muted ? 'Mutado' : 'Mutar'}
          </button>
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading || !profile} className="btn-secondary">
            <Upload size={16} />
            {uploading ? 'Subindo...' : 'Som'}
          </button>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_AUDIO}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : rows.length === 0 ? (
        <p className="font-body text-body-sm text-on-surface-secondary">Sem sons ainda. Sobe os clássicos da tropa!</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {rows.map((clip) => (
            <div key={clip.id} className="flex items-center gap-1 rounded-full border border-outline bg-surface-elevated/60 pl-1 pr-1.5 py-1">
              <button
                type="button"
                onClick={() => void fire(clip)}
                className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0"
                aria-label={`Tocar ${clip.name}`}
              >
                <Play size={14} className="ml-0.5" />
              </button>
              <span className="font-label text-label-sm text-on-surface max-w-[120px] truncate">{clip.name}</span>
              {profile?.id === clip.user_id && (
                <button
                  type="button"
                  onClick={() => void handleDelete(clip)}
                  className="p-1 rounded-full text-on-surface-muted hover:text-danger"
                  aria-label="Apagar som"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
