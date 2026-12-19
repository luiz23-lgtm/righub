import { useMemo, useState } from 'react';
import { Coins, Plus, Trash2, Trophy, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { formatCoins } from '../../utils/extras';
import { ModuleNotReady } from './ModuleNotReady';
import type { Bet, BetEntry } from '../../types/extras';

const BASE_COINS = 1000;

/**
 * Saldo derivado no front (sem risco de cheat em coluna de saldo):
 * base 1000 + ganhos líquidos - perdas - apostas abertas.
 */
function computeBalances(bets: Bet[], entries: BetEntry[]): Map<string, number> {
  const balances = new Map<string, number>();
  const add = (userId: string, delta: number) => balances.set(userId, (balances.get(userId) ?? 0) + delta);

  for (const bet of bets) {
    const betEntries = entries.filter((e) => e.bet_id === bet.id);
    if (bet.winning_option === null) {
      for (const e of betEntries) add(e.user_id, -e.amount); // apostas abertas ficam travadas
      continue;
    }
    const total = betEntries.reduce((s, e) => s + e.amount, 0);
    const winningPot = betEntries.filter((e) => e.option_index === bet.winning_option).reduce((s, e) => s + e.amount, 0);
    if (winningPot === 0 || winningPot === total) continue; // só um lado apostou → estorno (net 0)
    for (const e of betEntries) {
      if (e.option_index === bet.winning_option) add(e.user_id, (e.amount / winningPot) * total - e.amount);
      else add(e.user_id, -e.amount);
    }
  }
  return balances;
}

/** Bloco B — Bolão da Resenha com RigCoins fictícios. */
export function BetPanel() {
  const { profile } = useAuth();
  const { profiles } = useData();
  const toast = useToast();
  const { rows: bets, loading, missing, reload } = useExtraRows<Bet>(() => extrasService.listBets(), []);
  const { rows: entries, reload: reloadEntries } = useExtraRows<BetEntry>(() => extrasService.listBetEntries(), []);
  useExtrasRealtime(['bets', 'bet_entries'], () => {
    void reload();
    void reloadEntries();
  });

  const [formOpen, setFormOpen] = useState(false);

  const balances = useMemo(() => computeBalances(bets, entries), [bets, entries]);
  const myBalance = BASE_COINS + (profile ? balances.get(profile.id) ?? 0 : 0);

  const ranking = useMemo(() => {
    const ids = new Set<string>(balances.keys());
    if (profile) ids.add(profile.id);
    return [...ids]
      .map((id) => ({ id, nick: profiles.find((p) => p.id === id)?.nick ?? 'Alguém', balance: BASE_COINS + (balances.get(id) ?? 0) }))
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 5);
  }, [balances, profiles, profile]);

  const refreshAll = async () => {
    await reload();
    await reloadEntries();
  };

  const handleDelete = async (bet: Bet) => {
    if (!window.confirm('Apagar esse bolão?')) return;
    try {
      await extrasService.deleteBet(bet.id);
      await refreshAll();
      toast.info('Bolão apagado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Bolão da Resenha</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">RigCoins fictícios — sem dinheiro real.</p>
        </div>
        <div className="flex items-center gap-3">
          {profile && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning/15 text-warning border border-warning/40 font-mono text-mono-sm">
              <Coins size={14} /> {formatCoins(myBalance)}
            </span>
          )}
          <button type="button" onClick={() => setFormOpen(true)} disabled={!profile} className="btn-primary shrink-0">
            <Plus size={16} /> Novo bolão
          </button>
        </div>
      </div>

      {ranking.length > 0 && (
        <div className="glass rounded-lg p-4 flex flex-col gap-2">
          <span className="font-label text-label-md text-on-surface-secondary">Ranking de RigCoins</span>
          <div className="flex flex-wrap gap-2">
            {ranking.map((r, i) => (
              <span
                key={r.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-label text-label-sm ${
                  i === 0 ? 'bg-warning/15 text-warning border-warning/40' : 'bg-surface-elevated border-outline text-on-surface-secondary'
                }`}
              >
                {i === 0 && <Trophy size={12} />}
                {r.nick} • {formatCoins(r.balance)}
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : bets.length === 0 ? (
        <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
          <Coins size={26} className="text-warning" />
          <p className="font-body text-body-md text-on-surface-secondary">Nenhum bolão rolando. Cria o primeiro e desafia a tropa!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {bets.map((bet) => (
            <BetCard
              key={bet.id}
              bet={bet}
              entries={entries.filter((e) => e.bet_id === bet.id)}
              myId={profile?.id ?? null}
              myBalance={myBalance}
              onDelete={() => void handleDelete(bet)}
              onStake={async (optionIndex, amount) => {
                if (!profile) return;
                try {
                  await extrasService.createBetEntry({ bet_id: bet.id, user_id: profile.id, option_index: optionIndex, amount });
                  await reloadEntries();
                  toast.success('Aposta registrada!');
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Não consegui apostar.');
                }
              }}
              onClose={async (optionIndex) => {
                try {
                  await extrasService.updateBet(bet.id, { winning_option: optionIndex });
                  await refreshAll();
                  toast.success('Bolão encerrado e pote distribuído!');
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Não consegui encerrar.');
                }
              }}
            />
          ))}
        </div>
      )}

      <BetFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onCreate={async (question, options) => {
          if (!profile) return;
          try {
            await extrasService.createBet({ user_id: profile.id, question, options });
            await reload();
            setFormOpen(false);
            toast.success('Bolão criado!');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Não consegui criar.');
          }
        }}
      />
    </section>
  );
}

function BetCard({
  bet,
  entries,
  myId,
  myBalance,
  onStake,
  onClose,
  onDelete,
}: {
  bet: Bet;
  entries: BetEntry[];
  myId: string | null;
  myBalance: number;
  onStake: (optionIndex: number, amount: number) => Promise<void>;
  onClose: (optionIndex: number) => Promise<void>;
  onDelete: () => void;
}) {
  const isOwner = Boolean(myId && bet.user_id === myId);
  const isClosed = bet.winning_option !== null;
  const total = entries.reduce((s, e) => s + e.amount, 0);
  const myEntry = entries.find((e) => e.user_id === myId) ?? null;

  const [pending, setPending] = useState<number | null>(myEntry?.option_index ?? null);
  const [amount, setAmount] = useState(myEntry ? String(myEntry.amount) : '');
  const [busy, setBusy] = useState(false);

  const optionTotal = (index: number) => entries.filter((e) => e.option_index === index).reduce((s, e) => s + e.amount, 0);

  const stake = async () => {
    if (pending === null) return;
    const value = Math.floor(Number(amount));
    if (!value || value <= 0) {
      return;
    }
    const alreadyStaked = myEntry?.amount ?? 0;
    if (value > myBalance + alreadyStaked) return;
    setBusy(true);
    try {
      await onStake(pending, value);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="glass rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-title text-title-md text-on-surface">{bet.question}</h4>
        {isOwner && (
          <button type="button" onClick={onDelete} className="btn-ghost !p-1.5 !text-danger shrink-0" aria-label="Apagar bolão">
            <Trash2 size={14} />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {bet.options.map((opt, i) => {
          const ot = optionTotal(i);
          const pct = total > 0 ? Math.round((ot / total) * 100) : 0;
          const isWinner = bet.winning_option === i;
          const isPending = pending === i;
          return (
            <button
              key={i}
              type="button"
              disabled={isClosed}
              onClick={() => !isClosed && setPending(i)}
              className={`relative overflow-hidden rounded-md border px-3 py-2 text-left transition-colors duration-state-change ${
                isWinner ? 'border-success/60' : isPending && !isClosed ? 'border-primary' : 'border-outline'
              } ${isClosed ? 'cursor-default' : 'hover:border-outline-strong'}`}
            >
              <span
                className={`absolute inset-y-0 left-0 ${isWinner ? 'bg-success/20' : 'bg-primary/10'}`}
                style={{ width: `${pct}%` }}
                aria-hidden="true"
              />
              <span className="relative flex items-center justify-between gap-2">
                <span className="font-body text-body-sm text-on-surface inline-flex items-center gap-1.5">
                  {isWinner && <Trophy size={13} className="text-success" />}
                  {opt}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-muted">
                  {pct}% • {formatCoins(ot)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 font-mono text-mono-sm text-on-surface-muted">
        <span>Pote: {formatCoins(total)}</span>
        <span>{entries.length} aposta(s)</span>
      </div>

      {!isClosed && myId && (
        <div className="flex items-center gap-2">
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
            className="input !py-1.5 w-24 font-mono"
            inputMode="numeric"
            placeholder="RC"
          />
          <button type="button" onClick={() => void stake()} disabled={busy || pending === null || !amount} className="btn-primary !py-1.5 !px-3">
            {myEntry ? 'Atualizar' : 'Apostar'}
          </button>
          {myEntry && <span className="font-mono text-mono-sm text-on-surface-muted">tua aposta: {formatCoins(myEntry.amount)}</span>}
        </div>
      )}

      {!isClosed && isOwner && (
        <div className="flex flex-wrap items-center gap-2 border-t border-outline pt-3">
          <span className="font-label text-label-sm text-on-surface-secondary">Encerrar e marcar vencedor:</span>
          {bet.options.map((opt, i) => (
            <button key={i} type="button" onClick={() => void onClose(i)} className="pill pill-idle !text-label-sm">
              {opt}
            </button>
          ))}
        </div>
      )}

      {isClosed && <span className="font-mono text-mono-sm text-success">Encerrado — pote distribuído.</span>}
    </article>
  );
}

function BetFormModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (question: string, options: string[]) => Promise<void>;
}) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [busy, setBusy] = useState(false);

  const setOption = (index: number, value: string) =>
    setOptions((prev) => prev.map((o, i) => (i === index ? value : o)));

  const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
  const canSubmit = question.trim().length > 0 && cleanOptions.length >= 2 && cleanOptions.length <= 4 && new Set(cleanOptions).size === cleanOptions.length;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      await onCreate(question.trim(), cleanOptions);
      setQuestion('');
      setOptions(['', '']);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Novo bolão">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Pergunta *</span>
          <input value={question} onChange={(e) => setQuestion(e.target.value)} className="input" placeholder="Ex: Quem ganha a final hoje?" />
        </label>

        <div className="flex flex-col gap-2">
          <span className="label-text">Opções (2 a 4) *</span>
          {options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2">
              <input value={opt} onChange={(e) => setOption(i, e.target.value)} className="input flex-1" placeholder={`Opção ${i + 1}`} />
              {options.length > 2 && (
                <button type="button" onClick={() => setOptions((prev) => prev.filter((_, idx) => idx !== i))} className="btn-ghost !p-2 !text-danger" aria-label="Remover opção">
                  <X size={15} />
                </button>
              )}
            </div>
          ))}
          {options.length < 4 && (
            <button type="button" onClick={() => setOptions((prev) => [...prev, ''])} className="btn-secondary self-start !py-1.5 !px-3">
              <Plus size={15} /> Opção
            </button>
          )}
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy || !canSubmit} className="btn-primary flex-1 justify-center">
            <Coins size={16} /> Criar bolão
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
