import { useMemo, useState } from 'react';
import { Activity, Plus, Thermometer, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { MAINTENANCE_KIND_LABEL, type MaintenanceKind, type MaintenanceLog } from '../../types/extras';
import { formatDate } from '../../utils/formatters';
import { ModuleNotReady } from './ModuleNotReady';

const KINDS: MaintenanceKind[] = ['limpeza', 'pasta_termica', 'formatacao', 'upgrade', 'outro'];

/** Gráfico SVG nativo (sem dependências) da evolução térmica em jogo. */
function TempChart({ logs }: { logs: MaintenanceLog[] }) {
  const series = logs
    .filter((l) => (l.cpu_load !== null || l.gpu_load !== null) && l.logged_at)
    .slice()
    .sort((a, b) => (a.logged_at < b.logged_at ? -1 : 1));
  if (series.length < 2) return null;

  const W = 600;
  const H = 180;
  const pad = 28;
  const maxTemp = 110;
  const n = series.length;
  const x = (i: number) => pad + (i * (W - pad * 2)) / (n - 1);
  const y = (t: number) => H - pad - (Math.min(t, maxTemp) / maxTemp) * (H - pad * 2);
  const line = (get: (l: MaintenanceLog) => number | null) => {
    const pts = series
      .map((l, i) => {
        const v = get(l);
        return v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      })
      .filter((p): p is string => p !== null);
    return pts.join(' ');
  };

  const cpuLine = line((l) => l.cpu_load);
  const gpuLine = line((l) => l.gpu_load);

  return (
    <div className="glass rounded-lg p-4 flex flex-col gap-2">
      <span className="font-label text-label-md text-on-surface-secondary">Evolução térmica em jogo (°C)</span>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Gráfico de temperaturas">
        {[40, 70, 100].map((t) => (
          <g key={t}>
            <line x1={pad} y1={y(t)} x2={W - pad} y2={y(t)} stroke="#27272A" strokeWidth="1" strokeDasharray="4 6" />
            <text x={4} y={y(t) + 4} fill="#71717A" fontSize="10" fontFamily="monospace">{t}</text>
          </g>
        ))}
        {cpuLine && <polyline points={cpuLine} fill="none" stroke="#22D3EE" strokeWidth="2" />}
        {gpuLine && <polyline points={gpuLine} fill="none" stroke="#8B5CF6" strokeWidth="2" />}
        {series.map((l, i) => (
          <g key={l.id}>
            {l.cpu_load !== null && <circle cx={x(i)} cy={y(l.cpu_load)} r="2.5" fill="#22D3EE" />}
            {l.gpu_load !== null && <circle cx={x(i)} cy={y(l.gpu_load)} r="2.5" fill="#8B5CF6" />}
          </g>
        ))}
      </svg>
      <div className="flex flex-wrap items-center gap-4 font-mono text-mono-sm text-on-surface-muted">
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-0.5 bg-primary inline-block" /> CPU</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-0.5 bg-secondary inline-block" /> GPU</span>
      </div>
    </div>
  );
}

/** Bloco C — Diário de Temperaturas & Manutenção. */
export function MaintenancePanel() {
  const { profile } = useAuth();
  const { setups } = useData();
  const toast = useToast();
  const { rows, loading, missing, reload } = useExtraRows<MaintenanceLog>(() => extrasService.listMaintenanceLogs(), []);
  useExtrasRealtime(['maintenance_logs'], reload);
  const [formOpen, setFormOpen] = useState(false);

  const diff = useMemo(() => {
    const withLoad = rows.filter((l) => l.cpu_load !== null || l.gpu_load !== null).slice();
    if (withLoad.length < 2) return null;
    withLoad.sort((a, b) => (a.logged_at < b.logged_at ? -1 : 1));
    const first = withLoad[0];
    const last = withLoad[withLoad.length - 1];
    const cpu = first.cpu_load !== null && last.cpu_load !== null ? last.cpu_load - first.cpu_load : null;
    const gpu = first.gpu_load !== null && last.gpu_load !== null ? last.gpu_load - first.gpu_load : null;
    return { cpu, gpu };
  }, [rows]);

  const setupTitle = (id: string | null) => (id ? setups.find((s) => s.id === id)?.title ?? null : null);

  const handleDelete = async (log: MaintenanceLog) => {
    if (!window.confirm('Apagar esse registro?')) return;
    try {
      await extrasService.deleteMaintenanceLog(log.id);
      await reload();
      toast.info('Registro apagado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Temperaturas & Manutenção</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">Acompanha o antes/depois de limpeza, pasta térmica e upgrades.</p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} disabled={!profile} className="btn-primary shrink-0">
          <Plus size={16} /> Registrar
        </button>
      </div>

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : rows.length === 0 ? (
        <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
          <Thermometer size={26} className="text-primary" />
          <p className="font-body text-body-md text-on-surface-secondary">Nenhum registro ainda. Anota a temperatura idle e em jogo!</p>
        </div>
      ) : (
        <>
          <TempChart logs={rows} />

          {diff && (diff.cpu !== null || diff.gpu !== null) && (
            <div className="glass rounded-lg p-3 flex flex-wrap items-center gap-3">
              <Activity size={16} className="text-success" />
              <span className="font-label text-label-md text-on-surface-secondary">Antes → depois:</span>
              {diff.cpu !== null && (
                <span className={`font-mono text-mono-sm ${diff.cpu <= 0 ? 'text-success' : 'text-danger'}`}>
                  CPU {diff.cpu <= 0 ? '' : '+'}{diff.cpu}°C
                </span>
              )}
              {diff.gpu !== null && (
                <span className={`font-mono text-mono-sm ${diff.gpu <= 0 ? 'text-success' : 'text-danger'}`}>
                  GPU {diff.gpu <= 0 ? '' : '+'}{diff.gpu}°C
                </span>
              )}
            </div>
          )}

          <div className="glass rounded-lg divide-y divide-outline overflow-hidden">
            {rows.map((log) => (
              <div key={log.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="pill pill-idle !py-0.5 !text-label-sm">{MAINTENANCE_KIND_LABEL[log.kind]}</span>
                    {setupTitle(log.setup_id) && <span className="font-mono text-mono-sm text-on-surface-muted">{setupTitle(log.setup_id)}</span>}
                    <span className="font-mono text-mono-sm text-on-surface-muted">{formatDate(log.logged_at)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1 font-mono text-mono-sm">
                    {log.cpu_idle !== null && <span className="text-on-surface-secondary">CPU idle {log.cpu_idle}°C</span>}
                    {log.cpu_load !== null && <span className="text-primary">CPU jogo {log.cpu_load}°C</span>}
                    {log.gpu_idle !== null && <span className="text-on-surface-secondary">GPU idle {log.gpu_idle}°C</span>}
                    {log.gpu_load !== null && <span className="text-secondary">GPU jogo {log.gpu_load}°C</span>}
                  </div>
                  {log.note && <p className="font-body text-body-sm text-on-surface-secondary mt-1 text-pretty">{log.note}</p>}
                </div>
                {profile?.id === log.user_id && (
                  <button type="button" onClick={() => void handleDelete(log)} className="btn-ghost !p-1.5 !text-danger shrink-0 self-start" aria-label="Apagar registro">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <MaintenanceFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        setups={setups.map((s) => ({ id: s.id, title: s.title }))}
        onCreate={async (input) => {
          if (!profile) return;
          try {
            await extrasService.createMaintenanceLog({ user_id: profile.id, ...input });
            await reload();
            setFormOpen(false);
            toast.success('Registro salvo!');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Não consegui salvar.');
          }
        }}
      />
    </section>
  );
}

function NumField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="label-text">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ''))} className="input font-mono" inputMode="numeric" placeholder="°C" />
    </label>
  );
}

function MaintenanceFormModal({
  open,
  onClose,
  setups,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  setups: { id: string; title: string }[];
  onCreate: (input: {
    setup_id: string | null;
    kind: MaintenanceKind;
    cpu_idle: number | null;
    cpu_load: number | null;
    gpu_idle: number | null;
    gpu_load: number | null;
    note: string | null;
    logged_at: string;
  }) => Promise<void>;
}) {
  const [setupId, setSetupId] = useState('');
  const [kind, setKind] = useState<MaintenanceKind>('limpeza');
  const [cpuIdle, setCpuIdle] = useState('');
  const [cpuLoad, setCpuLoad] = useState('');
  const [gpuIdle, setGpuIdle] = useState('');
  const [gpuLoad, setGpuLoad] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);

  const num = (v: string) => (v.trim() ? Number(v) : null);

  const submit = async () => {
    setBusy(true);
    try {
      await onCreate({
        setup_id: setupId || null,
        kind,
        cpu_idle: num(cpuIdle),
        cpu_load: num(cpuLoad),
        gpu_idle: num(gpuIdle),
        gpu_load: num(gpuLoad),
        note: note.trim() || null,
        logged_at: new Date(`${date}T12:00:00`).toISOString(),
      });
      setCpuIdle('');
      setCpuLoad('');
      setGpuIdle('');
      setGpuLoad('');
      setNote('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Registrar manutenção">
      <div className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Setup (opcional)</span>
            <select value={setupId} onChange={(e) => setSetupId(e.target.value)} className="input">
              <option value="">Sem vínculo</option>
              {setups.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Data</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="label-text">Tipo *</span>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={`pill ${kind === k ? 'pill-active' : 'pill-idle'}`}>
                {MAINTENANCE_KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </label>

        <div className="grid grid-cols-2 gap-gutter-md">
          <NumField label="CPU idle (°C)" value={cpuIdle} onChange={setCpuIdle} />
          <NumField label="CPU em jogo (°C)" value={cpuLoad} onChange={setCpuLoad} />
          <NumField label="GPU idle (°C)" value={gpuIdle} onChange={setGpuIdle} />
          <NumField label="GPU em jogo (°C)" value={gpuLoad} onChange={setGpuLoad} />
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="label-text">Observação</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="Ex: troquei pasta térmica, -12°C" />
        </label>

        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy} className="btn-primary flex-1 justify-center">
            <Thermometer size={16} /> Salvar
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
