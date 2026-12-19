import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Dices, Gamepad2, Pencil, Plus, Star, Trash2, Users } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useAuthGuard } from '../hooks/useAuthGuard';
import { PageHeader } from '../components/ui/PageHeader';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Avatar } from '../components/ui/Avatar';
import { Stars } from '../components/ui/Stars';
import { CardSkeletonGrid } from '../components/ui/Skeleton';
import { CallCard } from '../components/CallCard';
import {
  GAME_FILTERS,
  GAME_GENRES,
  GAME_PLATFORMS,
  GAME_STATUSES,
  isDraftable,
  statusMeta,
  type GameFilter,
} from '../utils/games';
import { formatBRL, formatDate, parsePrice, toPizzas } from '../utils/formatters';
import type { Game, GameGenre, GameInput, GamePlatform, GameStatus, GameWithInterests, NickLite } from '../types';

export function Jogos() {
  const { games, gameInterests, profiles, loading, createGame, updateGame, deleteGame, toggleGameInterest, addActivity } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const guard = useAuthGuard();
  const [params, setParams] = useSearchParams();

  const [filter, setFilter] = useState<GameFilter>('all');
  const [pizzas, setPizzas] = useState(false);
  const [formOpen, setFormOpen] = useState(params.get('new') === '1');
  const [editing, setEditing] = useState<Game | null>(null);
  const [drawn, setDrawn] = useState<GameWithInterests | null>(null);
  const [confirm, setConfirm] = useState<Game | null>(null);

  const nickById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const enriched = useMemo<GameWithInterests[]>(() => {
    const toNick = (id: string): NickLite | null => {
      const p = nickById.get(id);
      return p ? { id: p.id, nick: p.nick, avatar_url: p.avatar_url } : null;
    };
    return games.map((g) => {
      const interestRows = gameInterests.filter((i) => i.game_id === g.id);
      return {
        ...g,
        owner: toNick(g.user_id),
        interested: interestRows.map((i) => toNick(i.user_id)).filter((n): n is NickLite => n !== null),
        iAmInterested: Boolean(profile && interestRows.some((i) => i.user_id === profile.id)),
      };
    });
  }, [games, gameInterests, nickById, profile]);

  const matchesFilter = (g: Game, f: GameFilter): boolean => {
    if (f === 'all') return true;
    if (f === 'coop') return g.is_coop;
    return g.status === f;
  };

  const isFila = (g: Game) => g.status === 'want' || (g.is_coop && g.status === 'playing');
  const isHistorico = (g: Game) => !isFila(g);

  const filtered = enriched.filter((g) => matchesFilter(g, filter));
  const filaGames = filtered.filter(isFila).sort((a, b) => b.interested.length - a.interested.length);
  const historicoGames = filtered
    .filter(isHistorico)
    .sort((a, b) => new Date(b.played_at).getTime() - new Date(a.played_at).getTime());

  const drawable = enriched.filter((g) => isDraftable(g));

  const handleInterest = async (game: GameWithInterests) => {
    if (!guard('Entra pra marcar que tu topa jogar.')) return;
    if (!profile) return;
    try {
      await toggleGameInterest(game.id, profile.id);
      toast.success(game.iAmInterested ? 'Tirado da lista.' : 'Tamo junto! 🔥');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não deu pra marcar.');
    }
  };

  const handleStatus = async (game: GameWithInterests, status: GameStatus) => {
    if (!guard()) return;
    try {
      await updateGame(game.id, { status });
      if (status === 'finished') {
        await addActivity(game.user_id, 'game', `zerou "${game.title}" 🏆`, game.id);
      }
      toast.success(`Status: ${statusMeta(status).label}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não deu pra mudar o status.');
    }
  };

  const handleDelete = async () => {
    if (!confirm) return;
    try {
      await deleteGame(confirm.id);
      toast.success('Jogo removido.');
      setConfirm(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui remover.');
    }
  };

  const sortear = () => {
    if (drawable.length === 0) {
      toast.info('Não tem nada na fila ainda. Adiciona uns jogos aí!');
      return;
    }
    const pick = drawable[Math.floor(Math.random() * drawable.length)];
    setDrawn(pick);
  };

  const handleSubmit = async (input: GameInput, existing: Game | null) => {
    if (!profile) return;
    try {
      if (existing) {
        await updateGame(existing.id, input);
        toast.success('Jogo atualizado!');
      } else {
        const created = await createGame(profile.id, input);
        await addActivity(profile.id, 'game', `adicionou "${input.title}" (${statusMeta(input.status).label})`, created.id);
        toast.success('Jogo adicionado!');
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui salvar.');
    }
  };

  return (
    <>
      <PageHeader
        title="Jogos da Tropa"
        subtitle="O que queremos jogar, o que tá rolando e o que já zerou."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            {GAME_FILTERS.map((f) => (
              <button key={f.value} type="button" onClick={() => setFilter(f.value)} className={`pill ${filter === f.value ? 'pill-active' : 'pill-idle'}`}>
                {f.label}
              </button>
            ))}
          </div>
        }
        actions={
          <>
            <button type="button" onClick={() => setPizzas((v) => !v)} className={`pill ${pizzas ? 'pill-active' : 'pill-idle'}`} title="Converter preços em pizzas">
              🍕
            </button>
            <button type="button" onClick={sortear} className="btn-secondary">
              <Dices size={16} />
              <span className="hidden sm:inline">Sortear o que jogar</span>
              <span className="sm:hidden">Sortear</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!guard()) return;
                setEditing(null);
                setFormOpen(true);
              }}
              className="btn-primary"
            >
              <Plus size={16} />
              Adicionar jogo
            </button>
          </>
        }
      />

      <CallCard />

      {loading ? (
        <CardSkeletonGrid count={4} />
      ) : games.length === 0 ? (
        <EmptyState
          icon={<Gamepad2 size={26} />}
          title="Ninguém marcou jogo ainda"
          description="Bora inaugurar a fila: adiciona o que tu quer jogar, o que tá jogando ou o que já zerou."
          action={
            <button
              type="button"
              onClick={() => {
                if (!guard()) return;
                setFormOpen(true);
              }}
              className="btn-primary !py-2.5 !text-label-lg"
            >
              + Adicionar primeiro jogo
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Gamepad2 size={24} />} title="Nada com esse filtro" description="Troca o filtro aí que o jogo aparece." />
      ) : (
        <>
          {filaGames.length > 0 && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex items-center gap-2.5">
                <h2 className="section-title">Fila "Queremos Jogar"</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                  Wishlist & Co-op
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-lg">
                {filaGames.map((g) => (
                  <WishCard
                    key={g.id}
                    game={g}
                    isMine={Boolean(profile && g.user_id === profile.id)}
                    pizzas={pizzas}
                    onInterest={() => void handleInterest(g)}
                    onEdit={() => {
                      setEditing(g);
                      setFormOpen(true);
                    }}
                    onDelete={() => setConfirm(g)}
                    onStatus={(s) => void handleStatus(g, s)}
                  />
                ))}
              </div>
            </section>
          )}

          {historicoGames.length > 0 && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="section-title">Últimos Jogados & Zerados</h2>
              <div className="glass rounded-lg divide-y divide-outline overflow-hidden turbo-rgb">
                {historicoGames.map((g) => (
                  <HistoricoRow
                    key={g.id}
                    game={g}
                    isMine={Boolean(profile && g.user_id === profile.id)}
                    pizzas={pizzas}
                    onEdit={() => {
                      setEditing(g);
                      setFormOpen(true);
                    }}
                    onDelete={() => setConfirm(g)}
                    onStatus={(s) => void handleStatus(g, s)}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <GameFormModal
        key={editing?.id ?? 'new'}
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditing(null); setParams({}); }}
        game={editing}
        onSubmit={handleSubmit}
      />

      <Modal open={Boolean(drawn)} onClose={() => setDrawn(null)} title="🎲 Bora jogar isso hoje!">
        {drawn && (
          <div className="flex flex-col items-center gap-4 text-center">
            <Cover game={drawn} className="w-full max-w-xs aspect-video rounded-md" />
            <div>
              <h3 className="font-headline text-headline-md text-on-surface">{drawn.title}</h3>
              <p className="font-body text-body-md text-on-surface-secondary">
                {drawn.platform ? `${drawn.platform} • ` : ''}
                {drawn.genre ?? statusMeta(drawn.status).label}
              </p>
            </div>
            <p className="font-mono text-mono-sm text-on-surface-muted">Sugerido por {drawn.owner?.nick ?? 'alguém'} da tropa</p>
            <div className="flex gap-3 w-full">
              <button type="button" onClick={() => { void handleInterest(drawn); setDrawn(null); }} className="btn-primary flex-1 justify-center">
                <Users size={16} /> Eu topo
              </button>
              <button type="button" onClick={sortear} className="btn-secondary justify-center">
                <Dices size={16} /> De novo
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title="Remover jogo?">
        <p className="font-body text-body-md text-on-surface-secondary">"{confirm?.title}" vai sair da lista. Tem certeza?</p>
        <div className="flex gap-3 pt-4">
          <button type="button" onClick={handleDelete} className="btn-primary !bg-danger !text-on-surface flex-1 justify-center">
            Remover
          </button>
          <button type="button" onClick={() => setConfirm(null)} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </Modal>
    </>
  );
}

function Cover({ game, className = '' }: { game: Game; className?: string }) {
  return (
    <div className={`relative bg-surface-elevated border border-outline flex items-center justify-center overflow-hidden ${className}`}>
      {game.cover_url ? (
        <img src={game.cover_url} alt={game.title} className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <div className="flex flex-col items-center gap-1.5 text-on-surface-muted">
          <Gamepad2 size={26} />
          <span className="font-label text-label-sm px-3 text-center line-clamp-2">{game.title}</span>
        </div>
      )}
      <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-full font-label text-label-sm ${statusMeta(game.status).chipClass}`}>
        {statusMeta(game.status).emoji} {statusMeta(game.status).label}
      </span>
    </div>
  );
}

function Tags({ game }: { game: Game }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {game.platform && (
        <span className="px-2 py-0.5 rounded-full bg-surface-elevated border border-outline text-on-surface-secondary font-label text-label-sm">{game.platform}</span>
      )}
      {game.genre && (
        <span className="px-2 py-0.5 rounded-full bg-secondary-container/50 text-on-secondary-container font-label text-label-sm">{game.genre}</span>
      )}
      {game.is_coop && (
        <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">Co-op</span>
      )}
      {game.price !== null && (
        <span className="px-2 py-0.5 rounded-full bg-surface-elevated border border-outline text-primary font-mono text-mono-sm">
          {game.price === 0 ? 'Grátis' : formatBRL(game.price)}
        </span>
      )}
    </div>
  );
}

