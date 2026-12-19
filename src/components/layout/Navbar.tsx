import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Cpu, Gamepad2, Home, LayoutGrid, MessageCircle, Plus, Radar, Trophy } from 'lucide-react';
import { Brand } from './Brand';
import { Avatar } from '../ui/Avatar';
import { RegisterModal } from '../RegisterModal';
import { useAuth } from '../../contexts/AuthContext';
import { useUnreadChat } from '../../hooks/useUnreadChat';

const NAV = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/setups', label: 'Setups', icon: Cpu },
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/jogos', label: 'Jogos', icon: Gamepad2 },
  { to: '/radar', label: 'Radar', icon: Radar },
  { to: '/mural', label: 'Mural', icon: LayoutGrid },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
];

export function Navbar() {
  const { profile } = useAuth();
  const unreadChat = useUnreadChat();
  const navigate = useNavigate();
  const [registerOpen, setRegisterOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-surface/80 backdrop-blur-xl border-b border-outline">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
        <Link to="/" className="hover:text-primary transition-colors duration-state-change">
          <Brand />
        </Link>

        <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-0.5">
          {NAV.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `relative px-3 py-2 font-label text-label-lg rounded-md transition-colors duration-state-change ${
                  isActive ? 'text-on-surface' : 'text-on-surface-secondary hover:text-on-surface'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    {label}
                    {to === '/chat' && unreadChat > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-danger text-on-danger font-mono text-[10px] tabular-nums">
                        {unreadChat > 9 ? '9+' : unreadChat}
                      </span>
                    )}
                  </span>
                  {isActive && (
                    <span className="absolute left-3 right-3 bottom-0 h-0.5 rounded-full bg-primary" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setRegisterOpen(true)} className="btn-primary">
            <Plus size={16} />
            <span className="hidden sm:inline">Registrar</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(profile ? '/perfil' : '/login')}
            aria-label={profile ? 'Meu perfil' : 'Entrar'}
            className="rounded-full"
          >
            <Avatar nick={profile?.nick ?? '?'} url={profile?.avatar_url} size={36} ring={Boolean(profile)} />
          </button>
        </div>
      </div>
      <RegisterModal open={registerOpen} onClose={() => setRegisterOpen(false)} />
    </header>
  );
}
