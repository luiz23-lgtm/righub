import { useState } from 'react';
import { Check, Copy, Gamepad2, Pencil, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import type { GameIds } from '../types';

const FIELDS: { key: keyof GameIds; label: string; placeholder: string }[] = [
  { key: 'steam', label: 'Steam', placeholder: 'steamcommunity.com/id/teunick' },
  { key: 'discord', label: 'Discord', placeholder: 'teunick' },
  { key: 'epic', label: 'Epic', placeholder: 'nick na Epic' },
  { key: 'riot', label: 'Riot', placeholder: 'Nick#TAG' },
  { key: 'psn', label: 'PSN', placeholder: 'PSN ID' },
];

/** Copia texto para a área de transferência com fallback pra navegadores antigos. */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // tenta o fallback abaixo
  }
  try {
    const el = document.createElement('textarea');
    el.value = value;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/** Chips com os IDs de jogos preenchidos + copiar em 1 clique. Esconde os vazios. */
export function GameIdChips({
  ids,
  className = '',
}: {
  ids: GameIds | null | undefined;
  className?: string;
}) {
  const toast = useToast();
  const [copied, setCopied] = useState<string | null>(null);
  const filled = FIELDS.filter((f) => String(ids?.[f.key] ?? '').trim());

  if (filled.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {filled.map((f) => {
        const value = String(ids?.[f.key] ?? '');
        return (
          <button
            key={f.key}
            type="button"
            title={`Copiar ${f.label}`}
            onClick={async () => {
              const ok = await copyText(value);
              if (ok) {
                setCopied(f.key);
                toast.success('Copiado!');
                window.setTimeout(() => setCopied((c) => (c === f.key ? null : c)), 1500);
              } else {
                toast.error('Não consegui copiar. Copia na mão aí 😅');
              }
            }}
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-elevated border border-outline text-on-surface-secondary font-label text-label-sm hover:border-primary hover:text-primary transition-colors duration-state-change"
          >
            <span className="font-mono text-[10px] uppercase text-on-surface-muted">{f.label}</span>
            <span className="max-w-[150px] truncate">{value}</span>
            {copied === f.key ? <Check size={12} className="text-success" /> : <Copy size={12} />}
          </button>
        );
      })}
    </div>
  );
}

/** Formulário self-service dos IDs de jogos (usa o usuário logado do AuthContext). */
export function GameIdsEditor({ ids }: { ids: GameIds | null }) {
  const { setGameIds } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>(() => ({
    steam: ids?.steam ?? '',
    discord: ids?.discord ?? '',
    epic: ids?.epic ?? '',
    riot: ids?.riot ?? '',
    psn: ids?.psn ?? '',
  }));

  const hasAny = FIELDS.some((f) => String(ids?.[f.key] ?? '').trim());

  const save = async () => {
    setSaving(true);
    try {
      const clean: GameIds = {};
      for (const f of FIELDS) {
        const v = draft[f.key]?.trim();
        if (v) clean[f.key] = v;
      }
      await setGameIds(Object.keys(clean).length > 0 ? clean : null);
      toast.success('IDs salvos! Bora jogar junto.');
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <GameIdChips ids={ids} />
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:underline"
        >
          <Pencil size={13} />
          {hasAny ? 'Editar IDs de jogos' : 'Adicionar meus IDs de jogos'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md bg-surface-elevated border border-outline p-4">
      <div className="flex items-center gap-2">
        <Gamepad2 size={16} className="text-primary" />
        <span className="font-label text-label-md text-on-surface">Meus IDs de jogos</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1.5">
            <span className="label-text">{f.label}</span>
            <input
              value={draft[f.key] ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
              className="input"
              placeholder={f.placeholder}
            />
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={saving} className="btn-primary">
          <Check size={16} />
          Salvar
        </button>
        <button type="button" onClick={() => setEditing(false)} className="btn-secondary">
          <X size={16} />
          Cancelar
        </button>
      </div>
    </div>
  );
}
