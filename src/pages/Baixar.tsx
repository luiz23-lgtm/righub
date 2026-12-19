import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Apple,
  ArrowLeft,
  CheckCircle2,
  Download,
  Globe,
  Info,
  Monitor,
  Share2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { Brand } from '../components/layout/Brand';
import { useToast } from '../contexts/ToastContext';
import { useInstallPrompt, type Platform } from '../contexts/InstallPromptContext';

const APK_URL =
  (import.meta.env.VITE_DOWNLOAD_APK_URL ?? '').trim() ||
  'https://github.com/luiz23-lgtm/righub/releases/latest/download/RigHub.apk';
const EXE_URL =
  (import.meta.env.VITE_DOWNLOAD_EXE_URL ?? '').trim() ||
  'https://github.com/luiz23-lgtm/righub/releases/latest/download/RigHub-Windows.exe';

type ReleaseStatus = 'checking' | 'ok' | 'missing' | 'unknown';

/**
 * Checagem discreta do link de download: se o link responder 404, avisamos que
 * o instalador ainda está sendo gerado. Se a checagem for bloqueada por CORS
 * (comum no GitHub Releases), tratamos como "desconhecido" e não incomodamos.
 */
function useReleaseCheck(url: string): ReleaseStatus {
  const [status, setStatus] = useState<ReleaseStatus>('checking');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (!alive) return;
        setStatus(res.ok ? 'ok' : res.status === 404 ? 'missing' : 'unknown');
      } catch {
        if (alive) setStatus('unknown');
      }
    })();
    return () => {
      alive = false;
    };
  }, [url]);

  return status;
}

const PLATFORM_LABEL: Record<Platform, string> = {
  windows: 'Windows',
  android: 'Android',
  ios: 'iPhone / iPad',
  mac: 'macOS',
  linux: 'Linux',
  other: 'este dispositivo',
};

