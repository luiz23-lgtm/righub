import { Download, Share2 } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { useInstallPrompt } from '../contexts/InstallPromptContext';

/** Botão discreto "Instalar app" (PWA). No iOS mostra a dica de Compartilhar. */
export function InstallAppButton() {
  const { canPrompt, isIOS, installed, promptInstall } = useInstallPrompt();
  const toast = useToast();

  if (installed) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        if (canPrompt) {
          const ok = await promptInstall();
          if (ok) toast.success('App instalado! Bora dominar a panela.');
          return;
        }
        if (isIOS) {
          toast.info('No iPhone: toca em Compartilhar → Adicionar à Tela de Início.');
        } else {
          toast.info('Abre o menu do navegador e toca em "Instalar app" / "Adicionar à tela inicial".');
        }
      }}
      className="btn-secondary"
    >
      {isIOS && !canPrompt ? <Share2 size={16} /> : <Download size={16} />}
      Instalar app
    </button>
  );
}
