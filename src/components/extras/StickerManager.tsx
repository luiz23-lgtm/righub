import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { makeStickerFile } from '../../utils/extras';
import { ModuleNotReady } from './ModuleNotReady';
import type { Sticker } from '../../types/extras';

/** Aba "Figurinhas" em /extras: upload (canvas → .webp ≤256px ≤100KB) + gerenciamento. */
export function StickerManager() {
  const { profile } = useAuth();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { rows, loading, missing, reload } = useExtraRows<Sticker>(() => extrasService.listStickers(), []);
  useExtrasRealtime(['stickers'], reload);

  const handleFile = async (file: File) => {
    if (!profile) {
      toast.error('Entra pra criar figurinhas.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Escolhe um arquivo de imagem.');
      return;
    }
    setUploading(true);
    try {
      const stickerFile = await makeStickerFile(file);
      const url = await extrasService.uploadSticker(stickerFile, profile.id);
      const name = file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Figurinha';
      await extrasService.createSticker({ user_id: profile.id, name, image_url: url });
      await reload();
      toast.success('Figurinha criada!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui criar a figurinha.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (s: Sticker) => {
    if (!window.confirm(`Apagar a figurinha "${s.name}"?`)) return;
    try {
      await extrasService.deleteSticker(s.id);
      await extrasService.removeChatMediaUrl(s.image_url);
      await reload();
      toast.info('Figurinha apagada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Figurinhas da Tropa</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">
            Imagem quadrada ≤ 256px e ≤ 100 KB. Aparecem no picker do chat.
          </p>
        </div>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading || !profile} className="btn-primary shrink-0">
          <ImagePlus size={16} />
          {uploading ? 'Subindo...' : 'Nova'}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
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
        <p className="font-body text-body-sm text-on-surface-secondary">Nenhuma figurinha ainda. Manda a primeira!</p>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {rows.map((s) => (
            <div key={s.id} className="relative group rounded-md border border-outline bg-surface-elevated/60 p-1.5">
              <img src={s.image_url} alt={s.name} className="w-full aspect-square object-contain" loading="lazy" />
              <span className="block mt-1 font-mono text-[10px] text-on-surface-muted truncate">{s.name}</span>
              {profile?.id === s.user_id && (
                <button
                  type="button"
                  onClick={() => void handleDelete(s)}
                  className="absolute top-1 right-1 p-1 rounded-full bg-surface/80 text-on-surface-muted hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="Apagar figurinha"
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
