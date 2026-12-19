import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Dices, Eye, EyeOff, Swords, Target, Vote } from 'lucide-react';
import type { ChatCommandPayload } from '../../types/extras';

/**
 * Renderiza uma mensagem que contém um comando do chat.
 * Recebe o payload já validado (JSON) — nunca usa HTML bruto.
 */
export function CommandMessage({
  payload,
  onEnqueteVote,
}: {
  payload: ChatCommandPayload;
  onEnqueteVote?: (option: string) => void;
}) {
  const [revealed, setRevealed] = useState(false);

  if (payload.kind === 'dado') {
    return (
      <div className="flex items-center gap-3 min-w-[180px]">
        <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-primary shrink-0">
          <Dices size={20} />
        </span>
        <div className="flex flex-col">
          <span className="font-mono text-mono-sm text-on-surface-muted">d{payload.sides ?? 6}</span>
          <span className="font-headline text-headline-md text-primary tabular-nums">{payload.result}</span>
        </div>
      </div>
    );
  }

  if (payload.kind === 'moeda') {
    return (
      <div className="flex items-center gap-3 min-w-[160px]">
        <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-warning shrink-0">
          <Coins size={20} />
        </span>
        <div className="flex flex-col">
          <span className="font-mono text-mono-sm text-on-surface-muted">Cara ou Coroa</span>
          <span className="font-headline text-title-lg text-warning">{payload.face}</span>
        </div>
      </div>
    );
  }

  if (payload.kind === 'sortear') {
    return (
      <div className="flex flex-col gap-2 min-w-[180px]">
        <span className="flex items-center gap-1.5 font-label text-label-sm text-on-surface-muted">
          <Target size={14} className="text-success" /> Sorteio
        </span>
        <span className="font-title text-title-md text-success">{payload.picked}</span>
        <div className="flex flex-wrap gap-1">
          {(payload.options ?? []).map((opt) => (
            <span
              key={opt}
              className={`px-2 py-0.5 rounded-full border font-label text-label-sm ${
                opt === payload.picked ? 'border-success text-success' : 'border-outline text-on-surface-secondary'
              }`}
            >
              {opt}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (payload.kind === 'spoiler') {
    return (
      <div className="flex flex-col gap-1.5 min-w-[160px]">
        <span className="flex items-center gap-1.5 font-label text-label-sm text-on-surface-muted">
          <EyeOff size={14} className="text-secondary" /> Spoiler
        </span>
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className={`text-left font-body text-body-md rounded-md px-2 py-1 border transition-colors duration-state-change ${
            revealed ? 'border-outline text-on-surface' : 'border-secondary/40 text-transparent bg-secondary/20 select-none'
          }`}
          aria-label={revealed ? 'Esconder spoiler' : 'Revelar spoiler'}
        >
          <span className={revealed ? '' : 'blur-sm'}>{payload.text}</span>
          <span className="ml-1.5 inline-flex items-center gap-1 font-mono text-[10px] text-secondary not-italic">
            {revealed ? <EyeOff size={11} /> : <Eye size={11} />}
            {revealed ? 'esconder' : 'revelar'}
          </span>
        </button>
      </div>
    );
  }

  if (payload.kind === 'enquete') {
    return (
      <div className="flex flex-col gap-2 min-w-[200px]">
        <span className="flex items-center gap-1.5 font-label text-label-sm text-primary">
          <Vote size={14} /> Enquete
        </span>
        <span className="font-title text-title-md text-on-surface">{payload.question}</span>
        <div className="flex flex-col gap-1.5">
          {(payload.options ?? []).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onEnqueteVote?.(opt)}
              className="text-left rounded-md border border-outline bg-surface-elevated/70 hover:border-primary px-3 py-1.5 font-body text-body-sm text-on-surface transition-colors duration-state-change"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // kind === 'vs'
  return (
    <div className="flex flex-col gap-2 min-w-[200px]">
      <span className="flex items-center gap-1.5 font-label text-label-sm text-danger">
        <Swords size={14} /> Duelo 1v1
      </span>
      <span className="font-title text-title-md text-on-surface">
        Eu <span className="text-on-surface-muted">vs</span> @{payload.target}
      </span>
      <Link
        to="/setups"
        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-danger/15 border border-danger/40 font-label text-label-md text-danger hover:bg-danger/25 transition-colors duration-state-change"
      >
        <Swords size={14} /> Ver setups
      </Link>
    </div>
  );
}
