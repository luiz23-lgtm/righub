import { useSearchParams, Link } from 'react-router-dom';
import { Sparkles, PartyPopper } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { PresenceBar } from '../components/extras/PresenceBar';
import { SoundboardPanel } from '../components/extras/SoundboardPanel';
import { StickerManager } from '../components/extras/StickerManager';
import { TournamentPanel } from '../components/extras/TournamentPanel';
import { BetPanel } from '../components/extras/BetPanel';
import { BingoPanel } from '../components/extras/BingoPanel';
import { ServersPanel } from '../components/extras/ServersPanel';
import { BuyPollPanel } from '../components/extras/BuyPollPanel';
import { SplitPanel } from '../components/extras/SplitPanel';
import { MaintenancePanel } from '../components/extras/MaintenancePanel';
import { ChecklistPanel } from '../components/extras/ChecklistPanel';

interface ExtraTab {
  id: string;
  label: string;
}

const GROUPS: { label: string; tabs: ExtraTab[] }[] = [
  {
    label: 'Resenha',
    tabs: [
      { id: 'soundboard', label: 'Soundboard' },
      { id: 'stickers', label: 'Figurinhas' },
      { id: 'wrapped', label: 'Wrapped' },
    ],
  },
  {
    label: 'Jogos & Comp',
    tabs: [
      { id: 'tournaments', label: 'Campeonatos' },
      { id: 'bets', label: 'Bolão' },
      { id: 'bingo', label: 'Bingo' },
      { id: 'servers', label: 'Servidores' },
    ],
  },
  {
    label: 'Hardware & Compras',
    tabs: [
      { id: 'buypoll', label: 'Vale a Pena?' },
      { id: 'splits', label: 'Rachar' },
      { id: 'maintenance', label: 'Manutenção' },
      { id: 'checklist', label: 'Checklist PC' },
    ],
  },
];

const ALL_TABS = GROUPS.flatMap((g) => g.tabs);

/** Página /extras — sub-abas em 3 grupos, com scroll horizontal no mobile. */
export function Extras() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') ?? 'soundboard';
  const active = ALL_TABS.some((t) => t.id === raw) ? raw : 'soundboard';

  const selectTab = (id: string) => setParams({ tab: id }, { replace: true });

  return (
    <>
      <PageHeader
        title="Extras da Tropa"
        subtitle="Resenha, campeonatos e hardware — tudo num lugar só."
        actions={
          <Link to="/wrapped" className="btn-secondary">
            <PartyPopper size={16} />
            <span className="hidden sm:inline">RigHub Wrapped</span>
            <span className="sm:hidden">Wrapped</span>
          </Link>
        }
      />

      <PresenceBar />

      <div className="flex flex-col gap-gutter-md">
        {GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-muted uppercase tracking-wide">{group.label}</span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-gutter-md px-gutter-md md:mx-0 md:px-0 md:flex-wrap">
              {group.tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectTab(tab.id)}
                  className={`pill shrink-0 ${active === tab.id ? 'pill-active' : 'pill-idle'}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="animate-fade-up" key={active}>
        {active === 'soundboard' && <SoundboardPanel />}
        {active === 'stickers' && <StickerManager />}
        {active === 'wrapped' && <WrappedShortcut />}
        {active === 'tournaments' && <TournamentPanel />}
        {active === 'bets' && <BetPanel />}
        {active === 'bingo' && <BingoPanel />}
        {active === 'servers' && <ServersPanel />}
        {active === 'buypoll' && <BuyPollPanel />}
        {active === 'splits' && <SplitPanel />}
        {active === 'maintenance' && <MaintenancePanel />}
        {active === 'checklist' && <ChecklistPanel />}
      </div>
    </>
  );
}

function WrappedShortcut() {
  return (
    <div className="glass rounded-lg p-8 flex flex-col items-center text-center gap-3">
      <span className="w-14 h-14 rounded-md bg-secondary-container/50 border border-outline flex items-center justify-center text-secondary">
        <Sparkles size={26} />
      </span>
      <h3 className="font-headline text-headline-md text-on-surface">RigHub Wrapped</h3>
      <p className="font-body text-body-md text-on-surface-secondary max-w-md text-pretty">
        A retrospectiva da tropa: quem mais deu upgrade, jogo mais jogado, top emojis do chat e muito mais — com card pronto pra
        postar.
      </p>
      <Link to="/wrapped" className="btn-primary">
        <PartyPopper size={16} /> Abrir o Wrapped
      </Link>
    </div>
  );
}
