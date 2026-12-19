import { Star } from 'lucide-react';

interface StarsProps {
  value: number | null | undefined;
  size?: number;
  onChange?: (value: number) => void;
  className?: string;
}

/** Exibição (e edição opcional) de nota de 1 a 5 estrelas. */
export function Stars({ value, size = 14, onChange, className = '' }: StarsProps) {
  const rating = value ?? 0;
  const interactive = Boolean(onChange);
  return (
    <div className={`inline-flex items-center gap-0.5 ${className}`} role={interactive ? 'radiogroup' : undefined}>
      {Array.from({ length: 5 }).map((_, i) => {
        const filled = i < rating;
        const star = (
          <Star
            size={size}
            className={filled ? 'text-warning' : 'text-on-surface-muted'}
            fill={filled ? 'currentColor' : 'none'}
          />
        );
        if (!interactive) {
          return (
            <span key={i} aria-hidden="true">
              {star}
            </span>
          );
        }
        return (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1} estrela${i > 0 ? 's' : ''}`}
            onClick={() => onChange?.(i + 1)}
            className="transition-transform duration-state-change hover:scale-110"
          >
            {star}
          </button>
        );
      })}
    </div>
  );
}
