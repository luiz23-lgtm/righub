import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="fixed bottom-20 md:bottom-6 right-0 md:right-6 left-0 md:left-auto z-[60] flex flex-col items-center md:items-end gap-2 px-4 md:px-0 pointer-events-none">
      {toasts.map((t) => {
        const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? XCircle : Info;
        const color =
          t.kind === 'success' ? 'text-success' : t.kind === 'error' ? 'text-danger' : 'text-primary';
        return (
          <button
            type="button"
            key={t.id}
            onClick={() => dismiss(t.id)}
            className="pointer-events-auto w-full max-w-sm glass rounded-md px-4 py-3 flex items-start gap-2.5 text-left animate-fade-up shadow-xl"
          >
            <Icon size={18} className={`mt-0.5 shrink-0 ${color}`} />
            <span className="font-body text-body-sm text-on-surface">{t.message}</span>
          </button>
        );
      })}
    </div>
  );
}
