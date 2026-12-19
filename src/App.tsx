import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { Brand } from './components/layout/Brand';
import { useAuth } from './contexts/AuthContext';
import { InstallPromptProvider } from './contexts/InstallPromptContext';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Setups } from './pages/Setups';
import { SetupForm } from './pages/SetupForm';
import { SetupDetail } from './pages/SetupDetail';
import { Ranking } from './pages/Ranking';
import { RadarPage } from './pages/Radar';
import { Mural } from './pages/Mural';
import { Jogos } from './pages/Jogos';
import { Chat } from './pages/Chat';
import { Avisos } from './pages/Avisos';
import { Extras } from './pages/Extras';
import { Wrapped } from './pages/Wrapped';
import { Perfil } from './pages/Perfil';
import { Baixar } from './pages/Baixar';

/** Bloqueia o app até o usuário entrar ou escolher o modo visitante. */
function RequireApp() {
  const { profile, loading, visiting } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[100dvh] righub-ambient flex flex-col items-center justify-center gap-4">
        <Brand />
        <span className="font-mono text-mono-sm text-on-surface-muted">carregando a garagem...</span>
      </div>
    );
  }

  if (!profile && !visiting) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export function App() {
  return (
    <InstallPromptProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/baixar" element={<Baixar />} />

        <Route element={<RequireApp />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/setups" element={<Setups />} />
            <Route path="/setups/new" element={<SetupForm />} />
            <Route path="/setups/:id" element={<SetupDetail />} />
            <Route path="/setups/:id/edit" element={<SetupForm />} />
            <Route path="/ranking" element={<Ranking />} />
            <Route path="/radar" element={<RadarPage />} />
            <Route path="/mural" element={<Mural />} />
            <Route path="/jogos" element={<Jogos />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/avisos" element={<Avisos />} />
            <Route path="/extras" element={<Extras />} />
            <Route path="/wrapped" element={<Wrapped />} />
            <Route path="/perfil" element={<Perfil />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </InstallPromptProvider>
  );
}
