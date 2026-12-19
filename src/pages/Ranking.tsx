import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Medal, TrendingUp, Wand2 } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Avatar } from '../components/ui/Avatar';
import { Skeleton } from '../components/ui/Skeleton';
import { computePowerScore, patenteClasses } from '../utils/ranking';
import { formatNumber, monthKey } from '../utils/formatters';
import type { RankedSetup, Setup, Upgrade } from '../types';

type League = 'power' | 'cost' | 'evolution' | 'clean';

const LEAGUES: { value: League; label: string }[] = [
  { value: 'power', label: 'Power Score' },
  { value: 'cost', label: 'Custo-Benefício' },
  { value: 'evolution', label: 'Maior Evolução' },
  { value: 'clean', label: 'Mais Clean' },
];

export function Ranking() {
  const { setups, profiles, upgrades, monthlyVotes, loading, setMonthlyVote } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const [league, setLeague] = useState<League>('power');
  const thisMonth = monthKey();

  const ranked = useMemo(() => {
    const bySetup: Record<string, Upgrade[]> = {};
    for (const u of upgrades) {
      if (!bySetup[u.setup_id]) bySetup[u.setup_id] = [];
      bySetup[u.setup_id].push(u);
    }
    const byId = new Map(profiles.map((p) => [p.id, p]));
    return setups.map<RankedSetup>((setup) => {
      const powerScore = computePowerScore(setup);
      const list = bySetup[setup.id] ?? [];
      return {
        setup,
        profile: byId.get(setup.user_id) ?? null,
        powerScore,
        patente: powerScore >= 900 ? 'NASA' : powerScore >= 700 ? 'Platina' : powerScore >= 500 ? 'Ouro' : powerScore >= 300 ? 'Prata' : 'Bronze',
        costBenefit: setup.total_cost && setup.total_cost > 0 ? Number((powerScore / setup.total_cost).toFixed(4)) : null,
        evolutionPoints: list.length,
      };
    });
  }, [setups, profiles, upgrades]);

  const voteTally = useMemo(() => {
    const tally = new Map<string, number>();
    for (const v of monthlyVotes) {
      if (v.month_key !== thisMonth) continue;
      tally.set(v.setup_id, (tally.get(v.setup_id) ?? 0) + 1);
    }
    return tally;
  }, [monthlyVotes, thisMonth]);

  const myVote = profile ? monthlyVotes.find((v) => v.voter_id === profile.id && v.month_key === thisMonth)?.setup_id ?? null : null;

  const sorted = useMemo(() => {
    const list = [...ranked];
    if (league === 'power') return list.sort((a, b) => b.powerScore - a.powerScore);
    if (league === 'cost') return list.filter((r) => r.costBenefit !== null).sort((a, b) => (b.costBenefit ?? 0) - (a.costBenefit ?? 0));
    if (league === 'evolution') return list.sort((a, b) => b.evolutionPoints - a.evolutionPoints);
    return list.sort((a, b) => (voteTally.get(b.setup.id) ?? 0) - (voteTally.get(a.setup.id) ?? 0));
  }, [ranked, league, voteTally]);

  const missingCost = ranked.filter((r) => r.costBenefit === null).length;

  const handleVote = async (setupId: string) => {
    if (!profile) {
      toast.info('Entra pra votar no setup mais clean.');
      return;
    }
    try {
      await setMonthlyVote(profile.id, setupId, thisMonth);
      toast.success('Voto registrado! Pode trocar até o fim do mês.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui votar.');
    }
  };

  const metricFor = (r: RankedSetup): string => {
    if (league === 'power') return `${formatNumber(r.powerScore)} pts`;
    if (league === 'cost') return r.costBenefit !== null ? r.costBenefit.toFixed(2) : '—';
    if (league === 'evolution') return `${r.evolutionPoints} commits`;
    return `${voteTally.get(r.setup.id) ?? 0} votos`;
  };

  return (
    <>
      <PageHeader
        title="Ranking da Panela"
        subtitle="Quatro ligas, zero piedade."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            {LEAGUES.map((l) => (
              <button
                key={l.value}
                type="button"
                onClick={() => setLeague(l.value)}
                className={`pill ${league === l.value ? 'pill-active' : 'pill-idle'}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        }
      />

      {loading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : sorted.length === 0 ? (
        <div className="glass rounded-lg p-10 text-center flex flex-col items-center gap-3">
          <p className="font-headline text-title-lg text-on-surface">
            {league === 'cost' ? 'Ninguém informou o valor gasto ainda' : 'Sem setups nessa liga'}
          </p>
          <p className="font-body text-body-md text-on-surface-secondary max-w-md">
            {league === 'cost'
              ? 'Informe o valor gasto no setup pra entrar na liga Rei do Custo-Benefício.'
              : 'Lança teu PC pra entrar no ranking.'}
          </p>
          <Link to="/setups/new" className="btn-primary !py-2.5">
            Lançar meu PC
          </Link>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-end">
            {[1, 0, 2].map((idx) => {
              const r = sorted[idx];
              if (!r) return <div key={idx} className="hidden sm:block" />;
              const place = idx + 1;
              const isFirst = place === 1;
              return (
                <article
                  key={r.setup.id}
                  className={`glass rounded-lg p-5 flex flex-col items-center text-center gap-2.5 turbo-rgb ${isFirst ? 'podium-first-glow sm:order-none' : ''}`}
                >
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center ${isFirst ? 'text-warning bg-warning-container' : 'text-on-surface-secondary bg-surface-elevated border border-outline'}`}>
                    {isFirst ? <Crown size={18} /> : <Medal size={16} />}
                  </span>
                  <Avatar nick={r.profile?.nick} url={r.profile?.avatar_url} size={56} ring={isFirst} />
                  <div>
                    <p className="font-title text-title-md text-on-surface">{r.profile?.nick ?? 'Membro'}</p>
                    <p className="font-mono text-mono-sm text-on-surface-muted truncate max-w-[180px]">{r.setup.title}</p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${patenteClasses(r.patente)}`}>{r.patente}</span>
                  <span className="font-mono text-mono-lg text-primary tabular-nums">{metricFor(r)}</span>
                  {league === 'clean' && (
                    <button
                      type="button"
                      onClick={() => void handleVote(r.setup.id)}
                      disabled={myVote === r.setup.id}
                      className="btn-secondary w-full justify-center"
                    >
                      {myVote === r.setup.id ? 'Meu voto ✓' : 'Votar'}
                    </button>
                  )}
                </article>
              );
            })}
          </section>

          <section className="glass rounded-lg overflow-hidden turbo-rgb">
            <div className="grid grid-cols-[40px_1fr_auto] gap-3 px-4 py-3 border-b border-outline label-text">
              <span>#</span>
              <span>Membro</span>
              <span className="text-right">Métrica</span>
            </div>
            {sorted.slice(3).map((r, i) => (
              <div key={r.setup.id} className="grid grid-cols-[40px_1fr_auto] gap-3 px-4 py-3 border-b border-outline last:border-0 items-center">
                <span className="font-mono text-mono-md text-on-surface-muted">{i + 4}</span>
                <Link to={`/setups/${r.setup.id}`} className="flex items-center gap-2.5 min-w-0 hover:text-primary transition-colors">
                  <Avatar nick={r.profile?.nick} url={r.profile?.avatar_url} size={30} />
                  <span className="min-w-0">
                    <span className="block font-title text-title-md text-on-surface truncate">{r.profile?.nick ?? 'Membro'}</span>
                    <span className="block font-mono text-mono-sm text-on-surface-muted truncate">{r.setup.title}</span>
                  </span>
                </Link>
                {league === 'clean' ? (
                  <button
                    type="button"
                    onClick={() => void handleVote(r.setup.id)}
                    disabled={myVote === r.setup.id}
                    className="btn-ghost !border !border-outline"
                  >
                    {myVote === r.setup.id ? '✓' : 'Votar'}
                  </button>
                ) : (
                  <span className="font-mono text-mono-md text-primary text-right tabular-nums">{metricFor(r)}</span>
                )}
              </div>
            ))}
          </section>

          {league === 'cost' && missingCost > 0 && (
            <p className="font-body text-body-sm text-on-surface-muted">
              {missingCost} setup(s) sem valor informado ficaram de fora dessa liga. Informe o valor gasto pra entrar.
            </p>
          )}
          {league === 'clean' && (
            <p className="font-body text-body-sm text-on-surface-muted">
              Votação mensal ({thisMonth}): 1 voto por pessoa, pode trocar até virar o mês.
            </p>
          )}
        </>
      )}

      <Simulator ranked={ranked} />
    </>
  );
}

function Simulator({ ranked }: { ranked: RankedSetup[] }) {
  const toast = useToast();
  const [setupId, setSetupId] = useState('');
  const [part, setPart] = useState<'gpu' | 'cpu' | 'ram' | 'monitor'>('gpu');
  const [value, setValue] = useState('');
  const [result, setResult] = useState<{ before: number; after: number; beforeRank: number; afterRank: number } | null>(null);

  const run = () => {
    const current = ranked.find((r) => r.setup.id === setupId);
    if (!current) {
      toast.error('Escolhe um setup primeiro.');
      return;
    }
    const nextSetup: Setup = { ...current.setup };
    if (part === 'gpu') nextSetup.gpu = value;
    else if (part === 'cpu') nextSetup.cpu = value || current.setup.cpu;
    else if (part === 'ram') nextSetup.ram_gb = Number(value) || current.setup.ram_gb;
    else nextSetup.monitor_hz = Number(value) || current.setup.monitor_hz;

    const after = computePowerScore(nextSetup);
    const beforeList = [...ranked].sort((a, b) => b.powerScore - a.powerScore);
    const afterList = [...ranked]
      .map((r) => (r.setup.id === setupId ? { ...r, powerScore: after } : r))
      .sort((a, b) => b.powerScore - a.powerScore);

    const beforeRank = beforeList.findIndex((r) => r.setup.id === setupId) + 1;
    const afterRank = afterList.findIndex((r) => r.setup.id === setupId) + 1;
    setResult({ before: current.powerScore, after, beforeRank, afterRank });
  };

  return (
    <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
      <div className="flex items-center gap-2.5">
        <Wand2 size={18} className="text-secondary" />
        <h3 className="section-title">Simulador: "E se eu fizer esse upgrade?"</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr_1fr_auto] gap-3 items-end">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Setup</span>
          <select value={setupId} onChange={(e) => setSetupId(e.target.value)} className="input">
            <option value="">Escolhe um PC</option>
            {ranked.map((r) => (
              <option key={r.setup.id} value={r.setup.id}>
                {r.profile?.nick ?? 'Membro'} — {r.setup.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Peça</span>
          <select value={part} onChange={(e) => setPart(e.target.value as typeof part)} className="input">
            <option value="gpu">GPU</option>
            <option value="cpu">CPU</option>
            <option value="ram">RAM (GB)</option>
            <option value="monitor">Monitor (Hz)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Peça nova</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} className="input" placeholder={part === 'ram' || part === 'monitor' ? 'Ex: 32' : 'Ex: RTX 4070'} />
        </label>
        <button type="button" onClick={run} className="btn-violet justify-center">
          <TrendingUp size={16} />
          Simular
        </button>
      </div>

      {result && (
        <div className="rounded-md bg-surface-elevated border border-outline p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="font-body text-body-md text-on-surface-secondary">
            Power Score: <strong className="font-mono text-on-surface">{formatNumber(result.before)}</strong> →{' '}
            <strong className={`font-mono ${result.after >= result.before ? 'text-success' : 'text-danger'}`}>{formatNumber(result.after)}</strong>
          </span>
          <span className="font-body text-body-md text-on-surface-secondary">
            Posição: <strong className="font-mono text-on-surface">#{result.beforeRank}</strong> →{' '}
            <strong className="font-mono text-primary">#{result.afterRank}</strong>
          </span>
          <span className="font-body text-body-md text-on-surface-secondary">
            {result.afterRank < result.beforeRank
              ? `🚀 Subiu ${result.beforeRank - result.afterRank} posição(ões)!`
              : result.afterRank > result.beforeRank
                ? `😬 Caiu ${result.afterRank - result.beforeRank} posição(ões).`
                : 'Mesma posição, mas o score mudou.'}
          </span>
        </div>
      )}
    </section>
  );
}
