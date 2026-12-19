import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  filters?: ReactNode;
  actions?: ReactNode;
}

/** Cabeçalho padrão das abas: título + filtros em pílula + ações. */
export function PageHeader({ title, subtitle, filters, actions }: PageHeaderProps) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-gutter-md">
      <div className="flex flex-wrap items-center gap-gutter-lg gap-y-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">{title}</h1>
          {subtitle && <p className="font-body text-body-md text-on-surface-secondary">{subtitle}</p>}
        </div>
        {filters}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </section>
  );
}
