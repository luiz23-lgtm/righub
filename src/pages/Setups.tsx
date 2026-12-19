import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cpu, Plus, Swords } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { CardSkeletonGrid } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { buildRankedSetups, patenteClasses, specsSummary } from '../utils/ranking';
import { computeBadges } from '../utils/badges';
import { formatBRL, formatNumber } from '../utils/formatters';
import { ARCHETYPE_EMOJI, ARCHETYPE_LABELS } from '../data/quizQuestions';
import type { RankedSetup, SetupCategory } from '../types';

type Filter = 'all' | SetupCategory;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'igpu', label: 'Vídeo Integrado' },
  { value: 'gpu', label: 'GPU Dedicada' },
  { value: 'notebook', label: 'Notebook' },
];

const STATUS_OPTIONS = [
  '🟢 On pro play',
  '🔧 Desmontando pra limpar',
  '😭 Tela azul agora há pouco',
  '🌡️ Fritando a 90°C',
  '💸 Juntando pra GPU',
];

export function Setups() {
  const { setups, profiles, upgrades, loading, upgradesFor } = useData();
  const { profile, setStatusTag } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const [compareOpen, setCompareOpen] = useState(false);

  const ranked = useMemo(() => {
    const bySetup: Record<string, typeof upgrades> = {};
    for (const u of upgrades) {
      if (!bySetup[u.setup_id]) bySetup[u.setup_id] = [];
      bySetup[u.setup_id].push(u);
    }
    return buildRankedSetups(setups, profiles, bySetup);
  }, [setups, profiles, upgrades]);

  const filtered = useMemo(
    () => (filter === 'all' ? ranked : ranked.filter((r) => r.setup.category === filter)),
    [ranked, filter],
  );

  const changeStatus = async (value: string) => {
    try {
      await setStatusTag(value);
      toast.success('Status atualizado!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não deu pra mudar o status.');
    }
  };

  return (
    <>
      <PageHeader
        title="Garagem de PCs"
        subtitle={`${setups.length} ${setups.length === 1 ? 'máquina' : 'máquinas'} na tropa`}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={`pill ${filter === f.value ? 'pill-active' : 'pill-idle'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
        actions={
          <>
            {setups.length >= 2 && (
              <button type="button" onClick={() => setCompareOpen(true)} className="btn-secondary">
                <Swords size={16} />
                <span className="hidden sm:inline">Comparar 1v1</span>
              </button>
            )}
            <button type="button" onClick={() => navigate('/setups/new')} className="btn-primary">
              <Plus size={16} />
              Lançar meu PC
            </button>
          </>
        }
      />

      {loading ? (
        <CardSkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Cpu size={26} />}
          title={setups.length === 0 ? 'A garagem tá vazia' : 'Nada com esse filtro'}
          description={
            setups.length === 0
              ? 'Ninguém lançou o PC ainda. Sobe a foto, preenche só o que lembrar e entra no ranking.'
              : 'Troca o filtro aí que a galera aparece.'
          }
          action={
            setups.length === 0 ? (
              <Link to="/setups/new" className="btn-primary !py-2.5 !text-label-lg">
                Lançar meu PC
              </Link>
            ) : undefined
          }
        />
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
          {filtered.map((r) => (
            <SetupCard
              key={r.setup.id}
              ranked={r}
              upgradeCount={upgradesFor(r.setup.id).length}
              isMine={profile?.id === r.setup.user_id}
              onStatusChange={changeStatus}
            />
          ))}
        </section>
      )}

      <CompareModal open={compareOpen} onClose={() => setCompareOpen(false)} ranked={ranked} />
    </>
  );
}

function SetupCard({
  ranked,
  upgradeCount,
  isMine,
  onStatusChange,
}: {
  ranked: RankedSetup;
  upgradeCount: number;
  isMine: boolean;
  onStatusChange: (value: string) => void;
}) {
  const { setup, profile, powerScore, patente } = ranked;
  const badges = computeBadges(setup, { upgradeCount }).slice(0, 3);
  const archetype = profile?.archetype;

  return (
    <article className="glass card-hover rounded-lg overflow-hidden flex flex-col turbo-rgb">
      <Link to={`/setups/${setup.id}`} className="relative aspect-video w-full bg-surface-elevated border-b border-outline flex items-center justify-center text-on-surface-muted">
        {setup.photo_url ? (
          <img src={setup.photo_url} alt={setup.title} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Cpu size={26} />
            <span className="font-label text-label-sm">Sem foto ainda</span>
          </div>
        )}
        <span className={`absolute top-3 right-3 px-2.5 py-1 rounded-full font-label text-label-sm ${patenteClasses(patente)}`}>
          {patente}
        </span>
        {setup.badge_team && (
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface font-mono text-mono-sm">
            {setup.badge_team}
          </span>
        )}
      </Link>

      <div className="p-5 flex flex-col gap-3 flex-1">
        <div className="flex items-center gap-2.5">
          <Avatar nick={profile?.nick} url={profile?.avatar_url} size={32} />
          <div className="min-w-0">
            <h3 className="font-title text-title-md text-on-surface truncate">{profile?.nick ?? 'Membro'}</h3>
            <p className="font-mono text-mono-sm text-on-surface-muted truncate">{specsSummary(setup)}</p>
          </div>
        </div>

        {archetype && (
          <span className="self-start px-2.5 py-0.5 rounded-full bg-secondary-container/50 text-on-secondary-container font-label text-label-sm">
            {ARCHETYPE_EMOJI[archetype]} {ARCHETYPE_LABELS[archetype]}
          </span>
        )}

        {badges.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <span key={b.id} className="px-2 py-0.5 rounded-full bg-surface-elevated border border-outline text-on-surface-secondary font-label text-label-sm">
                {b.emoji} {b.label}
              </span>
            ))}
          </div>
        )}

        {isMine ? (
          <label className="flex flex-col gap-1">
            <span className="label-text">Meu status agora</span>
            <select
              value={profile?.status_tag ?? STATUS_OPTIONS[0]}
              onChange={(e) => onStatusChange(e.target.value)}
              className="input !py-1.5 !text-body-sm"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        ) : (
          profile?.status_tag && (
            <p className="font-body text-body-sm text-on-surface-secondary">{profile.status_tag}</p>
          )
        )}

        <div className="mt-auto pt-3 border-t border-outline flex items-center justify-between">
          <div className="flex flex-col">
            <span className="label-text">Power Score</span>
            <span className="font-mono text-mono-md text-primary tabular-nums">{formatNumber(powerScore)} pts</span>
          </div>
          {setup.total_cost !== null && (
            <div className="flex flex-col items-end">
              <span className="label-text">Gasto</span>
              <span className="font-mono text-mono-md text-on-surface-secondary">{formatBRL(setup.total_cost)}</span>
            </div>
          )}
        </div>

        <Link to={`/setups/${setup.id}`} className="btn-secondary w-full justify-center">
          Ver setup completo
        </Link>
      </div>
    </article>
  );
}

function CompareModal({
  open,
  onClose,
  ranked,
}: {
  open: boolean;
  onClose: () => void;
  ranked: RankedSetup[];
}) {
  const [leftId, setLeftId] = useState('');
  const [rightId, setRightId] = useState('');

  const left = ranked.find((r) => r.setup.id === leftId) ?? null;
  const right = ranked.find((r) => r.setup.id === rightId) ?? null;

  const rows: { label: string; get: (r: RankedSetup) => string; num: (r: RankedSetup) => number }[] = [
    { label: 'Power Score', get: (r) => `${formatNumber(r.powerScore)} pts`, num: (r) => r.powerScore },
    { label: 'CPU', get: (r) => r.setup.cpu || '—', num: () => 0 },
    { label: 'GPU', get: (r) => r.setup.gpu || 'Vídeo integrado', num: () => 0 },
    { label: 'RAM', get: (r) => (r.setup.ram_gb ? `${r.setup.ram_gb} GB` : '—'), num: (r) => r.setup.ram_gb ?? 0 },
    { label: 'Monitor', get: (r) => (r.setup.monitor_hz ? `${r.setup.monitor_hz} Hz` : '—'), num: (r) => r.setup.monitor_hz ?? 0 },
    { label: 'Patente', get: (r) => r.patente, num: () => 0 },
    { label: 'Custo-Benefício', get: (r) => (r.costBenefit !== null ? r.costBenefit.toFixed(2) : 'Não informado'), num: (r) => r.costBenefit ?? 0 },
  ];

  const winner = left && right ? (left.powerScore >= right.powerScore ? left : right) : null;

  return (
    <Modal open={open} onClose={onClose} title="Duelo 1v1" maxWidth="max-w-3xl">
      <div className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-2 gap-3">
          <select value={leftId} onChange={(e) => setLeftId(e.target.value)} className="input">
            <option value="">Escolhe o 1º PC</option>
            {ranked.map((r) => (
              <option key={r.setup.id} value={r.setup.id}>
                {r.profile?.nick ?? 'Membro'} — {r.setup.title}
              </option>
            ))}
          </select>
          <select value={rightId} onChange={(e) => setRightId(e.target.value)} className="input">
            <option value="">Escolhe o 2º PC</option>
            {ranked.map((r) => (
              <option key={r.setup.id} value={r.setup.id}>
                {r.profile?.nick ?? 'Membro'} — {r.setup.title}
              </option>
            ))}
          </select>
        </div>

        {left && right ? (
          <>
            <div className="rounded-md border border-outline overflow-hidden">
              {rows.map((row) => {
                const lv = row.num(left);
                const rv = row.num(right);
                const leftWins = lv > rv;
                const rightWins = rv > lv;
                return (
                  <div key={row.label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2.5 border-b border-outline last:border-0">
                    <span className={`font-body text-body-md text-right ${leftWins ? 'text-success font-semibold' : 'text-on-surface'}`}>
                      {row.get(left)}
                    </span>
                    <span className="font-label text-label-sm text-on-surface-muted px-2 text-center">{row.label}</span>
                    <span className={`font-body text-body-md ${rightWins ? 'text-success font-semibold' : 'text-on-surface'}`}>
                      {row.get(right)}
                    </span>
                  </div>
                );
              })}
            </div>
            {winner && (
              <p className="rounded-md bg-primary-container/40 border border-primary/30 px-4 py-3 font-body text-body-md text-on-surface">
                🏆 <strong>{winner.profile?.nick ?? 'Este PC'}</strong> leva o duelo no Power Score. Sem choro, é upgrade na fila.
              </p>
            )}
          </>
        ) : (
          <p className="font-body text-body-sm text-on-surface-secondary">
            Escolhe os dois PCs pra ver o duelo peça por peça.
          </p>
        )}
      </div>
    </Modal>
  );
}
