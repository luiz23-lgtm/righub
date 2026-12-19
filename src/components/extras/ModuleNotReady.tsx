import { Database } from 'lucide-react';
import { MISSING_MODULE_MESSAGE } from '../../services/extrasService';

/**
 * Estado vazio elegante exibido quando a tabela nova ainda não existe no
 * Supabase (ou qualquer falha na chamada). Nunca quebra a tela.
 */
export function ModuleNotReady() {
  return (
    <div className="glass rounded-lg p-6 flex flex-col items-center text-center gap-2.5 border border-dashed border-outline-strong">
      <span className="w-12 h-12 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-warning">
        <Database size={22} />
      </span>
      <p className="font-body text-body-md text-on-surface-secondary max-w-md text-pretty">{MISSING_MODULE_MESSAGE}</p>
      <code className="font-mono text-mono-sm text-primary">supabase/schema_extras.sql</code>
    </div>
  );
}
