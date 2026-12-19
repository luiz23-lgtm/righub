/**
 * Comandos `/` do chat — parse 100% client-side.
 * O resultado é serializado com o prefixo seguro `::cmd::` + JSON validado.
 * Nunca renderizamos HTML bruto: o conteúdo continua sendo texto puro.
 */
import { CHAT_CMD_PREFIX, type ChatCommandKind, type ChatCommandPayload } from '../types/extras';

const VALID_KINDS: ChatCommandKind[] = ['dado', 'moeda', 'sortear', 'spoiler', 'enquete', 'vs'];

/** Dicas exibidas no autocomplete quando o usuário digita `/`. */
export const COMMAND_HINTS: { cmd: string; example: string; desc: string }[] = [
  { cmd: '/dado', example: '/dado 20', desc: 'Rola um dado' },
  { cmd: '/moeda', example: '/moeda', desc: 'Cara ou coroa' },
  { cmd: '/sortear', example: '/sortear a, b, c', desc: 'Sorteia uma opção' },
  { cmd: '/spoiler', example: '/spoiler texto', desc: 'Texto borrado' },
  { cmd: '/enquete', example: '/enquete pergunta | op1 | op2', desc: 'Card de enquete' },
  { cmd: '/vs', example: '/vs @nick', desc: 'Duelo 1v1 de setups' },
];

function clampSides(value: number): number {
  if (!Number.isFinite(value)) return 6;
  return Math.min(1000, Math.max(2, Math.floor(value)));
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Interpreta o texto digitado e devolve o payload do comando (ou `null` quando
 * não é um comando válido — nesse caso a mensagem é enviada como texto normal).
 */
export function parseCommandInput(raw: string): ChatCommandPayload | null {
  const value = raw.trim();
  if (!value.startsWith('/')) return null;
  const spaceIdx = value.indexOf(' ');
  const head = (spaceIdx === -1 ? value : value.slice(0, spaceIdx)).toLowerCase();
  const rest = spaceIdx === -1 ? '' : value.slice(spaceIdx + 1).trim();

  switch (head) {
    case '/dado': {
      const sides = clampSides(rest ? Number.parseInt(rest, 10) : 6);
      return { kind: 'dado', sides, result: 1 + Math.floor(Math.random() * sides) };
    }
    case '/moeda':
      return { kind: 'moeda', face: Math.random() < 0.5 ? 'Cara' : 'Coroa' };
    case '/sortear': {
      const options = rest.split(',').map((s) => s.trim()).filter(Boolean);
      if (options.length < 2) return null;
      return { kind: 'sortear', options, picked: pick(options) };
    }
    case '/spoiler': {
      if (!rest) return null;
      return { kind: 'spoiler', text: rest };
    }
    case '/enquete': {
      const parts = rest.split('|').map((s) => s.trim()).filter(Boolean);
      if (parts.length < 3) return null;
      const [question, ...options] = parts;
      return { kind: 'enquete', question, options };
    }
    case '/vs': {
      const target = rest.replace(/^@/, '').trim();
      if (!target) return null;
      return { kind: 'vs', target };
    }
    default:
      return null;
  }
}

/** Serializa o payload no conteúdo da mensagem (prefixo + JSON). */
export function serializeCommand(payload: ChatCommandPayload): string {
  return `${CHAT_CMD_PREFIX}${JSON.stringify(payload)}`;
}

/** Lê o conteúdo de uma mensagem e devolve o payload validado (ou `null`). */
export function parseCommandContent(content: string | null | undefined): ChatCommandPayload | null {
  if (!content || !content.startsWith(CHAT_CMD_PREFIX)) return null;
  try {
    const parsed = JSON.parse(content.slice(CHAT_CMD_PREFIX.length)) as ChatCommandPayload;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!VALID_KINDS.includes(parsed.kind)) return null;
    return parsed;
  } catch {
    return null;
  }
}
