import { useState } from 'react';
import { Check, Copy, Plus, Server, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { SERVER_STATUS_META } from '../../utils/extras';
import { formatDate } from '../../utils/formatters';
import { ModuleNotReady } from './ModuleNotReady';
import type { GameServer, ServerStatus } from '../../types/extras';

const STATUSES: ServerStatus[] = ['online', 'manutencao', 'mod_novo'];

/** Bloco B — Central de Servidores & Mundos. */
export function ServersPanel() {
  const { profile } = useAuth();
  const toast = useToast();
  const { rows, loading, missing, reload } = useExtraRows<GameServer>(() => extrasService.listGameServers(), []);
  useExtrasRealtime(['game_servers'], reload);
  const [formOpen, setFormOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = async (server: GameServer) => {
    try {
      await navigator.clipboard.writeText(server.address);
      setCopiedId(server.id);
      window.setTimeout(() => setCopiedId((id) => (id === server.id ? null : id)), 1500);
      toast.success('Endereço copiado!');
    } catch {
      toast.error('Não consegui copiar.');
    }
  };

  const handleDelete = async (server: GameServer) => {
    if (!window.confirm(`Apagar "${server.name}"?`)) return;
    try {
      await extrasService.deleteGameServer(server.id);
      await reload();
      toast.info('Servidor removido.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui remover.');
    }
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Servidores & Mundos</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">IP, versão, modpack/seed e status dos servidores da tropa.</p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} disabled={!profile} className="btn-primary shrink-0">
          <Plus size={16} /> Novo
        </button>
      </div>

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : rows.length === 0 ? (
        <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
          <Server size={26} className="text-primary" />
          <p className="font-body text-body-md text-on-surface-secondary">Nenhum servidor cadastrado ainda.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {rows.map((s) => {
            const meta = SERVER_STATUS_META[s.status];
            return (
              <article key={s.id} className="glass rounded-lg p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-title text-title-md text-on-surface truncate">{s.name}</h4>
                    <span className="font-mono text-mono-sm text-on-surface-muted">{s.game}</span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-elevated border border-outline font-label text-label-sm shrink-0 ${meta.className}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void copy(s)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-surface-elevated border border-outline hover:border-outline-strong transition-colors duration-state-change"
                >
                  <span className="font-mono text-mono-sm text-on-surface truncate">{s.address}</span>
                  {copiedId === s.id ? <Check size={15} className="text-success shrink-0" /> : <Copy size={15} className="text-on-surface-muted shrink-0" />}
                </button>

                <div className="flex flex-wrap gap-1.5">
                  {s.version && <span className="pill pill-idle !py-0.5 !text-label-sm">{s.version}</span>}
                  {s.modpack && <span className="pill pill-idle !py-0.5 !text-label-sm truncate max-w-full">{s.modpack}</span>}
                </div>

                {s.notes && <p className="font-body text-body-sm text-on-surface-secondary text-pretty">{s.notes}</p>}

                <div className="flex items-center justify-between gap-2 mt-auto pt-1">
                  <span className="font-mono text-mono-sm text-on-surface-muted">
                    Backup: {s.last_backup ? formatDate(s.last_backup) : '—'}
                  </span>
                  {profile?.id === s.user_id && (
                    <button type="button" onClick={() => void handleDelete(s)} className="btn-ghost !p-1.5 !text-danger" aria-label="Apagar servidor">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ServerFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onCreate={async (input) => {
          if (!profile) return;
          try {
            await extrasService.createGameServer({ user_id: profile.id, ...input });
            await reload();
            setFormOpen(false);
            toast.success('Servidor cadastrado!');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Não consegui salvar.');
          }
        }}
      />
    </section>
  );
}

function ServerFormModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    game: string;
    address: string;
    version: string | null;
    modpack: string | null;
    status: ServerStatus;
    last_backup: string | null;
    notes: string | null;
  }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [game, setGame] = useState('');
  const [address, setAddress] = useState('');
  const [version, setVersion] = useState('');
  const [modpack, setModpack] = useState('');
  const [status, setStatus] = useState<ServerStatus>('online');
  const [lastBackup, setLastBackup] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit = name.trim() && game.trim() && address.trim();

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      await onCreate({
        name: name.trim(),
        game: game.trim(),
        address: address.trim(),
        version: version.trim() || null,
        modpack: modpack.trim() || null,
        status,
        last_backup: lastBackup || null,
        notes: notes.trim() || null,
      });
      setName('');
      setGame('');
      setAddress('');
      setVersion('');
      setModpack('');
      setLastBackup('');
      setNotes('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Novo servidor">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Nome *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Ex: Mundo da Panela" />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Jogo *</span>
            <input value={game} onChange={(e) => setGame(e.target.value)} className="input" placeholder="Minecraft / FiveM" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Versão</span>
            <input value={version} onChange={(e) => setVersion(e.target.value)} className="input" placeholder="1.21 / Build 3095" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">IP / Endereço *</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} className="input font-mono" placeholder="play.exemplo.com:25565" />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Modpack / Seed</span>
            <input value={modpack} onChange={(e) => setModpack(e.target.value)} className="input" placeholder="Better MC / seed 42069" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Último backup</span>
            <input type="date" value={lastBackup} onChange={(e) => setLastBackup(e.target.value)} className="input" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Status *</span>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <button key={s} type="button" onClick={() => setStatus(s)} className={`pill ${status === s ? 'pill-active' : 'pill-idle'}`}>
                {SERVER_STATUS_META[s].label}
              </button>
            ))}
          </div>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Observações</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Ex: Whitelist aberta pra tropa" />
        </label>

        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy || !canSubmit} className="btn-primary flex-1 justify-center">
            <Server size={16} /> Adicionar
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
