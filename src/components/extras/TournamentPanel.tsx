import { useMemo, useState } from 'react';
import { ChevronLeft, Plus, Swords, Trash2, Trophy, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../ui/Modal';
import { extrasService } from '../../services/extrasService';
import { useExtraRows, useExtrasRealtime } from '../../hooks/useExtras';
import { ModuleNotReady } from './ModuleNotReady';
import type { Tournament, TournamentFormat, TournamentMatch } from '../../types/extras';

/** Próxima potência de 2 (para montar as chaves do mata-mata). */
function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

interface StandingRow {
  player: string;
  v: number;
  e: number;
  d: number;
  pts: number;
}

/** Tabela de pontos corridos: V=3, E=1, D=0. */
function standings(players: string[], matches: TournamentMatch[]): StandingRow[] {
  const table: StandingRow[] = players.map((p) => ({ player: p, v: 0, e: 0, d: 0, pts: 0 }));
  const byName = new Map(table.map((t) => [t.player, t]));
  for (const m of matches) {
    if (!m.player_a || !m.player_b || m.score_a === null || m.score_b === null) continue;
    const a = byName.get(m.player_a);
    const b = byName.get(m.player_b);
    if (!a || !b) continue;
    if (m.score_a > m.score_b) {
      a.v += 1;
      a.pts += 3;
      b.d += 1;
    } else if (m.score_a < m.score_b) {
      b.v += 1;
      b.pts += 3;
      a.d += 1;
    } else {
      a.e += 1;
      b.e += 1;
      a.pts += 1;
      b.pts += 1;
    }
  }
  return table.sort((x, y) => y.pts - x.pts || y.v - x.v || x.player.localeCompare(y.player));
}

/** Gera a chave do mata-mata (com bye automático para ímpar de participantes). */
async function generateBracket(t: Tournament): Promise<void> {
  const slots: (string | null)[] = [...t.participants];
  const size = nextPow2(Math.max(2, slots.length));
  while (slots.length < size) slots.push(null);

  let round = 1;
  let current = slots;
  while (current.length > 1) {
    const roundMatches: TournamentMatch[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const created = await extrasService.createTournamentMatch({
        tournament_id: t.id,
        round,
        position: i / 2,
        player_a: current[i],
        player_b: current[i + 1],
      });
      roundMatches.push(created);
    }
    const nextSlots: (string | null)[] = [];
    for (const m of roundMatches) {
      const a = m.player_a;
      const b = m.player_b;
      if (a && !b) {
        await extrasService.updateTournamentMatch(m.id, { winner: a });
        nextSlots.push(a);
      } else if (b && !a) {
        await extrasService.updateTournamentMatch(m.id, { winner: b });
        nextSlots.push(b);
      } else {
        nextSlots.push(null);
      }
    }
    current = nextSlots;
    round += 1;
  }
}

/** Gera o pontos corridos (todos contra todos). */
async function generateRoundRobin(t: Tournament): Promise<void> {
  const players = t.participants;
  let position = 0;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      await extrasService.createTournamentMatch({
        tournament_id: t.id,
        round: 1,
        position,
        player_a: players[i],
        player_b: players[j],
      });
      position += 1;
    }
  }
}

