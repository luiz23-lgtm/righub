import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cpu, Dices, Download, Gamepad2, MemoryStick, MessageCircle, Shield, Shuffle, Sparkles, Tag, Trophy, Users } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { Avatar } from '../components/ui/Avatar';
import { CardSkeletonGrid, Skeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { NewsImage } from '../components/ui/NewsImage';
import { Reactions } from '../components/Reactions';
import { CallCard } from '../components/CallCard';
import { AvisosBanner } from '../components/AvisosBanner';
import { buildRankedSetups, patenteClasses } from '../utils/ranking';
import { timeAgo } from '../utils/formatters';
import { sortearPergunta } from '../data/roletaQuestions';
import { statusMeta } from '../utils/games';
import { parseCommandContent } from '../utils/chatCommands';
import type { ChatMessage, Upgrade } from '../types';

const ACTIVITY_DOT: Record<string, string> = {
  status: 'bg-primary',
  promo: 'bg-success',
  post: 'bg-secondary',
  upgrade: 'bg-danger',
  ranking: 'bg-warning',
  game: 'bg-primary',
};

export function Home() {
  const { activities, setups, profiles, upgrades, priceLogs, news, games, gameInterests, chatMessages, profileById, loading } = useData();
  const toast = useToast();
  const navigate = useNavigate();
  const [question, setQuestion] = useState(sortearPergunta());

  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <Skeleton className="h-24 w-full" />
        <CardSkeletonGrid count={3} />
      </div>
    );
  }

  const ranked = buildRankedSetups(setups, profiles, groupUpgrades(upgrades));
  const featured = [...ranked].sort((a, b) => b.powerScore - a.powerScore)[0] ?? null;
  const hotNews = news[0] ?? null;
  const recentActivities = [...activities]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 20);

  const jogandoAgora = games
    .map((g) => ({ game: g, interested: gameInterests.filter((i) => i.game_id === g.id).length }))
    .filter(({ game }) => game.status === 'playing' || game.status === 'want')
    .sort((a, b) => b.interested - a.interested)
    .slice(0, 3);

  const roletar = () => {
    const next = sortearPergunta(question);
    setQuestion(next);
    toast.info('Nova pergunta sorteada!');
  };

  const lastMessages = [...chatMessages].slice(-3).reverse();

  return (
    <>
      <AvisosBanner />

      <section aria-label="Resumo do clube" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <MetricCard value={setups.length} label="PCs cadastrados" icon={<Cpu size={20} />} accent="text-primary" />
        <MetricCard value={upgrades.length} label="Upgrades registrados" icon={<MemoryStick size={20} />} accent="text-secondary" />
        <MetricCard value={priceLogs.length} label="Achados de promo" icon={<Tag size={20} />} accent="text-success" />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-8 glass rounded-lg p-gutter-lg flex flex-col gap-gutter-lg turbo-rgb">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <h2 className="font-headline text-headline-md text-on-surface">Pulso da Tropa</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                Ao vivo
              </span>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-muted">Últimos eventos</span>
          </header>

          {recentActivities.length === 0 ? (
            <EmptyState
              icon={<Shield size={24} />}
              title="Sem eventos por enquanto"
              description="Assim que a galera lançar um PC, registrar upgrade ou postar no Mural, o pulso aparece aqui."
              action={
                <Link to="/setups/new" className="btn-primary">
                  Lançar meu PC
                </Link>
              }
            />
          ) : (
            <div className="relative pl-6 flex flex-col gap-gutter-lg before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-outline">
              {recentActivities.map((a) => {
                const p = profileById(a.user_id);
                return (
                  <article key={a.id} className="relative flex items-start gap-3.5">
                    <span
                      className={`absolute -left-6 top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-surface-card ${
                        ACTIVITY_DOT[a.action_type] ?? 'bg-outline-strong'
                      }`}
                    />
                    <Avatar nick={p?.nick} url={p?.avatar_url} size={36} />
                    <div className="flex-1 flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-body text-body-md text-on-surface">
                          <strong className="font-semibold">{p?.nick ?? 'Alguém'}</strong> {a.summary}
                        </p>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {timeAgo(a.created_at)}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 flex flex-col gap-gutter-md">
          <CallCard />

          {featured ? (
            <article className="glass rounded-lg overflow-hidden flex flex-col turbo-rgb">
              <div className="relative aspect-video w-full bg-surface-elevated border-b border-outline flex items-center justify-center text-on-surface-muted">
                {featured.setup.photo_url ? (
                  <img src={featured.setup.photo_url} alt={featured.setup.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Cpu size={24} />
                    <span className="font-label text-label-sm">Sem foto ainda</span>
                  </div>
                )}
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface font-label text-label-sm">
                  Setup em Destaque
                </span>
              </div>
              <div className="p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar nick={featured.profile?.nick} url={featured.profile?.avatar_url} size={32} />
                    <div>
                      <h3 className="font-title text-title-md text-on-surface">{featured.profile?.nick ?? 'Membro'}</h3>
                      <p className="font-mono text-mono-sm text-on-surface-muted">
                        {featured.setup.cpu} {featured.setup.monitor_hz ? `• ${featured.setup.monitor_hz} Hz` : ''}
                      </p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full font-label text-label-sm ${patenteClasses(featured.patente)}`}>
                    {featured.patente}
                  </span>
                </div>
                <div className="pt-3 border-t border-outline flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface-secondary">Power Score</span>
                  <span className="font-mono text-mono-lg text-primary tabular-nums">{featured.powerScore} pts</span>
                </div>
                <Link to={`/setups/${featured.setup.id}`} className="btn-secondary w-full justify-center">
                  Ver setup completo
                </Link>
              </div>
            </article>
          ) : (
            <EmptyState
              icon={<Cpu size={24} />}
              title="Nenhum PC na garagem"
              description="A garagem tá vazia. Lança teu PC pra entrar no ranking e aparecer aqui."
              action={
                <Link to="/setups/new" className="btn-primary">
                  Lançar meu PC
                </Link>
              }
            />
          )}

          {hotNews && (
            <article className="glass rounded-lg overflow-hidden flex flex-col turbo-rgb">
              <NewsImage src={hotNews.imageUrl} className="w-full aspect-video object-cover border-b border-outline" />
              <div className="p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-danger-container text-on-danger-container font-label text-label-sm">
                    {hotNews.tag}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-muted">
                    {hotNews.source} • {timeAgo(hotNews.publishedAt)}
                  </span>
                </div>
                <h3 className="font-title text-title-md text-on-surface text-balance">{hotNews.title}</h3>
                {hotNews.summary && (
                  <p className="font-body text-body-sm text-on-surface-secondary text-pretty line-clamp-2">{hotNews.summary}</p>
                )}
                <Reactions targetType="news" targetId={hotNews.id} />
                <Link to="/radar" className="font-label text-label-md text-primary hover:underline">
                  Ver no Radar →
                </Link>
              </div>
            </article>
          )}

          <article className="glass rounded-lg p-5 flex flex-col gap-3 turbo-rgb">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-surface flex items-center gap-1.5">
                <MessageCircle size={16} className="text-primary" />
                Últimas mensagens do grupo
              </span>
              <Link to="/chat" className="font-mono text-mono-sm text-primary hover:underline">
                abrir chat
              </Link>
            </div>
            {lastMessages.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-secondary">
                Ninguém falou nada ainda. Manda o primeiro “oi” no Chat da Tropa.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {lastMessages.map((m) => {
                  const p = profileById(m.user_id);
                  return (
                    <li key={m.id} className="flex items-start gap-2.5">
                      <Avatar nick={p?.nick} url={p?.avatar_url} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-md text-on-surface truncate">{p?.nick ?? 'Alguém'}</span>
                          <span className="font-mono text-mono-sm text-on-surface-muted shrink-0">{timeAgo(m.created_at)}</span>
                        </div>
                        <p className="font-body text-body-sm text-on-surface-secondary truncate">{chatPreview(m)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <Link to="/chat" className="btn-secondary w-full justify-center">
              <MessageCircle size={16} />
              Abrir Chat da Tropa
            </Link>
          </article>

          <article className="rounded-lg bg-secondary-container/40 backdrop-blur-xl border border-secondary/40 p-5 flex flex-col gap-3 roleta-glow">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-secondary-container flex items-center gap-1.5">
                <Dices size={16} className="text-secondary" />
                Roleta da Resenha
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface text-pretty">"{question}"</p>
            <button type="button" onClick={roletar} className="btn-violet w-full justify-center">
              <Shuffle size={16} />
              Sortear pergunta
            </button>
          </article>

          <article className="glass rounded-lg p-5 flex flex-col gap-3 turbo-rgb">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-surface flex items-center gap-1.5">
                <Gamepad2 size={16} className="text-primary" />
                Jogando agora na tropa
              </span>
              <Link to="/jogos" className="font-mono text-mono-sm text-primary hover:underline">
                ver tudo
              </Link>
            </div>
            {jogandoAgora.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-secondary">
                Ninguém marcou jogo ainda. Bora inaugurar a fila!
              </p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {jogandoAgora.map(({ game, interested }) => {
                  const meta = statusMeta(game.status);
                  return (
                    <li key={game.id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[15px]">{meta.emoji}</span>
                        <span className="font-body text-body-md text-on-surface truncate">{game.title}</span>
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface-secondary flex items-center gap-1 shrink-0">
                        <Users size={13} /> {interested}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <button type="button" onClick={() => navigate('/jogos')} className="btn-secondary w-full justify-center">
              <Gamepad2 size={16} />
              Abrir Jogos
            </button>
          </article>

          <Link
            to="/extras"
            className="glass card-hover rounded-lg p-4 flex items-center gap-3 turbo-rgb"
          >
            <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-secondary">
              <Sparkles size={20} />
            </span>
            <div className="flex-1">
              <p className="font-title text-title-md text-on-surface">Extras & Wrapped</p>
              <p className="font-body text-body-sm text-on-surface-secondary">Soundboard, campeonatos, bolão e retrospectiva</p>
            </div>
          </Link>

          <Link
            to="/ranking"
            className="glass card-hover rounded-lg p-4 flex items-center gap-3 turbo-rgb"
          >
            <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-warning">
              <Trophy size={20} />
            </span>
            <div className="flex-1">
              <p className="font-title text-title-md text-on-surface">Ranking da Panela</p>
              <p className="font-body text-body-sm text-on-surface-secondary">Quem tá dominando as 4 ligas</p>
            </div>
          </Link>

          <Link
            to="/baixar"
            className="glass card-hover rounded-lg p-4 flex items-center gap-3 turbo-rgb"
          >
            <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-primary">
              <Download size={20} />
            </span>
            <div className="flex-1">
              <p className="font-title text-title-md text-on-surface">Baixar App</p>
              <p className="font-body text-body-sm text-on-surface-secondary">Instala no celular e no PC</p>
            </div>
          </Link>
        </aside>
      </div>
    </>
  );
}

function MetricCard({
  value,
  label,
  icon,
  accent,
}: {
  value: number;
  label: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="glass rounded-lg p-5 flex items-center justify-between turbo-rgb">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-mono-lg text-on-surface tabular-nums">{value}</span>
        <span className="font-body text-body-md text-on-surface-secondary">{label}</span>
      </div>
      <span className={`w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center ${accent}`}>
        {icon}
      </span>
    </div>
  );
}

function groupUpgrades(upgrades: Upgrade[]): Record<string, Upgrade[]> {
  const map: Record<string, Upgrade[]> = {};
  for (const u of upgrades) {
    if (!map[u.setup_id]) map[u.setup_id] = [];
    map[u.setup_id].push(u);
  }
  return map;
}

/** Prévia curta de uma mensagem do chat para o card da Home. */
function chatPreview(m: ChatMessage): string {
  const cmd = parseCommandContent(m.content);
  if (cmd) {
    const labels: Record<string, string> = {
      dado: '🎲 Rolou um dado',
      moeda: '🪙 Cara ou coroa',
      sortear: '🎯 Sorteio',
      spoiler: '🙈 Spoiler',
      enquete: '🗳️ Enquete',
      vs: '⚔️ Duelo 1v1',
    };
    return labels[cmd.kind] ?? 'Comando';
  }
  switch (m.type) {
    case 'image':
      return m.content === '[sticker]' ? '🖼️ Figurinha' : m.content ? `📷 ${m.content}` : '📷 Foto';
    case 'audio':
      return '🎤 Mensagem de voz';
    case 'file':
      return `📎 ${m.file_name ?? 'Arquivo'}`;
    default:
      return m.content ?? '—';
  }
}
