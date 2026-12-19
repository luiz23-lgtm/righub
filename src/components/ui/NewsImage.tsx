import { useState } from 'react';

interface NewsImageProps {
  src?: string | null;
  className?: string;
}

/**
 * Imagem de capa de notícia com fallback elegante: se a URL externa quebrar
 * (onError) ou não existir, não renderiza nada (a notícia continua bonita só
 * com texto).
 */
export function NewsImage({ src, className }: NewsImageProps) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
