import { Boxes } from 'lucide-react';
import { APP_NAME } from '../../config/app';

/** Logo/brand do RigHub (ícone "cubo" + nome). */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-on-surface">
      <span className="w-8 h-8 rounded-md bg-surface-elevated border border-outline-strong flex items-center justify-center text-primary">
        <Boxes size={18} />
      </span>
      {!compact && <span className="font-title text-title-md tracking-tight">{APP_NAME}</span>}
    </span>
  );
}
