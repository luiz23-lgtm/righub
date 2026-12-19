import { useState } from 'react';
import { Check, Megaphone, Plus, Trash2, X } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useAuthGuard } from '../hooks/useAuthGuard';
import { Avatar } from './ui/Avatar';
import { Modal } from './ui/Modal';
import { timeAgo } from '../utils/formatters';
import type { CallRsvpStatus, CallSession } from '../types';

const RSVP_META: { value: CallRsvpStatus; label: string; emoji: string; activeClass: string }[] = [
  { value: 'in', label: 'Tô dentro', emoji: '🔥', activeClass: 'bg-success-container text-on-success-container border-success/40' },
  { value: 'late', label: 'Atraso 15 min', emoji: '⏰', activeClass: 'bg-warning-container text-on-warning-container border-warning/40' },
  { value: 'out', label: 'Não rola', emoji: '😞', activeClass: 'bg-danger-container text-on-danger-container border-danger/40' },
];

/**
 * "Bora Call?" — check-in rápido pra marcar partida agora.
 * Card self-contained: funciona na Home e no topo da aba Jogos.
 */
export function CallCard({ className = '' }: { className?: string }) {
  const {
    callSessions,
    callRsvps,
    profileById,
    closeCallSession,
    deleteCallSession,
    setCallRsvp,
    createNotification,
  } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const guard = useAuthGuard();
  const [open, setOpen] = useState(false);

  const myId = profile?.id ?? null;
  const active = callSessions.filter((s) => s.is_active).slice(0, 3);

  const handleRsvp = async (session: CallSession, status: CallRsvpStatus) => {
    if (!guard('Entra pra responder a call.')) return;
    if (!myId) return;
    try {
      await setCallRsvp(session.id, myId, status);
      const meta = RSVP_META.find((m) => m.value === status);
      if (session.user_id !== myId) {
        await createNotification({
          recipient_id: session.user_id,
          actor_id: myId,
          type: 'call',
          title: `${profile?.nick ?? 'Alguém'} respondeu "${meta?.label ?? ''}" na call de ${session.game_title}`,
          link: '/jogos',
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não deu pra responder.');
    }
  };

  const handleClose = async (session: CallSession) => {
    try {
      await closeCallSession(session.id);
      toast.info('Call encerrada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui encerrar.');
    }
  };

  const handleDelete = async (session: CallSession) => {
    if (!window.confirm('Apagar essa call?')) return;
    try {
      await deleteCallSession(session.id);
      toast.info('Call apagada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  return (
    <>
    <article className={`glass rounded-lg p-5 flex flex-col gap-3 turbo-rgb ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-on-surface flex items-center gap-1.5">
          <Megaphone size={16} className="text-primary" />
          Bora Call?
        </span>
        <button
          type="button"
          onClick={() => {
            if (!guard('Entra pra chamar a galera.')) return;
            setOpen(true);
          }}
          className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
        >
          <Plus size={14} />
          chamar galera
        </button>
      </div>

      {active.length === 0 ? (
        <p className="font-body text-body-sm text-on-surface-secondary">
          Ninguém chamou partida ainda. Bora ser o primeiro a gritar "bora call?".
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {active.map((s) => {
            const owner = profileById(s.user_id);
            const mine = s.user_id === myId;
            const myRsvp = callRsvps.find((r) => r.session_id === s.id && r.user_id === myId)?.status ?? null;
            const rsvpsOf = (status: CallRsvpStatus) => callRsvps.filter((r) => r.session_id === s.id && r.status === status);
            const confirmed = rsvpsOf('in');
            return (
              <li key={s.id} className="rounded-md bg-surface-elevated border border-outline p-3.5 flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar nick={owner?.nick} url={owner?.avatar_url} size={30} />
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-on-surface truncate">{s.game_title}</p>
                      <p className="font-mono text-mono-sm text-on-surface-muted truncate">
                        {owner?.nick ?? 'Alguém'}
                        {s.scheduled_for ? ` • ${s.scheduled_for}` : ''}
                        {s.note ? ` • ${s.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {mine && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleClose(s)}
                          className="btn-ghost !p-1.5 !border !border-outline"
                          title="Encerrar call"
                          aria-label="Encerrar call"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(s)}
                          className="btn-ghost !p-1.5 !text-danger"
                          title="Apagar call"
                          aria-label="Apagar call"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                    <span className="font-mono text-[10px] text-on-surface-muted">{timeAgo(s.created_at)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {RSVP_META.map((m) => {
                    const count = rsvpsOf(m.value).length;
                    const selected = myRsvp === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => void handleRsvp(s, m.value)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm border transition-colors duration-state-change ${
                          selected ? m.activeClass : 'bg-surface-card border-outline text-on-surface-secondary hover:border-outline-strong'
                        }`}
                      >
                        <span aria-hidden="true">{m.emoji}</span>
                        {m.label}
                        {count > 0 && <span className="font-mono tabular-nums">({count})</span>}
                      </button>
                    );
                  })}
                </div>

                {confirmed.length > 0 && (
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2">
                      {confirmed.slice(0, 5).map((r) => {
                        const p = profileById(r.user_id);
                        return <Avatar key={r.id} nick={p?.nick} url={p?.avatar_url} size={20} className="ring-2 ring-surface-elevated" />;
                      })}
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface-secondary truncate">
                      {confirmed.map((r) => profileById(r.user_id)?.nick ?? 'alguém').slice(0, 3).join(', ')} tá dentro
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </article>
    <CallModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function CallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createCallSession } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const [game, setGame] = useState('');
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!game.trim() || !profile) return;
    setBusy(true);
    try {
      await createCallSession({
        user_id: profile.id,
        game_title: game.trim(),
        scheduled_for: time.trim() || null,
        note: note.trim() || null,
      });
      toast.success('Call criada! Bora ver quem topa 🔥');
      setGame('');
      setTime('');
      setNote('');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui criar a call.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Bora Call? 🔥">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Jogo / assunto *</span>
          <input value={game} onChange={(e) => setGame(e.target.value)} className="input" placeholder="Ex: Valorant" />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Horário (opcional)</span>
            <input value={time} onChange={(e) => setTime(e.target.value)} className="input" placeholder="Ex: 20h30" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Nota (opcional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="Ex: Ranked" />
          </label>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy || !game.trim()} className="btn-primary flex-1 justify-center">
            <Megaphone size={16} />
            Chamar a galera
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            <X size={16} />
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
