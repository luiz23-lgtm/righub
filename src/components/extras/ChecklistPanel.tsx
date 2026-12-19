import { useCallback, useEffect, useState } from 'react';
import { CheckSquare, ListChecks, RotateCcw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { extrasService, isMissingTableError } from '../../services/extrasService';
import { CHECKLIST_STAGES } from '../../utils/extras';

const lsKey = (userId: string) => `righub:pc-checklist:${userId}`;

function readLocal(userId: string): string[] {
  try {
    const raw = localStorage.getItem(lsKey(userId));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(userId: string, items: string[]): void {
  try {
    localStorage.setItem(lsKey(userId), JSON.stringify(items));
  } catch {
    // ignora
  }
}

/** Bloco C — Checklist "Formatei / PC Novo" (salvo por usuário, com fallback localStorage). */
export function ChecklistPanel() {
  const { profile } = useAuth();
  const toast = useToast();
  const [done, setDone] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [remoteMissing, setRemoteMissing] = useState(false);

  const total = CHECKLIST_STAGES.reduce((s, stage) => s + stage.items.length, 0);

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }
    let mounted = true;
    (async () => {
      const local = readLocal(profile.id);
      if (mounted) setDone(new Set(local));
      try {
        const remote = await extrasService.getPcChecklist(profile.id);
        if (remote.length > 0 && mounted) {
          setDone(new Set(remote));
          writeLocal(profile.id, remote);
        }
      } catch (err) {
        if (isMissingTableError(err)) setRemoteMissing(true);
        // mantém o localStorage
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [profile]);

  const persist = useCallback(
    (next: Set<string>) => {
      if (!profile) return;
      const items = [...next];
      writeLocal(profile.id, items);
      extrasService.savePcChecklist(profile.id, items).catch((err) => {
        if (isMissingTableError(err)) setRemoteMissing(true);
      });
    },
    [profile],
  );

  const toggle = (key: string) => {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      persist(next);
      return next;
    });
  };

  const reset = () => {
    if (!profile) return;
    if (!window.confirm('Zerar o checklist?')) return;
    const empty = new Set<string>();
    setDone(empty);
    persist(empty);
    toast.info('Checklist zerado.');
  };

  const pct = total > 0 ? Math.round((done.size / total) * 100) : 0;

  if (!profile) {
    return (
      <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
        <ListChecks size={26} className="text-primary" />
        <p className="font-body text-body-md text-on-surface-secondary">Entra pra salvar teu checklist.</p>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Formatei / PC Novo</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">
            {done.size} de {total} passos concluídos{remoteMissing ? ' • salvo localmente' : ''}
          </p>
        </div>
        <button type="button" onClick={reset} className="btn-secondary shrink-0">
          <RotateCcw size={16} /> Zerar
        </button>
      </div>

      <div className="h-2 rounded-full bg-surface-elevated border border-outline overflow-hidden">
        <div className={`h-full ${pct >= 100 ? 'bg-success' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
      </div>

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : (
        <div className="flex flex-col gap-3">
          {CHECKLIST_STAGES.map((stage) => (
            <div key={stage.id} className="glass rounded-lg p-4 flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface-secondary">{stage.label}</span>
              <div className="flex flex-col gap-1">
                {stage.items.map((item, i) => {
                  const key = `${stage.id}:${i}`;
                  const checked = done.has(key);
                  return (
                    <label key={key} className="flex items-center gap-2.5 cursor-pointer py-1 select-none">
                      <span
                        className={`w-5 h-5 rounded-sm border flex items-center justify-center shrink-0 transition-colors duration-state-change ${
                          checked ? 'bg-primary border-primary text-on-primary' : 'border-outline-strong'
                        }`}
                      >
                        {checked && <CheckSquare size={14} />}
                      </span>
                      <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(key)} />
                      <span className={`font-body text-body-sm ${checked ? 'text-on-surface-muted line-through' : 'text-on-surface'}`}>{item}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
