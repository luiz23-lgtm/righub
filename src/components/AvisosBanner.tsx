import { Link } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { categoryMeta, isNoticeActive } from '../utils/notices';

/** Faixa compacta na Home com os 1–2 avisos ativos mais recentes. */
export function AvisosBanner({ className = '' }: { className?: string }) {
  const { notices, profileById } = useData();
  const active = notices.filter((n) => isNoticeActive(n)).slice(0, 2);

  if (active.length === 0) return null;

  return (
    <Link to="/avisos" className={`glass card-hover rounded-lg p-3.5 flex flex-col gap-2 turbo-rgb ${className}`}>
      <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface">
        <Megaphone size={15} className="text-warning" />
        Avisos da panela
      </span>
      <ul className="flex flex-col gap-1.5">
        {active.map((n) => {
          const meta = categoryMeta(n.category);
          const p = profileById(n.user_id);
          return (
            <li key={n.id} className="flex items-center gap-2 min-w-0">
              <span className="shrink-0" aria-hidden="true">
                {meta.emoji}
              </span>
              <span className="font-body text-body-sm text-on-surface-secondary truncate">
                <strong className="font-semibold text-on-surface">{p?.nick ?? 'Alguém'}:</strong> {n.content}
              </span>
            </li>
          );
        })}
      </ul>
      <span className="font-mono text-mono-sm text-primary">ver todos →</span>
    </Link>
  );
}
