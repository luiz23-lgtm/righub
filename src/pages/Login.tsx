import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, KeyRound } from 'lucide-react';
import { Brand } from '../components/layout/Brand';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { CLUB_PASSWORD } from '../config/app';

export function Login() {
  const { signIn, enterVisitor, profile, visiting } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { turbo, toggleTurbo } = useTheme();

  const [nick, setNick] = useState('');
  const [password, setPassword] = useState('');
  const [useClub, setUseClub] = useState(true);
  const [busy, setBusy] = useState(false);

  if (profile || visiting) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await signIn(nick, password, useClub);
      toast.success(`Bem-vindo de volta, ${p.nick}!`);
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui entrar.');
    } finally {
      setBusy(false);
    }
  };

  const handleVisitor = () => {
    enterVisitor();
    toast.info('Modo visitante ativado. Explora à vontade!');
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-[100dvh] righub-ambient flex flex-col justify-between px-gutter-lg py-gutter-xl">
      <div className="flex-1 flex items-center justify-center">
        <main className="w-full max-w-md glass rounded-lg p-8 flex flex-col gap-gutter-lg turbo-rgb">
          <header className="flex flex-col items-center text-center gap-gutter-sm">
            <Brand />
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-lg text-on-surface">Entrar na panela</h1>
              <p className="font-body text-body-md text-on-surface-secondary text-pretty">
                Clube fechado de PC, ranking e resenha. Só nick e senha, sem e-mail.
              </p>
            </div>
          </header>

          <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
            <label className="flex flex-col gap-1.5">
              <span className="label-text">Seu Nome / Nick</span>
              <input
                type="text"
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                placeholder="Ex: Tonik Strak"
                autoComplete="username"
                className="input"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="label-text">Senha</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="input"
              />
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={useClub}
                onChange={(e) => setUseClub(e.target.checked)}
                className="mt-0.5 rounded-sm bg-surface-elevated border-outline-strong text-primary focus:ring-primary focus:ring-offset-0"
              />
              <span className="font-body text-body-sm text-on-surface-secondary leading-snug">
                Entrar com senha da panela (primeiro acesso cria meu perfil automaticamente)
              </span>
            </label>

            <div className="rounded-md bg-surface-elevated border border-outline px-3.5 py-2.5 flex items-start gap-2">
              <KeyRound size={15} className="text-primary mt-0.5 shrink-0" />
              <span className="font-mono text-mono-sm text-on-surface-secondary">
                Senha da panela: <span className="text-on-surface">{CLUB_PASSWORD}</span>
              </span>
            </div>

            <div className="flex flex-col gap-gutter-sm pt-2">
              <button type="submit" disabled={busy} className="w-full btn-primary !py-2.5 !text-label-lg">
                {busy ? 'Entrando...' : 'Entrar'}
                {!busy && <ArrowRight size={18} />}
              </button>
              <button type="button" onClick={handleVisitor} className="w-full btn-ghost justify-center">
                <Eye size={16} />
                Só dar uma olhada (modo visitante)
              </button>
            </div>
          </form>
        </main>
      </div>

      <footer className="max-w-7xl w-full mx-auto flex items-center justify-between pt-gutter-lg text-on-surface-muted">
        <span className="font-mono text-mono-sm">RigHub • Clube privado da panela</span>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <span className="font-label text-label-sm text-on-surface-muted">Turbo RGB (+15% FPS)</span>
          <input type="checkbox" className="sr-only peer" checked={turbo} onChange={toggleTurbo} />
          <span className="w-8 h-4 rounded-full bg-surface-elevated border border-outline peer-checked:bg-primary-container peer-checked:border-primary relative transition-colors duration-state-change after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-2.5 after:h-2.5 after:rounded-full after:bg-on-surface-muted peer-checked:after:translate-x-4 peer-checked:after:bg-primary after:transition-transform after:duration-state-change" />
        </label>
      </footer>
    </div>
  );
}
