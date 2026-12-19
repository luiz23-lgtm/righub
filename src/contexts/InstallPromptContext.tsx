import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type Platform = 'windows' | 'android' | 'ios' | 'mac' | 'linux' | 'other';

interface InstallPromptValue {
  /** true quando o navegador entregou o evento e dá pra abrir a janela nativa. */
  canPrompt: boolean;
  /** true em iPhone/iPad (Safari não expõe beforeinstallprompt). */
  isIOS: boolean;
  /** true quando o app já está rodando instalado (standalone). */
  installed: boolean;
  /** Plataforma detectada pelo user-agent. */
  platform: Platform;
  /** Abre a janela nativa de instalação. Retorna true se o usuário aceitou. */
  promptInstall: () => Promise<boolean>;
}

const InstallPromptContext = createContext<InstallPromptValue | null>(null);

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  const touch = navigator.maxTouchPoints > 1;
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touch)) return 'ios';
  if (/windows/i.test(ua)) return 'windows';
  if (/macintosh|mac os x/i.test(ua)) return 'mac';
  if (/linux/i.test(ua)) return 'linux';
  return 'other';
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const media = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
    const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    return media || iosStandalone;
  } catch {
    return false;
  }
}

/**
 * Provider global (montado na raiz do App) que captura o `beforeinstallprompt`
 * assim que o site abre — evitando perder o evento ao trocar de rota — e detecta
 * `appinstalled` / modo `standalone`. Qualquer tela consome via `useInstallPrompt`.
 */
export function InstallPromptProvider({ children }: { children: ReactNode }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(detectStandalone);
  const platform = useMemo<Platform>(detectPlatform, []);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferred) return false;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    setDeferred(null);
    return choice.outcome === 'accepted';
  }, [deferred]);

  const value = useMemo<InstallPromptValue>(
    () => ({
      canPrompt: Boolean(deferred),
      isIOS: platform === 'ios',
      installed,
      platform,
      promptInstall,
    }),
    [deferred, installed, platform, promptInstall],
  );

  return <InstallPromptContext.Provider value={value}>{children}</InstallPromptContext.Provider>;
}

export function useInstallPrompt(): InstallPromptValue {
  const ctx = useContext(InstallPromptContext);
  if (!ctx) throw new Error('useInstallPrompt precisa do <InstallPromptProvider> na raiz do App.');
  return ctx;
}
