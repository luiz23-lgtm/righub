import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useAuthGuard } from '../hooks/useAuthGuard';
import type { ReactionTargetType } from '../types';

const EMOJIS = ['🔥', '💀', '🤡', '💰'];

interface ReactionsProps {
  targetType: ReactionTargetType;
  targetId: string;
  compact?: boolean;
}

export function Reactions({ targetType, targetId, compact = false }: ReactionsProps) {
  const { reactions, toggleReaction } = useData();
  const { profile } = useAuth();
  const guard = useAuthGuard();

  const forTarget = reactions.filter((r) => r.target_type === targetType && r.target_id === targetId);

  const handle = async (emoji: string) => {
    if (!guard('Entra pra reagir, guerreiro.')) return;
    if (!profile) return;
    await toggleReaction(targetType, targetId, profile.id, emoji);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {EMOJIS.map((emoji) => {
        const count = forTarget.filter((r) => r.emoji === emoji).length;
        const mine = profile ? forTarget.some((r) => r.emoji === emoji && r.user_id === profile.id) : false;
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => void handle(emoji)}
            className={`font-mono text-mono-sm px-2.5 py-1 rounded-full border transition-colors duration-state-change ${
              mine
                ? 'bg-primary-container/40 border-primary/50 text-on-surface'
                : 'bg-surface-elevated border-outline hover:border-outline-strong text-on-surface'
            }`}
            aria-pressed={mine}
          >
            {emoji} {count > 0 ? count : ''}
          </button>
        );
      })}
      {!compact && forTarget.length > 0 && (
        <span className="font-mono text-mono-sm text-on-surface-muted">
          {forTarget.length} reação{forTarget.length > 1 ? 's' : ''}
        </span>
      )}
    </div>
  );
}
