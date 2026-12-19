import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="glass rounded-lg p-10 flex flex-col items-center text-center gap-3">
      {icon && (
        <span className="w-14 h-14 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-primary">
          {icon}
        </span>
      )}
      <h3 className="font-headline text-title-lg text-on-surface">{title}</h3>
      {description && (
        <p className="font-body text-body-md text-on-surface-secondary max-w-md text-pretty">{description}</p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
