import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
}

export function Modal({ open, onClose, title, children, footer, maxWidth = 'max-w-lg' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute inset-0 bg-surface/80 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative w-full ${maxWidth} max-h-[92dvh] overflow-y-auto rounded-t-xl sm:rounded-lg glass shadow-2xl animate-fade-up`}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 py-4 border-b border-outline bg-surface-card/95 backdrop-blur-xl">
          <h2 className="font-headline text-title-lg text-on-surface">{title}</h2>
          <button type="button" onClick={onClose} className="btn-ghost !p-2 rounded-full" aria-label="Fechar">
            <X size={18} />
          </button>
        </header>
        <div className="p-5">{children}</div>
        {footer && <div className="sticky bottom-0 px-5 py-4 border-t border-outline bg-surface-card/95 backdrop-blur-xl">{footer}</div>}
      </div>
    </div>
  );
}
