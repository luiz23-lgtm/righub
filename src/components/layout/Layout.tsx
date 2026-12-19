import { Link, Outlet, useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Navbar } from './Navbar';
import { BottomNav } from './BottomNav';
import { SoundboardListener } from '../extras/SoundboardListener';
import { useTheme } from '../../contexts/ThemeContext';
import { useUnreadChat } from '../../hooks/useUnreadChat';

export function Layout() {
  const { turbo, toggleTurbo } = useTheme();
  const location = useLocation();
  const unreadChat = useUnreadChat();
  const hideChatFab = location.pathname === '/chat';

  return (
    <div className="min-h-[100dvh] righub-ambient flex flex-col justify-between">
      <SoundboardListener />
      <div>
        <Navbar />
        <main className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl flex flex-col gap-gutter-lg pb-24 md:pb-gutter-xl">
          <Outlet />
        </main>
      </div>

      <footer className="max-w-7xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-lg border-t border-outline flex flex-wrap items-center justify-between gap-3 text-on-surface-muted mb-16 md:mb-0">
        <span className="font-mono text-mono-sm">
          RigHub • <Link to="/" className="hover:text-on-surface">Clube privado da panela</Link>
        </span>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <span className="font-label text-label-sm text-on-surface-muted">Turbo RGB (+15% FPS)</span>
          <input type="checkbox" className="sr-only peer" checked={turbo} onChange={toggleTurbo} />
          <span className="w-8 h-4 rounded-full bg-surface-elevated border border-outline peer-checked:bg-primary-container peer-checked:border-primary relative transition-colors duration-state-change after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-2.5 after:h-2.5 after:rounded-full after:bg-on-surface-muted peer-checked:after:translate-x-4 peer-checked:after:bg-primary after:transition-transform after:duration-state-change" />
        </label>
      </footer>

      {/* Atalho flutuante de Chat (mobile) — mantém a bottom bar com 6 abas legíveis. */}
      {!hideChatFab && (
        <Link
          to="/chat"
          aria-label={unreadChat > 0 ? `Chat da Tropa (${unreadChat} novas)` : 'Chat da Tropa'}
          className="md:hidden fixed right-4 z-40 inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary text-on-primary shadow-lg shadow-primary/20 border border-primary/40 active:scale-95 transition-transform duration-state-change"
          style={{ bottom: 'calc(4.75rem + env(safe-area-inset-bottom))' }}
        >
          <MessageCircle size={22} />
          {unreadChat > 0 && (
            <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-on-danger font-mono text-[10px] tabular-nums border border-surface">
              {unreadChat > 9 ? '9+' : unreadChat}
            </span>
          )}
        </Link>
      )}

      <BottomNav />
    </div>
  );
}
