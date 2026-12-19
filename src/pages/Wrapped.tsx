import { useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, PartyPopper, TrendingUp, Gamepad2, Clock, Smile, Phone, LayoutGrid, Crown } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Avatar } from '../components/ui/Avatar';

type Period = 'month' | 'year';

interface Stat {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  hint?: string;
}

const EMOJI_RE = /(\p{Extended_Pictographic})/gu;

function topEntry(map: Map<string, number>): { key: string; count: number } | null {
  let best: { key: string; count: number } | null = null;
  for (const [key, count] of map) {
    if (!best || count > best.count) best = { key, count };
  }
  return best;
}

/** Página /wrapped — retrospectiva do mês/ano, 100% calculada no front. */
export function Wrapped() {
  const { upgrades, games, chatMessages, chatReactions, notices, posts, callSessions, profileById } = useData();
  const [params, setParams] = useSearchParams();
  const period: Period = params.get('period') === 'year' ? 'year' : 'month';
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const now = useMemo(() => new Date(), []);
  const inPeriod = useMemo(() => {
    return (iso: string | null | undefined): boolean => {
      if (!iso) return false;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return false;
      return period === 'month'
        ? d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
        : d.getFullYear() === now.getFullYear();
    };
  }, [period, now]);

  const nickOf = (id: string | null | undefined) => profileById(id ?? '')?.nick ?? 'Alguém';

  const stats = useMemo(() => {
    // Quem mais deu upgrade
    const upgByUser = new Map<string, number>();
    for (const u of upgrades) if (inPeriod(u.created_at)) upgByUser.set(u.user_id, (upgByUser.get(u.user_id) ?? 0) + 1);
    const topUpgrader = topEntry(upgByUser);

    // Jogo mais jogado (mais adicionado na lista)
    const gameByTitle = new Map<string, number>();
    for (const g of games) if (inPeriod(g.played_at || g.created_at)) gameByTitle.set(g.title, (gameByTitle.get(g.title) ?? 0) + 1);
    const topGame = topEntry(gameByTitle);

    // Quem mais mandou aviso de ausência
    const absenceByUser = new Map<string, number>();
    for (const n of notices) if (n.category === 'ausencia' && inPeriod(n.created_at)) absenceByUser.set(n.user_id, (absenceByUser.get(n.user_id) ?? 0) + 1);
    const topAbsence = topEntry(absenceByUser);

    // Top emojis do chat
    const emojiCount = new Map<string, number>();
    const bump = (e: string) => emojiCount.set(e, (emojiCount.get(e) ?? 0) + 1);
    for (const m of chatMessages) if (inPeriod(m.created_at) && m.content) for (const e of m.content.match(EMOJI_RE) ?? []) bump(e);
    for (const r of chatReactions) if (inPeriod(r.created_at)) bump(r.emoji);
    const topEmojis = [...emojiCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

    // Total de calls e posts no mural
    const calls = callSessions.filter((c) => inPeriod(c.created_at)).length;
    const postsCount = posts.filter((p) => inPeriod(p.created_at)).length;

    // Destaque geral (mais contribuições somadas)
    const score = new Map<string, number>();
    const add = (id: string, n = 1) => score.set(id, (score.get(id) ?? 0) + n);
    for (const u of upgrades) if (inPeriod(u.created_at)) add(u.user_id);
    for (const g of games) if (inPeriod(g.created_at)) add(g.user_id);
    for (const c of chatMessages) if (inPeriod(c.created_at) && c.type === 'text') add(c.user_id);
    for (const n of notices) if (inPeriod(n.created_at)) add(n.user_id);
    for (const c of callSessions) if (inPeriod(c.created_at)) add(c.user_id);
    const highlight = topEntry(score);

    return { topUpgrader, topGame, topAbsence, topEmojis, calls, postsCount, highlight };
  }, [upgrades, games, chatMessages, chatReactions, notices, posts, callSessions, inPeriod]);

  const periodLabel = period === 'month' ? 'Este mês' : 'Este ano';
  const periodFull = period === 'month'
    ? now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    : String(now.getFullYear());

  const cards: Stat[] = [
    {
      icon: TrendingUp,
      label: 'Quem mais deu upgrade',
      value: stats.topUpgrader ? nickOf(stats.topUpgrader.key) : '—',
      hint: stats.topUpgrader ? `${stats.topUpgrader.count} upgrade(s)` : 'sem registros',
    },
    {
      icon: Gamepad2,
      label: 'Jogo mais jogado',
      value: stats.topGame ? stats.topGame.key : '—',
      hint: stats.topGame ? `${stats.topGame.count}x na lista` : 'sem registros',
    },
    {
      icon: Clock,
      label: 'Mais avisou ausência',
      value: stats.topAbsence ? nickOf(stats.topAbsence.key) : '—',
      hint: stats.topAbsence ? `${stats.topAbsence.count} aviso(s)` : 'sem registros',
    },
    {
      icon: Smile,
      label: 'Top emojis do chat',
      value: stats.topEmojis.length ? stats.topEmojis.map(([e]) => e).join(' ') : '—',
      hint: stats.topEmojis.length ? stats.topEmojis.map(([e, c]) => `${e}${c}`).join(' ') : 'sem registros',
    },
    { icon: Phone, label: 'Total de calls', value: String(stats.calls) },
    { icon: LayoutGrid, label: 'Posts no mural', value: String(stats.postsCount) },
  ];

  // Desenha o card 9:16 em <canvas> nativo (sem dependências).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, W, H);

    const grad = ctx.createRadialGradient(W / 2, 300, 60, W / 2, 300, 900);
    grad.addColorStop(0, 'rgba(34,211,238,0.16)');
    grad.addColorStop(0.5, 'rgba(139,92,246,0.10)');
    grad.addColorStop(1, 'rgba(9,9,11,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#22D3EE';
    ctx.font = '600 40px system-ui, sans-serif';
    ctx.fillText('RigHub', 96, 180);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = '800 130px system-ui, sans-serif';
    ctx.fillText('WRAPPED', 92, 320);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 46px system-ui, sans-serif';
    ctx.fillText(periodFull, 96, 396);

    const rows: { label: string; value: string; hint?: string }[] = [
      { label: 'Quem mais deu upgrade', value: stats.topUpgrader ? nickOf(stats.topUpgrader.key) : '—', hint: stats.topUpgrader ? `${stats.topUpgrader.count} upgrade(s)` : undefined },
      { label: 'Jogo mais jogado', value: stats.topGame ? stats.topGame.key : '—', hint: stats.topGame ? `${stats.topGame.count}x na lista` : undefined },
      { label: 'Mais avisou ausência', value: stats.topAbsence ? nickOf(stats.topAbsence.key) : '—', hint: stats.topAbsence ? `${stats.topAbsence.count} aviso(s)` : undefined },
      { label: 'Top emojis', value: stats.topEmojis.length ? stats.topEmojis.map(([e]) => e).join(' ') : '—', hint: stats.topEmojis.length ? stats.topEmojis.map(([e, c]) => `${e}${c}`).join('  ') : undefined },
      { label: 'Total de calls', value: String(stats.calls), hint: undefined },
      { label: 'Posts no mural', value: String(stats.postsCount), hint: undefined },
    ];

    let y = 560;
    for (const row of rows) {
      ctx.fillStyle = 'rgba(24,24,27,0.85)';
      ctx.strokeStyle = '#27272A';
      ctx.lineWidth = 2;
      const boxH = 150;
      ctx.beginPath();
      ctx.roundRect(96, y, W - 192, boxH, 28);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#71717A';
      ctx.font = '600 34px system-ui, sans-serif';
      ctx.fillText(row.label.toUpperCase(), 140, y + 58);

      ctx.fillStyle = '#FAFAFA';
      ctx.font = '700 56px system-ui, sans-serif';
      ctx.fillText(row.value, 140, y + 122);

      if (row.hint) {
        ctx.fillStyle = '#8B5CF6';
        ctx.font = '500 34px system-ui, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(row.hint, W - 140, y + 122);
        ctx.textAlign = 'left';
      }
      y += boxH + 26;
    }

    ctx.fillStyle = '#22D3EE';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText('Destaque da tropa', 96, y + 60);
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText(stats.highlight ? nickOf(stats.highlight.key) : '—', 96, y + 140);

    ctx.fillStyle = '#52525B';
    ctx.font = '500 34px system-ui, sans-serif';
    ctx.fillText('righub • clube privado da panela', 96, H - 80);
  }, [stats, periodFull, nickOf]);

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `righub-wrapped-${period}-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  return (
    <>
      <PageHeader
        title="RigHub Wrapped"
        subtitle="A retrospectiva da tropa, direto dos dados reais do app."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setParams({ period: 'month' }, { replace: true })} className={`pill ${period === 'month' ? 'pill-active' : 'pill-idle'}`}>
              Este mês
            </button>
            <button type="button" onClick={() => setParams({ period: 'year' }, { replace: true })} className={`pill ${period === 'year' ? 'pill-active' : 'pill-idle'}`}>
              Este ano
            </button>
          </div>
        }
        actions={
          <button type="button" onClick={download} className="btn-primary">
            <Download size={16} />
            <span className="hidden sm:inline">Baixar imagem (PNG)</span>
            <span className="sm:hidden">Baixar</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-gutter-lg">
        <div className="flex flex-col gap-gutter-md">
          <div className="glass rounded-lg p-5 flex items-center gap-3">
            <span className="w-12 h-12 rounded-md bg-secondary-container/50 border border-outline flex items-center justify-center text-secondary shrink-0">
              <PartyPopper size={24} />
            </span>
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">{periodLabel}</h2>
              <p className="font-body text-body-sm text-on-surface-secondary">Os números da tropa em {periodFull}.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {cards.map((c) => (
              <div key={c.label} className="glass rounded-lg p-4 flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-2 text-on-surface-muted font-label text-label-sm">
                  <c.icon size={15} /> {c.label}
                </span>
                <span className="font-headline text-title-lg text-on-surface text-pretty">{c.value}</span>
                {c.hint && <span className="font-mono text-mono-sm text-on-surface-muted">{c.hint}</span>}
              </div>
            ))}
          </div>

          <div className="glass rounded-lg p-5 flex items-center gap-3 border border-primary/40">
            <Crown size={22} className="text-warning shrink-0" />
            <div className="flex items-center gap-3">
              <Avatar nick={stats.highlight ? nickOf(stats.highlight.key) : '—'} url={stats.highlight ? profileById(stats.highlight.key)?.avatar_url : null} size={40} />
              <div>
                <span className="font-label text-label-sm text-on-surface-muted">Destaque da tropa</span>
                <p className="font-headline text-title-lg text-on-surface">{stats.highlight ? nickOf(stats.highlight.key) : '—'}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <span className="font-label text-label-md text-on-surface-secondary">Card pronto pra postar</span>
          <canvas ref={canvasRef} className="w-full max-w-[360px] rounded-lg border border-outline shadow-2xl" />
          <button type="button" onClick={download} className="btn-primary justify-center">
            <Download size={16} /> Baixar imagem (PNG)
          </button>
        </div>
      </div>
    </>
  );
}
