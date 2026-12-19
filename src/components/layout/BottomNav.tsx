import { NavLink } from 'react-router-dom';
import { Cpu, Gamepad2, Home, LayoutGrid, Radar, Trophy } from 'lucide-react';

const ITEMS = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/setups', label: 'Setups', icon: Cpu },
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/jogos', label: 'Jogos', icon: Gamepad2 },
  { to: '/radar', label: 'Radar', icon: Radar },
  { to: '/mural', label: 'Mural', icon: LayoutGrid },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Navegação inferior"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/90 backdrop-blur-xl border-t border-outline pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-6">
        {ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2.5 font-label text-[10px] transition-colors duration-state-change ${
                isActive ? 'text-primary' : 'text-on-surface-muted'
              }`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
