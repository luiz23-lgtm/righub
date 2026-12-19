import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Cpu, Gamepad2, Home, LayoutGrid, Megaphone, MessageCircle, Plus, Radar, Sparkles, Trophy } from 'lucide-react';
import { Brand } from './Brand';
import { Avatar } from '../ui/Avatar';
import { BellMenu } from '../ui/BellMenu';
import { RegisterModal } from '../RegisterModal';
import { useAuth } from '../../contexts/AuthContext';
import { useUnreadChat } from '../../hooks/useUnreadChat';
import { useUnreadNotices } from '../../hooks/useUnreadNotices';

const NAV = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/setups', label: 'Setups', icon: Cpu },
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/jogos', label: 'Jogos', icon: Gamepad2 },
  { to: '/radar', label: 'Radar', icon: Radar },
  { to: '/mural', label: 'Mural', icon: LayoutGrid },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/avisos', label: 'Avisos', icon: Megaphone },
  { to: '/extras', label: 'Extras', icon: Sparkles },
];

export function Navbar() {
  const { profile } = useAuth();
  const unreadChat = useUnreadChat();
  const unreadNotices = useUnreadNotices();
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
                `relative px-2.5 xl:px-3 py-2 font-label text-label-md xl:text-label-lg rounded-md transition-colors duration-state-change ${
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
                    {to === '/avisos' && unreadNotices > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-warning text-on-warning font-mono text-[10px] tabular-nums">
                        {unreadNotices > 9 ? '9+' : unreadNotices}
                      </span>
                    )}
                  </span>
                  {isActive && (
                    <span className="absolute left-2.5 xl:left-3 right-2.5 xl:right-3 bottom-0 h-0.5 rounded-full bg-primary" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/avisos"
            aria-label={unreadNotices > 0 ? `Avisos (${unreadNotices} novos)` : 'Avisos'}
            className="md:hidden btn-ghost !p-2 rounded-full relative"
          >
            <Megaphone size={18} />
            {unreadNotices > 0 && (
              <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-warning text-on-warning font-mono text-[10px] tabular-nums border border-surface">
                {unreadNotices > 9 ? '9+' : unreadNotices}
              </span>
            )}
          </Link>
          <BellMenu />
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
