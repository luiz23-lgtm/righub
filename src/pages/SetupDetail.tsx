import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Cpu,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Send,
  Trash2,
  Thermometer,
  Trophy,
  Wand2,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useAuthGuard } from '../hooks/useAuthGuard';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { GameIdChips } from '../components/GameIds';
import { PatenteBadge } from '../components/Xp';
import { computeBadges } from '../utils/badges';
import { estimateGameTier, nasaVsXuxa, THERMOMETER_GAMES, vereditoSincerao } from '../utils/sincerao';
import { computePowerScore, patenteClasses } from '../utils/ranking';
import { xpForUser } from '../utils/xp';
import { ARCHETYPE_EMOJI, ARCHETYPE_LABELS } from '../data/quizQuestions';
import { formatBRL, formatDate, formatNumber, parsePrice, safeText, timeAgo } from '../utils/formatters';
import type { Setup } from '../types';

const TIER_LABELS = ['Liso 144+', '60 FPS sofrido', 'Modo Batata', 'Vai de Vasco'];

function storeLinks(name: string) {
  const q = encodeURIComponent(name.trim());
  return [
    { label: 'KaBuM!', url: `https://www.kabum.com.br/busca/${q}` },
    { label: 'Pichau', url: `https://www.pichau.com.br/search?q=${q}` },
    { label: 'Terabyte', url: `https://www.terabyteshop.com.br/busca?str=${q}` },
    { label: 'Mercado Livre', url: `https://lista.mercadolivre.com.br/${q}` },
    { label: 'AliExpress', url: `https://pt.aliexpress.com/wholesale?SearchText=${q}` },
    { label: 'Amazon', url: `https://www.amazon.com.br/s?k=${q}` },
    { label: 'Google Shopping', url: `https://www.google.com/search?tbm=shop&q=${q}` },
  ];
}

