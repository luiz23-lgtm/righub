import { useMemo, useState } from 'react';
import { Pencil, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { BINGO_PHRASES, isoWeekKey, weekKeyLabel } from '../../utils/extras';
import { ModuleNotReady } from './ModuleNotReady';
import type { BingoTile } from '../../types/extras';

/** Sorteia 16 frases distintas para a cartela da semana. */
function pickPhrases(): string[] {
  const pool = [...BINGO_PHRASES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 16);
}

/** Detecta linha, coluna ou diagonal completa na grade 4x4. */
function hasBingo(tiles: BingoTile[]): boolean {
  if (tiles.length < 16) return false;
  const byPos = new Map(tiles.map((t) => [t.position, t]));
  const marked = (pos: number) => (byPos.get(pos)?.checked_by.length ?? 0) > 0;
  const at = (r: number, c: number) => r * 4 + c;
  for (let r = 0; r < 4; r += 1) if ([0, 1, 2, 3].every((c) => marked(at(r, c)))) return true;
  for (let c = 0; c < 4; c += 1) if ([0, 1, 2, 3].every((r) => marked(at(r, c)))) return true;
  if ([0, 5, 10, 15].every(marked)) return true;
  if ([3, 6, 9, 12].every(marked)) return true;
  return false;
}

/** Bloco B — Bingo Semanal da Tropa (grade 4x4 por semana ISO). */
export function BingoPanel() {
  const { profile } = useAuth();
  const toast = useToast();
  const weekKey = useMemo(() => isoWeekKey(), []);
  const { rows: tiles, loading, missing, reload } = useExtraRows<BingoTile>(
    () => extrasService.listBingoTiles(weekKey),
    [weekKey],
  );
  useExtrasRealtime(['bingo_tiles'], reload);
  const [busy, setBusy] = useState(false);

  const ordered = useMemo(() => [...tiles].sort((a, b) => a.position - b.position), [tiles]);
  const bingo = useMemo(() => hasBingo(ordered), [ordered]);

  const generate = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      const phrases = pickPhrases();
      for (let i = 0; i < phrases.length; i += 1) {
        await extrasService.upsertBingoTile({
          week_key: weekKey,
          position: i,
          phrase: phrases[i],
          checked_by: [],
          created_by: profile.id,
        });
      }
      await reload();
      toast.success('Cartela da semana gerada!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui gerar a cartela.');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (tile: BingoTile) => {
    if (!profile) return;
    try {
      const checked = tile.checked_by.includes(profile.id)
        ? tile.checked_by.filter((id) => id !== profile.id)
        : [...tile.checked_by, profile.id];
      await extrasService.upsertBingoTile({
        week_key: tile.week_key,
        position: tile.position,
        phrase: tile.phrase,
        checked_by: checked,
        created_by: tile.created_by,
      });
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui marcar.');
    }
  };

  const editPhrase = async (tile: BingoTile) => {
    const next = window.prompt('Editar a frase do quadradinho:', tile.phrase);
    if (next === null) return;
    const phrase = next.trim().slice(0, 60);
    if (!phrase) return;
    try {
      await extrasService.upsertBingoTile({
        week_key: tile.week_key,
        position: tile.position,
        phrase,
        checked_by: tile.checked_by,
        created_by: tile.created_by,
      });
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui editar.');
    }
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Bingo Semanal</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">{weekKeyLabel(weekKey)} — clica no que a tropa testemunhou.</p>
        </div>
        <button type="button" onClick={() => void generate()} disabled={busy || !profile} className="btn-primary shrink-0">
          <RefreshCw size={16} /> {busy ? 'Gerando…' : 'Gerar cartela da semana'}
        </button>
      </div>

      {bingo && (
        <div className="glass rounded-lg p-3 flex items-center gap-2 border border-warning/40 bg-warning/5">
          <Trophy size={18} className="text-warning" />
          <span className="font-headline text-title-md text-warning">Bingo da Semana!</span>
        </div>
      )}

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : ordered.length === 0 ? (
        <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
          <Sparkles size={26} className="text-secondary" />
          <p className="font-body text-body-md text-on-surface-secondary">Ainda sem cartela nessa semana. Gera a primeira!</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ordered.map((tile) => {
            const count = tile.checked_by.length;
            const marked = profile ? tile.checked_by.includes(profile.id) : false;
            return (
              <div
                key={tile.id}
                className={`relative rounded-md border p-2.5 min-h-[92px] flex flex-col justify-between gap-1.5 transition-colors duration-state-change ${
                  count > 0 ? 'border-primary/60 bg-primary/10' : 'border-outline bg-surface-elevated/50'
                }`}
              >
                <button type="button" onClick={() => void toggle(tile)} className="text-left flex-1">
                  <span className="font-body text-body-sm text-on-surface text-pretty">{tile.phrase}</span>
                </button>
                <div className="flex items-center justify-between gap-1">
                  <span className={`font-mono text-[10px] ${count > 0 ? 'text-primary' : 'text-on-surface-muted'}`}>
                    {count > 0 ? `${count} testemunha(s)` : 'sem marca'}
                  </span>
                  <button type="button" onClick={() => void editPhrase(tile)} className="text-on-surface-muted hover:text-on-surface p-0.5" aria-label="Editar frase">
                    <Pencil size={12} />
                  </button>
                </div>
                {marked && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
