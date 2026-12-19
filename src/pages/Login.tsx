import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Download, Eye, EyeOff, KeyRound, LogIn, Sparkles } from 'lucide-react';
import { Brand } from '../components/layout/Brand';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { CLUB_PASSWORD } from '../config/app';

type Tab = 'signin' | 'signup';

export function Login() {
  const { signIn, signUp, enterVisitor, profile, visiting, isDemo } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { turbo, toggleTurbo } = useTheme();

  const [tab, setTab] = useState<Tab>('signin');
  const [busy, setBusy] = useState(false);

  // Entrar
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Criar conta
  const [nick, setNick] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [clubCode, setClubCode] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showClubCode, setShowClubCode] = useState(false);

  if (profile || visiting) {
    return <Navigate to="/" replace />;
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await signIn(email, password);
      toast.success(`Bem-vindo de volta, ${p.nick}!`);
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui entrar.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await signUp(nick, newEmail, newPassword, clubCode);
      toast.success(`Conta criada, ${p.nick}! Bem-vindo à panela.`);
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui criar a conta.');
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
              <h1 className="font-headline text-headline-lg text-on-surface">
                {tab === 'signin' ? 'Entrar na panela' : 'Criar minha conta'}
              </h1>
              <p className="font-body text-body-md text-on-surface-secondary text-pretty">
                Clube fechado de PC, ranking e resenha. Entra com teu e-mail e uma senha só tua.
              </p>
            </div>
          </header>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-surface-elevated border border-outline">
            <button
              type="button"
              onClick={() => setTab('signin')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                tab === 'signin' ? 'bg-primary-container/50 text-on-surface border border-primary/40' : 'text-on-surface-secondary hover:text-on-surface'
              }`}
            >
              <LogIn size={15} />
              Entrar
            </button>
            <button
              type="button"
              onClick={() => setTab('signup')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                tab === 'signup' ? 'bg-primary-container/50 text-on-surface border border-primary/40' : 'text-on-surface-secondary hover:text-on-surface'
              }`}
            >
              <Sparkles size={15} />
              Criar conta
            </button>
          </div>

          {tab === 'signin' ? (
            <form className="flex flex-col gap-gutter-md" onSubmit={handleSignIn}>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">E-mail</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@gmail.com"
                  autoComplete="email"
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

              {isDemo && (
                <div className="rounded-md bg-surface-elevated border border-outline px-3.5 py-2.5 flex items-start gap-2">
                  <KeyRound size={15} className="text-primary mt-0.5 shrink-0" />
                  <span className="font-mono text-mono-sm text-on-surface-secondary">
                    Modo Demo: usa a senha da panela <span className="text-on-surface">{CLUB_PASSWORD}</span> (qualquer e-mail serve).
                  </span>
                </div>
              )}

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
          ) : (
            <form className="flex flex-col gap-gutter-md" onSubmit={handleSignUp}>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">Nick (nome exibido)</span>
                <input
                  type="text"
                  value={nick}
                  onChange={(e) => setNick(e.target.value)}
                  placeholder="Ex: Tonik Strak"
                  autoComplete="nickname"
                  className="input"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="label-text">E-mail</span>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="voce@gmail.com"
                  autoComplete="email"
                  className="input"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="label-text">Senha</span>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="mínimo 6 caracteres"
                    autoComplete="new-password"
                    className="input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 btn-ghost !p-1.5 rounded-sm"
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="label-text">Senha da panela</span>
                <div className="relative">
                  <input
                    type={showClubCode ? 'text' : 'password'}
                    value={clubCode}
                    onChange={(e) => setClubCode(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="off"
                    className="input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowClubCode((v) => !v)}
                    aria-label={showClubCode ? 'Ocultar senha da panela' : 'Mostrar senha da panela'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 btn-ghost !p-1.5 rounded-sm"
                  >
                    {showClubCode ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-muted">Peça a senha da panela pro grupo</span>
              </label>

              <div className="flex flex-col gap-gutter-sm pt-2">
                <button type="submit" disabled={busy} className="w-full btn-primary !py-2.5 !text-label-lg">
                  {busy ? 'Criando conta...' : 'Criar conta e entrar'}
                  {!busy && <ArrowRight size={18} />}
                </button>
                <button type="button" onClick={handleVisitor} className="w-full btn-ghost justify-center">
                  <Eye size={16} />
                  Só dar uma olhada (modo visitante)
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      <footer className="max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-lg text-on-surface-muted">
        <Link
          to="/baixar"
          className="font-label text-label-sm text-primary hover:underline inline-flex items-center gap-1.5"
        >
          <Download size={14} />
          Baixar o app (celular e PC)
        </Link>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <span className="font-label text-label-sm text-on-surface-muted">Turbo RGB (+15% FPS)</span>
          <input type="checkbox" className="sr-only peer" checked={turbo} onChange={toggleTurbo} />
          <span className="w-8 h-4 rounded-full bg-surface-elevated border border-outline peer-checked:bg-primary-container peer-checked:border-primary relative transition-colors duration-state-change after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-2.5 after:h-2.5 after:rounded-full after:bg-on-surface-muted peer-checked:after:translate-x-4 peer-checked:bg-primary after:transition-transform after:duration-state-change" />
        </label>
      </footer>
    </div>
  );
}