function WishCard({
  game,
  isMine,
  pizzas,
  onInterest,
  onEdit,
  onDelete,
  onStatus,
}: {
  game: GameWithInterests;
  isMine: boolean;
  pizzas: boolean;
  onInterest: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatus: (s: GameStatus) => void;
}) {
  const matchTropa = game.interested.length > 1;
  return (
    <article className={`glass rounded-lg overflow-hidden flex flex-col turbo-rgb ${matchTropa ? 'ring-1 ring-primary/40' : ''}`}>
      <Cover game={game} className="aspect-video w-full border-b border-outline rounded-none" />
      <div className="p-5 flex flex-col gap-3 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-title text-title-lg text-on-surface">{game.title}</h3>
          {matchTropa && (
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
              Match da Tropa 🔥
            </span>
          )}
        </div>

        <Tags game={game} />
        {game.price !== null && game.price > 0 && pizzas && (
          <span className="font-mono text-mono-sm text-on-surface-muted">≈ {toPizzas(game.price)}</span>
        )}

        <div className="flex items-center gap-2">
          <Avatar nick={game.owner?.nick} url={game.owner?.avatar_url} size={24} />
          <span className="font-body text-body-sm text-on-surface-secondary">Sugerido por {game.owner?.nick ?? 'alguém'}</span>
        </div>

        {game.interested.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {game.interested.slice(0, 4).map((n) => (
                <Avatar key={n.id} nick={n.nick} url={n.avatar_url} size={22} className="ring-2 ring-surface-card" />
              ))}
            </div>
            <span className="font-mono text-mono-sm text-on-surface-secondary">
              {game.interested.length} topou • {game.interested.slice(0, 3).map((n) => n.nick).join(', ')}
            </span>
          </div>
        )}

        <div className="mt-auto pt-3 flex flex-col gap-2">
          <button type="button" onClick={onInterest} className={game.iAmInterested ? 'btn-primary w-full justify-center' : 'btn-secondary w-full justify-center'}>
            <Users size={16} />
            {game.iAmInterested ? `Eu topo ✓ (${game.interested.length})` : `Eu topo + (${game.interested.length})`}
          </button>

          {isMine && (
            <div className="flex items-center gap-2">
              <select value={game.status} onChange={(e) => onStatus(e.target.value as GameStatus)} className="input !py-1.5 !text-body-sm flex-1">
                {GAME_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.emoji} {s.label}
                  </option>
                ))}
              </select>
              <button type="button" onClick={onEdit} className="btn-ghost !p-2 !border !border-outline" aria-label="Editar">
                <Pencil size={15} />
              </button>
              <button type="button" onClick={onDelete} className="btn-ghost !p-2 !text-danger" aria-label="Remover">
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function HistoricoRow({
  game,
  isMine,
  pizzas,
  onEdit,
  onDelete,
  onStatus,
}: {
  game: GameWithInterests;
  isMine: boolean;
  pizzas: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onStatus: (s: GameStatus) => void;
}) {
  const meta = statusMeta(game.status);
  return (
    <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
      <Cover game={game} className="w-full sm:w-32 aspect-video sm:aspect-video rounded-md shrink-0 sm:[&>span:first-child]:hidden" />

      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-title text-title-md text-on-surface">{game.title}</h3>
          <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${meta.chipClass}`}>
            {meta.emoji} {meta.label}
          </span>
        </div>
        <Tags game={game} />
        {game.rating !== null && <Stars value={game.rating} />}
        {game.comment && <p className="font-body text-body-sm text-on-surface-secondary text-pretty">"{game.comment}"</p>}
        <div className="flex flex-wrap items-center gap-3 font-mono text-mono-sm text-on-surface-muted">
          <span className="inline-flex items-center gap-1.5">
            <Avatar nick={game.owner?.nick} url={game.owner?.avatar_url} size={18} /> {game.owner?.nick ?? 'alguém'}
          </span>
          <span>{formatDate(game.played_at)}</span>
          {game.price !== null && game.price > 0 && <span>{pizzas ? toPizzas(game.price) : formatBRL(game.price)}</span>}
        </div>
      </div>

      {isMine && (
        <div className="flex items-center gap-2 shrink-0">
          <select value={game.status} onChange={(e) => onStatus(e.target.value as GameStatus)} className="input !py-1.5 !text-body-sm">
            {GAME_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.emoji} {s.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={onEdit} className="btn-ghost !p-2 !border !border-outline" aria-label="Editar">
            <Pencil size={15} />
          </button>
          <button type="button" onClick={onDelete} className="btn-ghost !p-2 !text-danger" aria-label="Remover">
            <Trash2 size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function GameFormModal({
  open,
  onClose,
  game,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  game: Game | null;
  onSubmit: (input: GameInput, existing: Game | null) => Promise<void>;
}) {
  const [title, setTitle] = useState(game?.title ?? '');
  const [status, setStatus] = useState<GameStatus>(game?.status ?? 'want');
  const [platform, setPlatform] = useState<GamePlatform | ''>(game?.platform ?? '');
  const [genre, setGenre] = useState<GameGenre | ''>(game?.genre ?? '');
  const [coverUrl, setCoverUrl] = useState(game?.cover_url ?? '');
  const [price, setPrice] = useState(game?.price !== null && game?.price !== undefined ? String(game.price) : '');
  const [isCoop, setIsCoop] = useState(game?.is_coop ?? false);
  const [rating, setRating] = useState<number | null>(game?.rating ?? null);
  const [comment, setComment] = useState(game?.comment ?? '');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await onSubmit(
        {
          title: title.trim(),
          status,
          platform: platform || null,
          genre: genre || null,
          cover_url: coverUrl.trim() || null,
          price: parsePrice(price),
          is_coop: isCoop,
          rating,
          comment: comment.trim() || null,
        },
        game,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={game ? 'Editar jogo' : 'Adicionar jogo'}>
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Título do jogo *</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Ex: Fortnite" />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="label-text">Status *</span>
          <div className="flex flex-wrap gap-2">
            {GAME_STATUSES.map((s) => (
              <button key={s.value} type="button" onClick={() => setStatus(s.value)} className={`pill ${status === s.value ? 'pill-active' : 'pill-idle'}`}>
                {s.emoji} {s.label}
              </button>
            ))}
          </div>
        </label>

        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Plataforma</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value as GamePlatform | '')} className="input">
              <option value="">Opcional</option>
              {GAME_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Gênero / Tag</span>
            <select value={genre} onChange={(e) => setGenre(e.target.value as GameGenre | '')} className="input">
              <option value="">Opcional</option>
              {GAME_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="label-text">Capa (URL, opcional)</span>
          <input value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} className="input" placeholder="https://..." />
        </label>

        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Preço (R$)</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} className="input" inputMode="decimal" placeholder="Opcional / 0 = grátis" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Nota</span>
            <Stars value={rating} size={22} onChange={setRating} className="pt-2" />
          </label>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer">
          <input type="checkbox" checked={isCoop} onChange={(e) => setIsCoop(e.target.checked)} className="rounded-sm bg-surface-elevated border-outline-strong text-primary" />
          <span className="font-body text-body-md text-on-surface">É Co-op (dá pra jogar junto)?</span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="label-text">Comentário curto</span>
          <input value={comment} onChange={(e) => setComment(e.target.value)} className="input" placeholder="Ex: Zerei ontem, absurdo" />
        </label>

        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy || !title.trim()} className="btn-primary flex-1 justify-center">
            <Star size={16} />
            {game ? 'Salvar' : 'Adicionar'}
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
