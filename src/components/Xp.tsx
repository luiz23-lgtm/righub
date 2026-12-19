import { Sparkles } from 'lucide-react';
import type { XpResult } from '../utils/xp';

/** Selo pequeno da patente (usado no SetupDetail). */
export function PatenteBadge({ result, className = '' }: { result: XpResult; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-elevated border border-outline text-on-surface-secondary font-label text-label-sm ${className}`}
      title={`${result.xp} XP`}
    >
      <span aria-hidden="true">{result.patente.emoji}</span>
      {result.patente.label}
    </span>
  );
}

/** Barra de progresso de XP da Bancada (usada no Perfil). */
export function XpBar({ result }: { result: XpResult }) {
  const pct = Math.round(result.progress * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface">
          <Sparkles size={14} className="text-primary" />
          {result.patente.emoji} {result.patente.label}
        </span>
        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{result.xp} XP</span>
      </div>
      <div className="h-2 rounded-full bg-surface-elevated border border-outline overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-all duration-state-change" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-mono-sm text-on-surface-muted">
        {result.next
          ? `Faltam ${Math.max(0, (result.nextAt ?? 0) - result.xp)} XP pra ${result.next.emoji} ${result.next.label}`
          : 'Patente máxima alcançada! 👑'}
      </span>
    </div>
  );
}