/** Bloco B — Chaveamento de mini campeonato (mata-mata ou pontos corridos). */
export function TournamentPanel() {
  const { profile } = useAuth();
  const { profiles } = useData();
  const toast = useToast();
  const { rows: tournaments, loading, missing, reload } = useExtraRows<Tournament>(() => extrasService.listTournaments(), []);
  const { rows: matches, reload: reloadMatches } = useExtraRows<TournamentMatch>(
    () => extrasService.listTournamentMatches(),
    [],
  );
  useExtrasRealtime(['tournaments', 'tournament_matches'], () => {
    void reload();
    void reloadMatches();
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const selected = tournaments.find((t) => t.id === selectedId) ?? null;
  const selectedMatches = useMemo(
    () =>
      matches
        .filter((m) => m.tournament_id === selectedId)
        .sort((a, b) => a.round - b.round || a.position - b.position),
    [matches, selectedId],
  );
  const rounds = useMemo(() => {
    const map = new Map<number, TournamentMatch[]>();
    for (const m of selectedMatches) {
      const list = map.get(m.round) ?? [];
      list.push(m);
      map.set(m.round, list);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [selectedMatches]);

  const handleDelete = async (t: Tournament) => {
    if (!window.confirm(`Apagar o campeonato "${t.name}"?`)) return;
    try {
      await extrasService.deleteTournament(t.id);
      await reload();
      await reloadMatches();
      if (selectedId === t.id) setSelectedId(null);
      toast.info('Campeonato removido.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui remover.');
    }
  };

  const handleScore = async (t: Tournament, m: TournamentMatch, scoreA: number, scoreB: number) => {
    try {
      const winner = scoreA === scoreB ? null : scoreA > scoreB ? m.player_a : m.player_b;
      const updated = await extrasService.updateTournamentMatch(m.id, { score_a: scoreA, score_b: scoreB, winner });

      if (t.format === 'mata-mata' && winner) {
        const all = matches.map((x) => (x.id === updated.id ? updated : x));
        const next = all.find((x) => x.round === updated.round + 1 && x.position === Math.floor(updated.position / 2));
        if (next) {
          const slot = updated.position % 2 === 0 ? 'player_a' : 'player_b';
          await extrasService.updateTournamentMatch(next.id, { [slot]: winner });
        } else {
          await extrasService.updateTournament(t.id, { champion: winner });
          await reload();
        }
      } else if (t.format === 'pontos-corridos') {
        const all = matches.map((x) => (x.id === updated.id ? updated : x));
        const done = all.filter((x) => x.tournament_id === t.id).every((x) => x.score_a !== null && x.score_b !== null);
        if (done) {
          const table = standings(t.participants, all.filter((x) => x.tournament_id === t.id));
          if (table[0]) {
            await extrasService.updateTournament(t.id, { champion: table[0].player });
            await reload();
          }
        }
      }
      await reloadMatches();
      toast.success('Placar salvo.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui salvar o placar.');
    }
  };

  if (missing) return <ModuleNotReady />;

  if (selected) {
    const table = selected.format === 'pontos-corridos' ? standings(selected.participants, selectedMatches) : [];
    return (
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button type="button" onClick={() => setSelectedId(null)} className="btn-ghost !border !border-outline">
            <ChevronLeft size={16} /> Voltar
          </button>
          <div className="flex items-center gap-2">
            <span className="pill pill-idle">{selected.format === 'mata-mata' ? 'Mata-mata' : 'Pontos corridos'}</span>
            {profile?.id === selected.user_id && (
              <button type="button" onClick={() => void handleDelete(selected)} className="btn-ghost !p-2 !text-danger" aria-label="Apagar campeonato">
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="glass rounded-lg p-5 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h3 className="section-title">{selected.name}</h3>
            {selected.champion && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning/15 text-warning font-label text-label-sm border border-warning/40">
                <Trophy size={13} /> {selected.champion}
              </span>
            )}
          </div>
          <p className="font-body text-body-sm text-on-surface-secondary">
            {selected.game} • {selected.participants.length} participantes
          </p>
        </div>

        {selected.format === 'pontos-corridos' && table.length > 0 && (
          <div className="glass rounded-lg overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-surface-elevated/60">
                <tr className="font-label text-label-sm text-on-surface-muted">
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Jogador</th>
                  <th className="px-3 py-2 text-center">V</th>
                  <th className="px-3 py-2 text-center">E</th>
                  <th className="px-3 py-2 text-center">D</th>
                  <th className="px-3 py-2 text-center">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {table.map((row, i) => (
                  <tr key={row.player} className="font-body text-body-sm text-on-surface">
                    <td className="px-3 py-2 font-mono text-on-surface-muted">{i + 1}</td>
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-1.5">
                        {row.player}
                        {i === 0 && <Trophy size={13} className="text-warning" />}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center font-mono">{row.v}</td>
                    <td className="px-3 py-2 text-center font-mono">{row.e}</td>
                    <td className="px-3 py-2 text-center font-mono">{row.d}</td>
                    <td className="px-3 py-2 text-center font-mono text-primary">{row.pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col gap-gutter-md">
          {rounds.map(([round, list]) => (
            <div key={round} className="flex flex-col gap-2">
              <h4 className="font-label text-label-md text-on-surface-secondary">
                {selected.format === 'mata-mata' ? `Rodada ${round}` : 'Partidas'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {list.map((m) => (
                  <MatchCard key={m.id} match={m} format={selected.format} onSave={(a, b) => void handleScore(selected, m, a, b)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Campeonatos da Tropa</h3>
          <p className="font-body text-body-sm text-on-surface-secondary">Mata-mata com avanço automático ou pontos corridos.</p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          disabled={!profile}
          className="btn-primary shrink-0"
        >
          <Plus size={16} /> Novo
        </button>
      </div>

      {loading ? (
        <p className="font-mono text-mono-sm text-on-surface-muted">carregando…</p>
      ) : tournaments.length === 0 ? (
        <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-2">
          <Swords size={26} className="text-primary" />
          <p className="font-body text-body-md text-on-surface-secondary">Nenhum campeonato ainda. Bora criar o primeiro?</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {tournaments.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className="glass card-hover rounded-lg p-4 text-left flex flex-col gap-1.5"
            >
              <div className="flex items-center gap-2">
                <Swords size={16} className="text-primary shrink-0" />
                <h4 className="font-title text-title-md text-on-surface truncate">{t.name}</h4>
                {t.champion && <Trophy size={14} className="text-warning shrink-0" />}
              </div>
              <span className="font-mono text-mono-sm text-on-surface-muted">
                {t.game} • {t.format === 'mata-mata' ? 'mata-mata' : 'pontos corridos'} • {t.participants.length} players
              </span>
              {t.champion && <span className="font-body text-body-sm text-warning">Campeão: {t.champion}</span>}
            </button>
          ))}
        </div>
      )}

      <TournamentFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        knownNicks={profiles.map((p) => p.nick)}
        onCreate={async (name, game, format, participants) => {
          if (!profile) return;
          try {
            const created = await extrasService.createTournament({
              user_id: profile.id,
              name,
              game,
              format,
              participants,
            });
            if (format === 'mata-mata') await generateBracket(created);
            else await generateRoundRobin(created);
            await reload();
            await reloadMatches();
            setSelectedId(created.id);
            setFormOpen(false);
            toast.success('Campeonato criado!');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Não consegui criar.');
          }
        }}
      />
    </section>
  );
}

function MatchCard({
  match,
  format,
  onSave,
}: {
  match: TournamentMatch;
  format: TournamentFormat;
  onSave: (a: number, b: number) => void;
}) {
  const [a, setA] = useState(match.score_a !== null ? String(match.score_a) : '');
  const [b, setB] = useState(match.score_b !== null ? String(match.score_b) : '');
  const bye = Boolean((match.player_a && !match.player_b) || (match.player_b && !match.player_a));
  const ready = Boolean(match.player_a && match.player_b);

  return (
    <div className="glass rounded-md p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className={`font-body text-body-sm truncate ${match.winner === match.player_a ? 'text-primary font-semibold' : 'text-on-surface'}`}>
          {match.player_a ?? '—'}
        </span>
        <span className="font-mono text-mono-sm text-on-surface-muted">vs</span>
        <span className={`font-body text-body-sm truncate text-right ${match.winner === match.player_b ? 'text-primary font-semibold' : 'text-on-surface'}`}>
          {match.player_b ?? '—'}
        </span>
      </div>

      {bye ? (
        <span className="font-mono text-mono-sm text-on-surface-muted text-center">avançou direto (bye)</span>
      ) : ready ? (
        <div className="flex items-center gap-2">
          <input value={a} onChange={(e) => setA(e.target.value.replace(/[^0-9]/g, ''))} className="input !py-1 !text-center font-mono w-14" inputMode="numeric" placeholder="0" />
          <span className="font-mono text-on-surface-muted">×</span>
          <input value={b} onChange={(e) => setB(e.target.value.replace(/[^0-9]/g, ''))} className="input !py-1 !text-center font-mono w-14" inputMode="numeric" placeholder="0" />
          <button
            type="button"
            onClick={() => onSave(Number(a || 0), Number(b || 0))}
            disabled={a === '' || b === ''}
            className="btn-secondary !py-1 !px-3 ml-auto"
          >
            Salvar
          </button>
        </div>
      ) : (
        <span className="font-mono text-mono-sm text-on-surface-muted text-center">aguardando {format === 'mata-mata' ? 'rodada anterior' : 'resultado'}</span>
      )}
    </div>
  );
}

function TournamentFormModal({
  open,
  onClose,
  knownNicks,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  knownNicks: string[];
  onCreate: (name: string, game: string, format: TournamentFormat, participants: string[]) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [game, setGame] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('mata-mata');
  const [participants, setParticipants] = useState<string[]>([]);
  const [nickInput, setNickInput] = useState('');
  const [busy, setBusy] = useState(false);

  const addParticipant = (nick: string) => {
    const value = nick.trim();
    if (!value || participants.includes(value)) return;
    setParticipants((prev) => [...prev, value]);
  };

  const submit = async () => {
    if (!name.trim() || !game.trim() || participants.length < 2) return;
    setBusy(true);
    try {
      await onCreate(name.trim(), game.trim(), format, participants);
      setName('');
      setGame('');
      setParticipants([]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Novo campeonato">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Nome *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Ex: Copa da Panela" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Jogo *</span>
          <input value={game} onChange={(e) => setGame(e.target.value)} className="input" placeholder="Ex: CS2, Valorant, FC 25" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Formato *</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setFormat('mata-mata')} className={`pill ${format === 'mata-mata' ? 'pill-active' : 'pill-idle'}`}>
              Mata-mata
            </button>
            <button type="button" onClick={() => setFormat('pontos-corridos')} className={`pill ${format === 'pontos-corridos' ? 'pill-active' : 'pill-idle'}`}>
              Pontos corridos
            </button>
          </div>
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="label-text">Participantes ({participants.length}) — mínimo 2</span>
          <div className="flex flex-wrap gap-1.5">
            {participants.map((p) => (
              <span key={p} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-elevated border border-outline font-label text-label-sm text-on-surface">
                {p}
                <button type="button" onClick={() => setParticipants((prev) => prev.filter((x) => x !== p))} aria-label={`Remover ${p}`}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={nickInput}
              onChange={(e) => setNickInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addParticipant(nickInput);
                  setNickInput('');
                }
              }}
              className="input flex-1"
              placeholder="Digita o nick e Enter"
            />
            <button
              type="button"
              onClick={() => {
                addParticipant(nickInput);
                setNickInput('');
              }}
              className="btn-secondary"
            >
              <Plus size={16} />
            </button>
          </div>
          {knownNicks.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {knownNicks.filter((n) => !participants.includes(n)).slice(0, 8).map((n) => (
                <button key={n} type="button" onClick={() => addParticipant(n)} className="pill pill-idle !py-0.5 !text-label-sm">
                  + {n}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={submit} disabled={busy || !name.trim() || !game.trim() || participants.length < 2} className="btn-primary flex-1 justify-center">
            <Swords size={16} /> Criar campeonato
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