export function SetupDetail() {
  const { id = '' } = useParams();
  const {
    setupById,
    profileById,
    upgradesFor,
    wishlist,
    loading,
    setups,
    upgrades,
    games,
    priceLogs,
    posts,
    setupComments,
    createUpgrade,
    createWishlistItem,
    deleteWishlistItem,
    deleteSetup,
    updateSetup,
    createSetupComment,
    deleteSetupComment,
    createNotification,
  } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const guard = useAuthGuard();
  const cardRef = useRef<HTMLDivElement>(null);

  const setup = setupById(id);
  const owner = setup ? profileById(setup.user_id) : null;
  const isMine = Boolean(setup && profile && setup.user_id === profile.id);
  const setupUpgrades = setup ? upgradesFor(setup.id) : [];
  const myWishlist = setup ? wishlist.filter((w) => w.setup_id === setup.id) : [];

  const [nasaResult, setNasaResult] = useState<{ nasaPercent: number; xuxaCount: number } | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentUpgrade, setCommentUpgrade] = useState('');

  const score = useMemo(() => (setup ? computePowerScore(setup) : 0), [setup]);
  const ownerXp = useMemo(
    () =>
      owner
        ? xpForUser(owner.id, { setups, upgrades, games, priceLogs, posts, comments: setupComments })
        : null,
    [owner, setups, upgrades, games, priceLogs, posts, setupComments],
  );

  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!setup) {
    return (
      <PageHeader
        title="Setup não encontrado"
        subtitle="Esse PC saiu da garagem ou o link tá errado."
        actions={
          <Link to="/setups" className="btn-secondary">
            Voltar
          </Link>
        }
      />
    );
  }

  const badges = computeBadges(setup, { upgradeCount: setupUpgrades.length });
  const patente = score >= 900 ? 'NASA' : score >= 700 ? 'Platina' : score >= 500 ? 'Ouro' : score >= 300 ? 'Prata' : 'Bronze';
  const verdict = vereditoSincerao(setup);

  const handleDelete = async () => {
    try {
      await deleteSetup(setup.id);
      toast.success('Setup apagado da garagem.');
      navigate('/setups');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  const handleSetOverride = async (game: string, label: string) => {
    const next = { ...(setup.game_overrides ?? {}) };
    if (label) next[game] = label;
    else delete next[game];
    try {
      await updateSetup(setup.id, { game_overrides: next });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não deu pra ajustar.');
    }
  };

  const handleDownloadCard = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, backgroundColor: '#09090B' });
      const link = document.createElement('a');
      link.download = `righub-${owner?.nick ?? 'setup'}.png`;
      link.href = dataUrl;
      link.click();
      toast.success('Card pronto pra compartilhar!');
    } catch {
      toast.error('Não consegui gerar o card agora.');
    } finally {
      setDownloading(false);
    }
  };

  const handleComment = async () => {
    if (!guard('Entra pra comentar no setup.')) return;
    if (!profile) return;
    const content = commentText.trim();
    if (!content) return;
    try {
      await createSetupComment({
        setup_id: setup.id,
        upgrade_id: commentUpgrade || null,
        user_id: profile.id,
        content,
      });
      setCommentText('');
      setCommentUpgrade('');
      toast.success('Comentário enviado!');
      if (owner && owner.id !== profile.id) {
        try {
          await createNotification({
            recipient_id: owner.id,
            actor_id: profile.id,
            type: 'comment',
            title: `${profile.nick} comentou no teu setup`,
            link: `/setups/${setup.id}`,
          });
        } catch {
          // Notificação é bônus; se falhar, o comentário já foi salvo.
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui comentar.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteSetupComment(commentId);
      toast.success('Comentário apagado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar o comentário.');
    }
  };

  const specs: { label: string; value: string }[] = [
    { label: 'CPU', value: safeText(setup.cpu) },
    { label: 'GPU', value: setup.gpu?.trim() ? setup.gpu : 'Vídeo integrado' },
    { label: 'Placa-mãe', value: safeText(setup.motherboard) },
    { label: 'RAM', value: setup.ram_gb ? `${setup.ram_gb} GB` : safeText(setup.ram_info, 'Não informado') },
    { label: 'Armazenamento', value: safeText(setup.storage_info) },
    { label: 'Fonte', value: safeText(setup.psu) },
    { label: 'Cooler', value: safeText(setup.cooler) },
    { label: 'Gabinete', value: safeText(setup.case_name) },
    { label: 'Monitor', value: setup.monitor_hz ? `${safeText(setup.monitor_name, 'Monitor')} • ${setup.monitor_hz} Hz` : safeText(setup.monitor_name) },
    { label: 'Valor gasto', value: setup.total_cost !== null ? formatBRL(setup.total_cost) : 'Não informado' },
  ];

  const peripherals = setup.peripherals ?? {};

  return (
    <>
      <PageHeader
        title={setup.title}
        subtitle={`PC de ${owner?.nick ?? 'Membro'}`}
        actions={
          <>
            <button type="button" onClick={() => navigate('/setups')} className="btn-ghost">
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Voltar</span>
            </button>
            {isMine && (
              <>
                <Link to={`/setups/${setup.id}/edit`} className="btn-secondary">
                  <Pencil size={16} />
                  <span className="hidden sm:inline">Editar</span>
                </Link>
                <button type="button" onClick={() => setConfirmDelete(true)} className="btn-ghost !text-danger">
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
        <div ref={cardRef} className="lg:col-span-2 glass rounded-lg overflow-hidden turbo-rgb">
          <div className="relative aspect-video w-full bg-surface-elevated border-b border-outline flex items-center justify-center text-on-surface-muted">
            {setup.photo_url ? (
              <img src={setup.photo_url} alt={setup.title} className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Cpu size={30} />
                <span className="font-label text-label-sm">Sem foto ainda</span>
              </div>
            )}
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface font-mono text-mono-sm">
              RigHub • {patente} • {formatNumber(score)} pts
            </span>
          </div>

          <div className="p-5 flex flex-col gap-gutter-md">
            <div className="flex items-center gap-3">
              <Avatar nick={owner?.nick} url={owner?.avatar_url} size={40} ring />
              <div className="flex-1 min-w-0">
                <h2 className="font-title text-title-lg text-on-surface truncate">{owner?.nick ?? 'Membro'}</h2>
                {owner?.status_tag && <p className="font-body text-body-sm text-on-surface-secondary">{owner.status_tag}</p>}
              </div>
              <span className={`px-3 py-1 rounded-full font-label text-label-md ${patenteClasses(patente)}`}>{patente}</span>
              {ownerXp && <PatenteBadge result={ownerXp} />}
            </div>

            {owner?.archetype && (
              <span className="self-start px-3 py-1 rounded-full bg-secondary-container/50 text-on-secondary-container font-label text-label-md">
                {ARCHETYPE_EMOJI[owner.archetype]} {ARCHETYPE_LABELS[owner.archetype]}
              </span>
            )}

            {badges.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {badges.map((b) => (
                  <span key={b.id} className="px-2.5 py-1 rounded-full bg-surface-elevated border border-outline text-on-surface-secondary font-label text-label-sm">
                    {b.emoji} {b.label}
                  </span>
                ))}
              </div>
            )}

            {owner && <GameIdChips ids={owner.game_ids} />}
          </div>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <article className="glass rounded-lg p-5 flex flex-col gap-3 roleta-glow">
            <h3 className="section-title">Veredito Sincerão</h3>
            <p className="font-body text-body-md text-on-surface text-pretty">{verdict}</p>
            <button type="button" onClick={() => setNasaResult(nasaVsXuxa(score))} className="btn-violet w-full justify-center">
              <Wand2 size={16} />
              NASA vs. PC da Xuxa
            </button>
            {nasaResult && (
              <p className="rounded-md bg-surface-elevated border border-outline px-3.5 py-2.5 font-body text-body-sm text-on-surface-secondary">
                Teu setup equivale a <strong className="text-primary">{nasaResult.nasaPercent}%</strong> de um PC da NASA — ou cerca de{' '}
                <strong className="text-primary">{nasaResult.xuxaCount}</strong> PCs da Xuxa. 🚀
              </p>
            )}
            <button type="button" onClick={handleDownloadCard} disabled={downloading} className="btn-secondary w-full justify-center">
              {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              Gerar card pra WhatsApp
            </button>
          </article>

          <ThermalSemaphore lastCleaning={setup.last_cleaning_date} />

          {(setup.best_buy || setup.worst_buy) && (
            <article className="glass rounded-lg p-5 flex flex-col gap-3">
              {setup.best_buy && (
                <div className="flex items-start gap-2.5">
                  <Trophy size={18} className="text-success mt-0.5 shrink-0" />
                  <div>
                    <p className="label-text">Melhor Compra 🏆</p>
                    <p className="font-body text-body-md text-on-surface">{setup.best_buy}</p>
                  </div>
                </div>
              )}
              {setup.worst_buy && (
                <div className="flex items-start gap-2.5 border-t border-outline pt-3">
                  <span className="text-[18px] leading-none mt-0.5">🤡</span>
                  <div>
                    <p className="label-text">Maior Furada</p>
                    <p className="font-body text-body-md text-on-surface">{setup.worst_buy}</p>
                  </div>
                </div>
              )}
            </article>
          )}
        </div>
      </div>

      <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
        <h3 className="section-title">Peças do setup</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {specs.map((s) => (
            <div key={s.label} className="rounded-md bg-surface-elevated border border-outline px-3.5 py-2.5">
              <p className="label-text">{s.label}</p>
              <p className="font-mono text-mono-md text-on-surface break-words">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-outline grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Mouse', value: peripherals.mouse },
            { label: 'Teclado', value: peripherals.keyboard },
            { label: 'Headset', value: peripherals.headset },
            { label: 'Cadeira', value: setup.chair_preset },
          ].map((p) => (
            <div key={p.label}>
              <p className="label-text">{p.label}</p>
              <p className="font-body text-body-md text-on-surface">{safeText(p.value, 'Não informado')}</p>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-outline flex flex-wrap gap-2">
          <span className={`px-2.5 py-1 rounded-full font-label text-label-sm ${setup.has_rgb ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-elevated border border-outline text-on-surface-muted'}`}>
            {setup.has_rgb ? '🌈 RGB aceso' : 'RGB apagado'}
          </span>
          <span className={`px-2.5 py-1 rounded-full font-label text-label-sm ${setup.has_dual_boot ? 'bg-primary-container text-on-primary-container' : 'bg-surface-elevated border border-outline text-on-surface-muted'}`}>
            {setup.has_dual_boot ? '🐧 Dual boot' : 'Só Windows'}
          </span>
        </div>
      </section>

      <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
        <h3 className="section-title">Termômetro "Roda o Quê?"</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {THERMOMETER_GAMES.map((game) => {
            const override = setup.game_overrides?.[game];
            const tier = estimateGameTier(score, game);
            const label = override || tier.label;
            const cls = override
              ? 'bg-surface-elevated border border-outline-strong text-on-surface-secondary'
              : tier.className;
            return (
              <div key={game} className="rounded-md bg-surface-elevated border border-outline p-3.5 flex flex-col gap-2">
                <p className="font-body text-body-md text-on-surface">{game}</p>
                <span className={`self-start px-2.5 py-0.5 rounded-full font-label text-label-sm ${cls}`}>{label}</span>
                {isMine && (
                  <select
                    value={override ?? ''}
                    onChange={(e) => void handleSetOverride(game, e.target.value)}
                    className="mt-1 w-full rounded-sm bg-surface border border-outline text-on-surface font-label text-label-sm px-2 py-1"
                  >
                    <option value="">Estimado pelo PC</option>
                    {TIER_LABELS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
        <div className="flex items-center justify-between">
          <h3 className="section-title">Timeline de Upgrades</h3>
          {isMine && (
            <button type="button" onClick={() => setUpgradeOpen(true)} className="btn-secondary">
              <Plus size={16} />
              Commit
            </button>
          )}
        </div>
        {setupUpgrades.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-secondary">Nenhum upgrade registrado ainda. Tá tudo stock por aqui.</p>
        ) : (
          <ol className="relative pl-6 flex flex-col gap-gutter-md before:content-[''] before:absolute before:left-2 before:top-1 before:bottom-1 before:w-px before:bg-outline">
            {setupUpgrades.map((u) => (
              <li key={u.id} className="relative flex flex-col gap-1.5">
                <span className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-surface-card" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-body text-body-md text-on-surface">
                    <span className="text-on-surface-muted">{u.old_part ? `${u.old_part} → ` : ''}</span>
                    <strong className="font-semibold">{u.new_part}</strong>
                    <span className="font-mono text-mono-sm text-on-surface-muted"> • {u.part_category}</span>
                  </p>
                  <span className="font-mono text-mono-sm text-on-surface-muted">{formatDate(u.created_at)}</span>
                </div>
                {u.note && <p className="font-mono text-mono-sm text-on-surface-secondary">{u.note}</p>}
                {u.price_paid !== null && (
                  <span className="font-mono text-mono-sm text-primary">{formatBRL(u.price_paid)}</span>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
        <div className="flex items-center justify-between">
          <h3 className="section-title">Wishlist</h3>
          {isMine && (
            <button type="button" onClick={() => setWishOpen(true)} className="btn-secondary">
              <Plus size={16} />
              Peça
            </button>
          )}
        </div>
        {myWishlist.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-secondary">Sem peças desejadas ainda.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {myWishlist.map((w) => (
              <div key={w.id} className="rounded-md bg-surface-elevated border border-outline p-3.5 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-title text-title-md text-on-surface">{w.name}</p>
                  {isMine && (
                    <button type="button" onClick={() => void deleteWishlistItem(w.id)} className="btn-ghost !p-1 !text-danger" aria-label="Remover peça">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                {w.target_price !== null && <p className="font-mono text-mono-md text-primary">{formatBRL(w.target_price)}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {storeLinks(w.name).map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-label text-label-sm px-2 py-0.5 rounded-full bg-surface border border-outline text-on-surface-secondary hover:text-primary inline-flex items-center gap-1"
                    >
                      {s.label}
                      <ExternalLink size={11} />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
        <h3 className="section-title">Comentários</h3>

        {setupComments.filter((c) => c.setup_id === setup.id).length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-secondary">Ninguém comentou ainda. Manda a tua.</p>
        ) : (
          <ul className="flex flex-col gap-gutter-md">
            {setupComments
              .filter((c) => c.setup_id === setup.id)
              .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
              .map((c) => {
                const author = profileById(c.user_id);
                const upgradePart = c.upgrade_id ? upgrades.find((u) => u.id === c.upgrade_id)?.new_part : null;
                return (
                  <li key={c.id} className="flex items-start gap-3">
                    <Avatar nick={author?.nick} url={author?.avatar_url} size={32} />
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-label text-label-md text-on-surface">{author?.nick ?? 'Membro'}</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted">{timeAgo(c.created_at)}</span>
                        {c.user_id === profile?.id && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(c.id)}
                            className="ml-auto btn-ghost !p-1 !text-danger"
                            aria-label="Apagar comentário"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <p className="font-body text-body-md text-on-surface text-pretty">{c.content}</p>
                      {upgradePart && (
                        <span className="self-start px-2 py-0.5 rounded-full bg-surface-elevated border border-outline text-on-surface-muted font-label text-label-sm">
                          Em: {upgradePart}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        )}

        {profile ? (
          <div className="flex flex-col gap-2 border-t border-outline pt-4">
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="input"
              rows={2}
              placeholder="Escreve um comentário pro dono..."
            />
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <select value={commentUpgrade} onChange={(e) => setCommentUpgrade(e.target.value)} className="input w-44 sm:w-56">
                <option value="">Sem peça específica</option>
                {setupUpgrades.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.new_part}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => void handleComment()} disabled={!commentText.trim()} className="btn-primary justify-center sm:ml-auto">
                <Send size={16} />
                Comentar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-outline pt-4">
            <p className="font-body text-body-sm text-on-surface-secondary">Entra pra comentar no setup do parceiro.</p>
            <button type="button" onClick={() => navigate('/login')} className="btn-secondary justify-center">
              Entrar pra comentar
            </button>
          </div>
        )}
      </section>

      <UpgradeModal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} setup={setup} userId={profile?.id ?? ''} onSave={createUpgrade} />
      <WishModal open={wishOpen} onClose={() => setWishOpen(false)} setup={setup} userId={profile?.id ?? ''} onSave={createWishlistItem} />

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Apagar setup?">
        <p className="font-body text-body-md text-on-surface-secondary">
          Isso remove o PC, os upgrades e a wishlist dele. Não tem volta.
        </p>
        <div className="flex gap-3 pt-4">
          <button type="button" onClick={handleDelete} className="btn-primary !bg-danger !text-on-surface flex-1 justify-center">
            Apagar
          </button>
          <button type="button" onClick={() => setConfirmDelete(false)} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </Modal>
    </>
  );
}

function ThermalSemaphore({ lastCleaning }: { lastCleaning: string | null }) {
  if (!lastCleaning) return null;
  const then = new Date(lastCleaning);
  if (Number.isNaN(then.getTime())) return null;
  const months = Math.floor((Date.now() - then.getTime()) / (1000 * 60 * 60 * 24 * 30));
  const level = months <= 6 ? 'ok' : months <= 12 ? 'warn' : 'bad';
  const map = {
    ok: { color: 'text-success', border: 'border-success/40', bg: 'bg-success-container/40', text: `Limpo há ${months} mês(es). Tá frio. ❄️` },
    warn: { color: 'text-warning', border: 'border-warning/40', bg: 'bg-warning-container/40', text: `Faz ${months} meses. Já tá pedindo uma limpeza. ⚠️` },
    bad: { color: 'text-danger', border: 'border-danger/40', bg: 'bg-danger-container/40', text: `Mais de ${months} meses! Poeira nível deserto do Saara. 🌵` },
  } as const;
  const s = map[level];
  return (
    <article className={`rounded-lg border ${s.border} ${s.bg} backdrop-blur-xl p-5 flex items-start gap-3 ${level === 'bad' ? 'animate-pulse' : ''}`}>
      <Thermometer size={20} className={`${s.color} mt-0.5 shrink-0`} />
      <div>
        <p className="label-text">Semáforo da Pasta Térmica</p>
        <p className="font-body text-body-md text-on-surface">{s.text}</p>
        <p className="font-mono text-mono-sm text-on-surface-muted">Última limpeza: {formatDate(lastCleaning)}</p>
      </div>
    </article>
  );
}

function UpgradeModal({
  open,
  onClose,
  setup,
  userId,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  setup: Setup;
  userId: string;
  onSave: (input: {
    setup_id: string;
    user_id: string;
    part_category: string;
    old_part: string | null;
    new_part: string;
    price_paid: number | null;
    photo_before_url: string | null;
    photo_after_url: string | null;
    note: string | null;
  }) => Promise<void>;
}) {
  const toast = useToast();
  const [category, setCategory] = useState('GPU');
  const [oldPart, setOldPart] = useState('');
  const [newPart, setNewPart] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');

  const submit = async () => {
    if (!newPart.trim()) {
      toast.error('Diz qual peça nova entrou.');
      return;
    }
    try {
      await onSave({
        setup_id: setup.id,
        user_id: userId,
        part_category: category,
        old_part: oldPart.trim() || null,
        new_part: newPart.trim(),
        price_paid: parsePrice(price),
        photo_before_url: null,
        photo_after_url: null,
        note: note.trim() || null,
      });
      toast.success('Upgrade registrado!');
      setOldPart('');
      setNewPart('');
      setPrice('');
      setNote('');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui registrar.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Registrar upgrade">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Peça</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
            {['GPU', 'CPU', 'RAM', 'Armazenamento', 'Fonte', 'Cooler', 'Monitor', 'Periférico', 'Build'].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Peça antiga (opcional)</span>
          <input value={oldPart} onChange={(e) => setOldPart(e.target.value)} className="input" placeholder="Ex: GT 1030" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Peça nova *</span>
          <input value={newPart} onChange={(e) => setNewPart(e.target.value)} className="input" placeholder="Ex: RTX 4060" />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Valor pago (R$)</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} className="input" inputMode="decimal" placeholder="Opcional" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Nota do commit</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="feat: subindo o FPS" />
        </label>
        <div className="flex gap-3">
          <button type="button" onClick={submit} className="btn-primary flex-1 justify-center">
            <Check size={16} />
            Registrar
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}

function WishModal({
  open,
  onClose,
  setup,
  userId,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  setup: Setup;
  userId: string;
  onSave: (input: {
    setup_id: string;
    user_id: string;
    name: string;
    target_price: number | null;
    category: string | null;
    store_url: string | null;
    purchased: boolean;
  }) => Promise<void>;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('GPU');

  const submit = async () => {
    if (!name.trim()) {
      toast.error('Diz qual peça tu quer.');
      return;
    }
    try {
      await onSave({
        setup_id: setup.id,
        user_id: userId,
        name: name.trim(),
        target_price: parsePrice(price),
        category,
        store_url: null,
        purchased: false,
      });
      toast.success('Peça adicionada na wishlist!');
      setName('');
      setPrice('');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui adicionar.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Quero essa peça">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Peça *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Ex: RX 7600 8GB" />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Preço-alvo (R$)</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} className="input" inputMode="decimal" placeholder="Opcional" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Categoria</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
              {['GPU', 'CPU', 'RAM', 'Armazenamento', 'Fonte', 'Cooler', 'Monitor', 'Periférico'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={submit} className="btn-primary flex-1 justify-center">
            <Plus size={16} />
            Adicionar
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
