import { Settings2, X } from 'lucide-react';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import type { Sticker } from '../../types/extras';

/** Mini-picker de figurinhas usado ao lado do clipe no Chat. */
export function StickerPicker({
  onPick,
  onManage,
  onClose,
}: {
  onPick: (sticker: Sticker) => void;
  onManage?: () => void;
  onClose: () => void;
}) {
  const { rows, loading, missing, reload } = useExtraRows<Sticker>(() => extrasService.listStickers(), []);
  useExtrasRealtime(['stickers'], reload);

  return (
    <div className="absolute bottom-14 left-0 z-20 glass rounded-lg p-2 w-[280px] shadow-xl">
      <header className="flex items-center justify-between px-1 pb-2">
        <span className="font-label text-label-sm text-on-surface-secondary">Figurinhas da Tropa</span>
        <div className="flex items-center gap-1">
          {onManage && (
            <button
              type="button"
              onClick={() => {
                onManage();
                onClose();
              }}
              className="p-1 rounded-full text-on-surface-muted hover:text-primary"
              aria-label="Gerenciar figurinhas"
              title="Gerenciar figurinhas"
            >
              <Settings2 size={15} />
            </button>
          )}
          <button type="button" onClick={onClose} className="p-1 rounded-full text-on-surface-muted hover:text-on-surface" aria-label="Fechar">
            <X size={15} />
          </button>
        </div>
      </header>

      {missing ? (
        <p className="px-1 py-3 font-body text-body-sm text-on-surface-secondary">
          Módulo pronto — rode o SQL extras no Supabase para ativar.
        </p>
      ) : loading ? (
        <p className="px-1 py-3 font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : rows.length === 0 ? (
        <p className="px-1 py-3 font-body text-body-sm text-on-surface-secondary">
          Nenhuma figurinha ainda. {onManage ? 'Vai em Extras › Figurinhas pra criar a primeira.' : ''}
        </p>
      ) : (
        <div className="grid grid-cols-4 gap-1.5 max-h-56 overflow-y-auto">
          {rows.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onPick(s)}
              className="aspect-square rounded-md border border-outline bg-surface-elevated/60 hover:border-primary p-1 transition-colors duration-state-change"
              title={s.name}
            >
              <img src={s.image_url} alt={s.name} className="w-full h-full object-contain" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
