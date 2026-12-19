import { useState } from 'react';
import { Check, CircleDollarSign, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { SPLIT_KIND_LABEL, type GroupSplit, type GroupSplitMember, type SplitKind } from '../../types/extras';
import { formatBRL, parsePrice } from '../../utils/formatters';
import { ModuleNotReady } from './ModuleNotReady';

const KINDS: SplitKind[] = ['frete_gratis', 'assinatura_host', 'outro'];

/** Bloco C — Rachar / Compra coletiva. */
export function SplitPanel() {
  const { profile } = useAuth();
  const { profiles } = useData();
  const toast = useToast();
  const { rows: splits, loading, missing, reload } = useExtraRows<GroupSplit>(() => extrasService.listGroupSplits(), []);
  const { rows: members, reload: reloadMembers } = useExtraRows<GroupSplitMember>(() => extrasService.listGroupSplitMembers(), []);
  useExtrasRealtime(['group_splits', 'group_split_members'], () => {
    void reload();
    void reloadMembers();
  });
  const [formOpen, setFormOpen] = useState(false);

  const refreshAll = async () => {
    await reload();
    await reloadMembers();
  };

  const handleDelete = async (split: GroupSplit) => {
    if (!window.confirm(`Apagar "${split.title}"?`)) return;
    try {
      await extrasService.deleteGroupSplit(split.id);
      await refreshAll();
      toast.info('Racha apagado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Rachar / Compra Coletiva</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">Vaquinha da tropa com barra de progresso e marcação de Pix.</p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} disabled={!profile} className="btn-primary shrink-0">
          <Plus size={16} /> Novo
        </button>
      </div>

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : splits.length === 0 ? (
        <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
          <CircleDollarSign size={26} className="text-success" />
          <p className="font-body text-body-md text-on-surface-secondary">Nenhum racha rolando. Bora dividir uma compra?</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {splits.map((split) => (
            <SplitCard
              key={split.id}
              split={split}
              members={members.filter((m) => m.split_id === split.id)}
              myId={profile?.id ?? null}
              nickFor={(id) => profiles.find((p) => p.id === id)?.nick ?? 'Alguém'}
              avatarFor={(id) => profiles.find((p) => p.id === id)?.avatar_url ?? null}
              onDelete={() => void handleDelete(split)}
              onAdd={async (item, amount) => {
                if (!profile) return;
                try {
                  await extrasService.createSplitMember({ split_id: split.id, user_id: profile.id, item, amount });
                  await reloadMembers();
                  toast.success('Parte adicionada!');
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Não consegui adicionar.');
                }
              }}
              onUpdate={async (id, patch) => {
                try {
                  await extrasService.updateSplitMember(id, patch);
                  await reloadMembers();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Não consegui atualizar.');
                }
              }}
              onRemove={async (id) => {
                try {
                  await extrasService.deleteSplitMember(id);
                  await reloadMembers();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Não consegui remover.');
                }
              }}
            />
          ))}
        </div>
      )}

      <SplitFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onCreate={async (title, kind, target, notes) => {
          if (!profile) return;
          try {
            await extrasService.createGroupSplit({ user_id: profile.id, title, kind, target_amount: target, notes });
            await reload();
            setFormOpen(false);
            toast.success('Racha criado!');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Não consegui criar.');
          }
        }}
      />
    </section>
  );
}

function SplitCard({
  split,
  members,
  myId,
  nickFor,
  avatarFor,
  onAdd,
  onUpdate,
  onRemove,
  onDelete,
}: {
  split: GroupSplit;
  members: GroupSplitMember[];
  myId: string | null;
  nickFor: (id: string) => string;
  avatarFor: (id: string) => string | null;
  onAdd: (item: string | null, amount: number) => Promise<void>;
  onUpdate: (id: string, patch: Partial<GroupSplitMember>) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onDelete: () => void;
}) {
  const myMember = members.find((m) => m.user_id === myId) ?? null;
  const [item, setItem] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const gathered = members.reduce((s, m) => s + m.amount, 0);
  const pct = split.target_amount > 0 ? Math.min(100, Math.round((gathered / split.target_amount) * 100)) : 0;

  const add = async () => {
    const value = Number(amount);
    if (!value || value <= 0) return;
    setBusy(true);
    try {
      await onAdd(item.trim() || null, value);
      setItem('');
      setAmount('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="glass rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-title text-title-md text-on-surface text-pretty">{split.title}</h4>
          <span className="pill pill-idle !py-0.5 !text-label-sm mt-1 inline-block">{SPLIT_KIND_LABEL[split.kind]}</span>
        </div>
        {myId === split.user_id && (
          <button type="button" onClick={onDelete} className="btn-ghost !p-1.5 !text-danger shrink-0" aria-label="Apagar racha">
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {split.notes && <p className="font-body text-body-sm text-on-surface-secondary text-pretty">{split.notes}</p>}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between font-mono text-mono-sm">
          <span className="text-success">{formatBRL(gathered)}</span>
          <span className="text-on-surface-muted">meta {formatBRL(split.target_amount)}</span>
        </div>
        <div className="h-2 rounded-full bg-surface-elevated border border-outline overflow-hidden">
          <div className={`h-full ${pct >= 100 ? 'bg-success' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {members.length === 0 ? (
          <span className="font-mono text-mono-sm text-on-surface-muted">ninguém adicionou a parte ainda</span>
        ) : (
          members.map((m) => (
            <div key={m.id} className="flex items-center gap-2 py-1">
              <Avatar nick={nickFor(m.user_id)} url={avatarFor(m.user_id)} size={22} />
              <span className="font-body text-body-sm text-on-surface flex-1 min-w-0 truncate">
                {nickFor(m.user_id)} <span className="text-on-surface-muted">{m.item ? `• ${m.item}` : ''}</span>
              </span>
              <span className="font-mono text-mono-sm text-on-surface-secondary shrink-0">{formatBRL(m.amount)}</span>
              <button
                type="button"
                onClick={() => void onUpdate(m.id, { paid: !m.paid })}
                className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-label text-label-sm transition-colors duration-state-change ${
                  m.paid ? 'bg-success-container text-on-success-container border-success/40' : 'border-outline text-on-surface-muted'
                }`}
              >
                {m.paid ? <Check size={12} /> : null} Pix {m.paid ? 'feito ✅' : 'pendente'}
              </button>
              {m.user_id === myId && (
                <button type="button" onClick={() => void onRemove(m.id)} className="text-on-surface-muted hover:text-danger shrink-0" aria-label="Remover minha parte">
                  <X size={13} />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {myId && !myMember && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 border-t border-outline pt-3">
          <input value={item} onChange={(e) => setItem(e.target.value)} className="input flex-1 !py-1.5" placeholder="O que você leva" />
          <input value={amount} onChange={(e) => setAmount(e.target.value)} className="input w-24 !py-1.5 font-mono" inputMode="decimal" placeholder="R$" />
          <button type="button" onClick={() => void add()} disabled={busy || !amount} className="btn-secondary !py-1.5 justify-center">
            Entrar
          </button>
        </div>
      )}
      {myId && myMember && <span className="font-mono text-mono-sm text-on-surface-muted">tua parte: {formatBRL(myMember.amount)}</span>}
    </article>
  );
}

function SplitFormModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, kind: SplitKind, target: number, notes: string | null) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<SplitKind>('frete_gratis');
  const [target, setTarget] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const targetValue = parsePrice(target);
  const canSubmit = title.trim().length > 0 && targetValue !== null && targetValue > 0;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      await onCreate(title.trim(), kind, targetValue, notes.trim() || null);
      setTitle('');
      setTarget('');
      setNotes('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Novo racha">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Título *</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Ex: Frete grátis de 3 teclados" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Tipo *</span>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={`pill ${kind === k ? 'pill-active' : 'pill-idle'}`}>
                {SPLIT_KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Valor alvo (R$) *</span>
          <input value={target} onChange={(e) => setTarget(e.target.value)} className="input" inputMode="decimal" placeholder="Ex: 300" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Observações</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Ex: dividir igualmente em 4" />
        </label>
        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy || !canSubmit} className="btn-primary flex-1 justify-center">
            <CircleDollarSign size={16} /> Criar racha
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
