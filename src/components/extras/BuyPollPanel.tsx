import { useMemo, useState } from 'react';
import { ExternalLink, Plus, ShoppingCart, ThumbsDown, ThumbsUp, Trash2, Timer } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { BUY_VERDICT_LABEL, type BuyPoll, type BuyPollVote, type BuyVerdict } from '../../types/extras';
import { sanitizeUrl } from '../../utils/extras';
import { formatBRL, parsePrice } from '../../utils/formatters';
import { ModuleNotReady } from './ModuleNotReady';

const VERDICTS: { value: BuyVerdict; icon: typeof ThumbsUp; className: string }[] = [
  { value: 'compra_ontem', icon: ThumbsUp, className: 'text-success' },
  { value: 'espera_promo', icon: Timer, className: 'text-warning' },
  { value: 'furada', icon: ThumbsDown, className: 'text-danger' },
];

/** Bloco C — Votação "Vale a Pena?". */
export function BuyPollPanel() {
  const { profile } = useAuth();
  const toast = useToast();
  const { rows: polls, loading, missing, reload } = useExtraRows<BuyPoll>(() => extrasService.listBuyPolls(), []);
  const { rows: votes, reload: reloadVotes } = useExtraRows<BuyPollVote>(() => extrasService.listBuyPollVotes(), []);
  useExtrasRealtime(['buy_polls', 'buy_poll_votes'], () => {
    void reload();
    void reloadVotes();
  });
  const [formOpen, setFormOpen] = useState(false);

  const handleDelete = async (poll: BuyPoll) => {
    if (!window.confirm(`Apagar "${poll.title}"?`)) return;
    try {
      await extrasService.deleteBuyPoll(poll.id);
      await reload();
      await reloadVotes();
      toast.info('Votação apagada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  if (missing) return <ModuleNotReady />;

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Vale a Pena?</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">Achou uma peça? A tropa vota se vale a pena.</p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} disabled={!profile} className="btn-primary shrink-0">
          <Plus size={16} /> Publicar
        </button>
      </div>

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : polls.length === 0 ? (
        <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
          <ShoppingCart size={26} className="text-primary" />
          <p className="font-body text-body-md text-on-surface-secondary">Nada publicado ainda. Manda um achado pra galera votar!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {polls.map((poll) => (
            <PollCard
              key={poll.id}
              poll={poll}
              votes={votes.filter((v) => v.poll_id === poll.id)}
              myId={profile?.id ?? null}
              onDelete={() => void handleDelete(poll)}
              onVote={async (verdict, comment) => {
                if (!profile) return;
                try {
                  await extrasService.upsertBuyPollVote({ poll_id: poll.id, user_id: profile.id, verdict, comment });
                  await reloadVotes();
                  toast.success('Voto registrado!');
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Não consegui votar.');
                }
              }}
            />
          ))}
        </div>
      )}

      <PollFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onCreate={async (input) => {
          if (!profile) return;
          try {
            await extrasService.createBuyPoll({ user_id: profile.id, ...input });
            await reload();
            setFormOpen(false);
            toast.success('Publicado!');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Não consegui publicar.');
          }
        }}
      />
    </section>
  );
}

function PollCard({
  poll,
  votes,
  myId,
  onDelete,
  onVote,
}: {
  poll: BuyPoll;
  votes: BuyPollVote[];
  myId: string | null;
  onDelete: () => void;
  onVote: (verdict: BuyVerdict, comment: string | null) => Promise<void>;
}) {
  const myVote = votes.find((v) => v.user_id === myId) ?? null;
  const [pending, setPending] = useState<BuyVerdict | null>(myVote?.verdict ?? null);
  const [comment, setComment] = useState(myVote?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const url = sanitizeUrl(poll.url);
  const imageUrl = sanitizeUrl(poll.image_url);

  const counts = useMemo(() => {
    const map: Record<BuyVerdict, number> = { compra_ontem: 0, espera_promo: 0, furada: 0 };
    for (const v of votes) map[v.verdict] += 1;
    return map;
  }, [votes]);
  const total = votes.length || 1;

  const submit = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await onVote(pending, comment.trim() || null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="glass rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        {imageUrl && <img src={imageUrl} alt={poll.title} className="w-16 h-16 rounded-md object-cover border border-outline shrink-0" loading="lazy" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-title text-title-md text-on-surface text-pretty">{poll.title}</h4>
            {myId === poll.user_id && (
              <button type="button" onClick={onDelete} className="btn-ghost !p-1.5 !text-danger shrink-0" aria-label="Apagar">
                <Trash2 size={14} />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-mono-sm text-on-surface-muted">
            {poll.price !== null && <span className="text-primary">{formatBRL(poll.price)}</span>}
            {poll.store && <span>{poll.store}</span>}
            {url && (
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                <ExternalLink size={12} /> link
              </a>
            )}
          </div>
        </div>
      </div>

      {poll.note && <p className="font-body text-body-sm text-on-surface-secondary text-pretty">{poll.note}</p>}

      <div className="flex flex-col gap-2">
        {VERDICTS.map(({ value, icon: Icon, className }) => {
          const pct = Math.round((counts[value] / total) * 100);
          const isPending = pending === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setPending(value)}
              className={`relative overflow-hidden rounded-md border px-3 py-2 text-left transition-colors duration-state-change ${
                isPending ? 'border-primary' : 'border-outline hover:border-outline-strong'
              }`}
            >
              <span className="absolute inset-y-0 left-0 bg-primary/10" style={{ width: `${pct}%` }} aria-hidden="true" />
              <span className="relative flex items-center justify-between gap-2">
                <span className={`font-body text-body-sm inline-flex items-center gap-1.5 ${isPending ? 'text-primary' : 'text-on-surface'}`}>
                  <Icon size={14} className={className} /> {BUY_VERDICT_LABEL[value]}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-muted">{counts[value]} • {pct}%</span>
              </span>
            </button>
          );
        })}
      </div>

      {myId && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input value={comment} onChange={(e) => setComment(e.target.value.slice(0, 80))} className="input flex-1 !py-1.5" placeholder="Comentário curto (opcional)" />
          <button type="button" onClick={() => void submit()} disabled={busy || !pending} className="btn-secondary !py-1.5 justify-center">
            {myVote ? 'Atualizar voto' : 'Votar'}
          </button>
        </div>
      )}

      {votes.some((v) => v.comment) && (
        <div className="flex flex-col gap-1 border-t border-outline pt-2">
          {votes.filter((v) => v.comment).slice(0, 3).map((v) => (
            <span key={v.id} className="font-body text-body-sm text-on-surface-secondary">
              <span className="font-mono text-mono-sm text-on-surface-muted">{BUY_VERDICT_LABEL[v.verdict]}:</span> {v.comment}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

function PollFormModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: { title: string; price: number | null; store: string | null; url: string | null; image_url: string | null; note: string | null }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [store, setStore] = useState('');
  const [url, setUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const urlInvalid = Boolean(url.trim()) && !sanitizeUrl(url);
  const imageInvalid = Boolean(imageUrl.trim()) && !sanitizeUrl(imageUrl);
  const canSubmit = title.trim().length > 0 && !urlInvalid && !imageInvalid;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      await onCreate({
        title: title.trim(),
        price: parsePrice(price),
        store: store.trim() || null,
        url: sanitizeUrl(url),
        image_url: sanitizeUrl(imageUrl),
        note: note.trim() || null,
      });
      setTitle('');
      setPrice('');
      setStore('');
      setUrl('');
      setImageUrl('');
      setNote('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Publicar achado">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Título *</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Ex: RX 6700 XT usada por R$ 1.200" />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Preço (R$)</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} className="input" inputMode="decimal" placeholder="1200" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Loja</span>
            <input value={store} onChange={(e) => setStore(e.target.value)} className="input" placeholder="Mercado Livre / OLX" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Link (http/https)</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} className="input" placeholder="https://..." />
          {urlInvalid && <span className="font-mono text-mono-sm text-danger">Só aceita http:// ou https://</span>}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Imagem (URL, opcional)</span>
          <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="input" placeholder="https://..." />
          {imageInvalid && <span className="font-mono text-mono-sm text-danger">Só aceita http:// ou https://</span>}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Observação / nota</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="Ex: 2 anos de uso, sem nota fiscal" />
        </label>
        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy || !canSubmit} className="btn-primary flex-1 justify-center">
            <Plus size={16} /> Publicar
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
