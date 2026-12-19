import { initials } from '../../utils/formatters';

interface AvatarProps {
  nick: string | null | undefined;
  url?: string | null;
  size?: number;
  className?: string;
  ring?: boolean;
}

/** Avatar com fallback estilizado (iniciais) — nunca mostra imagem quebrada. */
export function Avatar({ nick, url, size = 36, className = '', ring = false }: AvatarProps) {
  const style = { width: size, height: size };
  if (url) {
    return (
      <img
        src={url}
        alt={nick ?? 'Membro'}
        style={style}
        className={`rounded-full object-cover border ${ring ? 'border-primary' : 'border-outline'} shrink-0 ${className}`}
        loading="lazy"
      />
    );
  }
  return (
    <span
      style={{ ...style, fontSize: Math.max(11, size * 0.36) }}
      className={`rounded-full bg-surface-elevated border ${
        ring ? 'border-primary' : 'border-outline'
      } flex items-center justify-center font-label text-on-surface-secondary shrink-0 ${className}`}
      aria-hidden="true"
    >
      {initials(nick)}
    </span>
  );
}