export function Baixar() {
  const { canPrompt, isIOS, installed, platform, promptInstall } = useInstallPrompt();
  const toast = useToast();
  const apkStatus = useReleaseCheck(APK_URL);
  const exeStatus = useReleaseCheck(EXE_URL);

  const quickInstall = async () => {
    if (canPrompt) {
      const ok = await promptInstall();
      toast[ok ? 'success' : 'info'](
        ok ? 'App instalado! Bora dominar a panela.' : 'Instalação cancelada.',
      );
      return;
    }
    if (isIOS) {
      toast.info('No iPhone: Compartilhar → Adicionar à Tela de Início.');
    } else {
      toast.info('Abre o menu do navegador e toca em "Instalar app".');
    }
  };

  return (
    <div className="min-h-[100dvh] righub-ambient flex flex-col px-gutter-md md:px-page-margin py-gutter-lg">
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between gap-gutter-md">
        <Link to="/" className="hover:text-primary transition-colors duration-state-change">
          <Brand />
        </Link>
        <Link to="/" className="btn-ghost">
          <ArrowLeft size={16} />
          Voltar
        </Link>
      </header>

      <main className="max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg pt-gutter-xl">
        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">Baixar o RigHub</h1>
          <p className="font-body text-body-md text-on-surface-secondary text-pretty">
            Instala o RigHub de verdade no celular e no PC. O app abre sempre a versão mais nova do
            site — então toda atualização chega sozinha, sem baixar de novo.
          </p>
        </div>

        {installed ? (
          <div className="rounded-md bg-success-container/60 border border-success/40 px-4 py-3 flex items-center gap-2.5">
            <CheckCircle2 size={18} className="text-success shrink-0" />
            <span className="font-label text-label-md text-on-success-container">
              RigHub já instalado neste dispositivo
            </span>
          </div>
        ) : (
          <div className="rounded-md bg-surface-elevated border border-outline px-4 py-3 flex items-center gap-2.5">
            <Info size={18} className="text-primary shrink-0" />
            <span className="font-body text-body-sm text-on-surface-secondary">
              Detectamos que você está em <span className="text-on-surface">{PLATFORM_LABEL[platform]}</span>.
              Recomendamos a opção marcada abaixo.
            </span>
          </div>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-start">
          {/* ===== Android / .apk ===== */}
          <PlatformCard
            icon={<Smartphone size={22} />}
            title="Android"
            subtitle="Celular e tablet"
            accent="primary"
            recommended={platform === 'android' && !installed}
          >
            <a href={APK_URL} className="w-full btn-primary !py-2.5 !text-label-lg" download>
              <Download size={18} />
              Baixar .apk
            </a>
            <button type="button" onClick={quickInstall} className="w-full btn-secondary justify-center">
              <Globe size={16} />
              Instalar rápido pelo navegador
            </button>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Se o Android avisar sobre <span className="text-on-surface">app desconhecido</span>, basta
              tocar em <span className="text-on-surface">“Instalar assim mesmo”</span>.
            </p>
            <ReleaseHint status={apkStatus} label="APK" />
          </PlatformCard>

          {/* ===== PC Windows / .exe ===== */}
          <PlatformCard
            icon={<Monitor size={22} />}
            title="PC (Windows)"
            subtitle="Windows 10 / 11"
            accent="secondary"
            recommended={(platform === 'windows' || platform === 'mac' || platform === 'linux') && !installed}
          >
            <a href={EXE_URL} className="w-full btn-primary !py-2.5 !text-label-lg" download>
              <Download size={18} />
              Baixar .exe
            </a>
            <button type="button" onClick={quickInstall} className="w-full btn-secondary justify-center">
              <Globe size={16} />
              Instalar como app pelo Chrome/Edge
            </button>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Se o SmartScreen aparecer, clica em <span className="text-on-surface">“Mais informações”</span> →{' '}
              <span className="text-on-surface">“Executar assim mesmo”</span>.
            </p>
            <ReleaseHint status={exeStatus} label="EXE" />
          </PlatformCard>

          {/* ===== iPhone / iOS ===== */}
          <PlatformCard
            icon={<Apple size={22} />}
            title="iPhone / iPad"
            subtitle="iOS e iPadOS"
            accent="warning"
            recommended={isIOS && !installed}
          >
            <div className="rounded-md bg-surface-elevated border border-outline px-3.5 py-3 flex flex-col gap-2">
              <span className="inline-flex items-center gap-2 font-label text-label-md text-on-surface">
                <Share2 size={16} className="text-primary" />
                Compartilhar → Adicionar à Tela de Início
              </span>
              <p className="font-body text-body-sm text-on-surface-secondary">
                A Apple não permite instalar <span className="text-on-surface">.apk</span>. No Safari, toca no ícone de
                <span className="text-on-surface"> Compartilhar</span> e depois em{' '}
                <span className="text-on-surface">“Adicionar à Tela de Início”</span> — pronto, vira um app.
              </p>
            </div>
            <button type="button" onClick={quickInstall} className="w-full btn-secondary justify-center">
              <Share2 size={16} />
              Mostrar como instalar
            </button>
          </PlatformCard>
        </section>

        <div className="rounded-lg glass p-gutter-lg flex items-start gap-3">
          <ShieldCheck size={20} className="text-success shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-on-surface">Sempre atualizado</span>
            <span className="font-body text-body-sm text-on-surface-secondary">
              Todos os apps abrem direto a versão de produção do RigHub. Você baixa o instalador uma única
              vez e as novidades aparecem automaticamente pra todo mundo.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}

interface PlatformCardProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'warning';
  recommended: boolean;
  children: React.ReactNode;
}

const ACCENT_RING: Record<PlatformCardProps['accent'], string> = {
  primary: 'border-primary/50',
  secondary: 'border-secondary/50',
  warning: 'border-warning/50',
};

const ACCENT_ICON: Record<PlatformCardProps['accent'], string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  warning: 'text-warning',
};

function PlatformCard({ icon, title, subtitle, accent, recommended, children }: PlatformCardProps) {
  return (
    <article
      className={`glass rounded-lg p-gutter-lg flex flex-col gap-gutter-md card-hover ${
        recommended ? ACCENT_RING[accent] : ''
      }`}
    >
      <header className="flex items-center gap-3">
        <span className={`w-10 h-10 rounded-md bg-surface-elevated border border-outline-strong flex items-center justify-center ${ACCENT_ICON[accent]}`}>
          {icon}
        </span>
        <div className="flex flex-col">
          <span className="font-title text-title-md text-on-surface">{title}</span>
          <span className="font-mono text-mono-sm text-on-surface-muted">{subtitle}</span>
        </div>
        {recommended && (
          <span className="ml-auto pill pill-active !px-2.5 !py-1 font-label text-label-sm">pra você</span>
        )}
      </header>
      <div className="flex flex-col gap-gutter-sm">{children}</div>
    </article>
  );
}

function ReleaseHint({ status, label }: { status: ReleaseStatus; label: string }) {
  if (status === 'ok' || status === 'checking' || status === 'unknown') return null;
  return (
    <p className="font-mono text-mono-sm text-on-surface-muted inline-flex items-center gap-1.5">
      <Info size={13} className="text-warning" />
      {label} ainda está sendo gerado. Tenta de novo em alguns minutos.
    </p>
  );
}
