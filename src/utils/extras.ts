/**
 * Helpers do pacote "Extras da Tropa".
 * Tudo puro/nativo: sem dependências novas.
 */
import type { ServerStatus } from '../types/extras';

/** Aceita apenas URLs `http(s)` — bloqueia `javascript:`, `data:` etc. */
export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const value = url.trim();
  return /^https?:\/\//i.test(value);
}

/** Normaliza uma URL externa: retorna `null` quando não é `http(s)`. */
export function sanitizeUrl(url: string | null | undefined): string | null {
  const value = (url ?? '').trim();
  return isSafeUrl(value) ? value : null;
}

/** Chave da semana ISO no formato `2026-W51`. */
export function isoWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Rótulo amigável da semana (`Semana 51 de 2026`). */
export function weekKeyLabel(weekKey: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!match) return weekKey;
  return `Semana ${Number(match[2])} de ${match[1]}`;
}

/** Frases clássicas da tropa usadas na cartela do Bingo. */
export const BINGO_PHRASES: string[] = [
  'Tela azul',
  'Só mais uma partida',
  'Crash no meio da call',
  'Ficou sem mic',
  'Reclamou do ping',
  'Lagou geral',
  'Pediu print do placar',
  'Falou "vou dormir" e voltou',
  'Baixou jogo de 100 GB',
  'Esqueceu de mutar',
  'Caiu a internet',
  'Comprou peça nova',
  'Trocou de main',
  'Fez rage quit',
  'Ficou AFK no spawn',
  'Chamou pra jogar às 2h',
  'Falou de promoção',
  'Perdeu o round sozinho',
  'Corrigiu o setup',
  'Mandou print no chat',
  'Alguém sumiu no meio',
  'Jogo em promoção na Steam',
  'Falou que ia formatar o PC',
  'Reclamou da GPU',
];

/** Metadados visuais dos status de servidor. */
export const SERVER_STATUS_META: Record<ServerStatus, { label: string; className: string; dot: string }> = {
  online: { label: 'Online', className: 'text-success', dot: 'bg-success' },
  manutencao: { label: 'Manutenção', className: 'text-warning', dot: 'bg-warning' },
  mod_novo: { label: 'Mod novo', className: 'text-secondary', dot: 'bg-secondary' },
};

/** Formata RigCoins com separador de milhar. */
export function formatCoins(value: number): string {
  return `${Math.round(value).toLocaleString('pt-BR')} RC`;
}

/** Item do checklist "Formatei / PC Novo". */
export interface ChecklistStage {
  id: string;
  label: string;
  items: string[];
}

/** Etapas do checklist pós-formatação / PC novo. */
export const CHECKLIST_STAGES: ChecklistStage[] = [
  { id: 'bios', label: 'BIOS / XMP / EXPO', items: ['Entrar na BIOS', 'Ativar XMP/EXPO (memória na frequência certa)', 'Conferir boot order', 'Atualizar BIOS (se necessário)'] },
  { id: 'drivers', label: 'Drivers', items: ['Chipset', 'GPU (driver limpo)', 'Rede/Audio', 'Firmware da placa'] },
  { id: 'windows', label: 'Windows / Energia', items: ['Instalar Windows + ativação', 'Plano de energia Alto desempenho', 'Atualizações do sistema', 'Desativar apps de inicialização pesados'] },
  { id: 'apps', label: 'Apps essenciais', items: ['Navegador', 'Discord', 'Launchers de jogos', 'Backup/antivírus'] },
  { id: 'hz', label: 'Monitor', items: ['Conferir Hz do monitor nas configurações', 'Escala/Resolução correta', 'HDR conforme o painel'] },
  { id: 'stress', label: 'Teste de estresse', items: ['Teste de CPU (cinebench/OCCT)', 'Teste de GPU (Furmark/OCCT)', 'Monitorar temperaturas', 'Conferir estabilidade geral'] },
];

/** Lê a imagem de um File via `<img>` (para desenhar no canvas). */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não consegui ler a imagem.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao processar a imagem.'))),
      type,
      quality,
    );
  });
}

/**
 * Recorta a imagem em quadrado, redimensiona para <= 256px e exporta `.webp`
 * com no máximo 100 KB (baixando a qualidade quando necessário).
 */
export async function makeStickerFile(file: File): Promise<File> {
  const img = await loadImage(file);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Seu navegador não suporta o processamento da figurinha.');
  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = ((img.naturalWidth || img.width) - side) / 2;
  const sy = ((img.naturalHeight || img.height) - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

  const MAX_BYTES = 100 * 1024;
  let quality = 0.9;
  let blob = await canvasToBlob(canvas, 'image/webp', quality);
  while (blob.size > MAX_BYTES && quality > 0.3) {
    quality -= 0.15;
    blob = await canvasToBlob(canvas, 'image/webp', quality);
  }
  if (blob.size > MAX_BYTES) {
    throw new Error('Essa figurinha ficou pesada demais (> 100 KB). Tenta uma imagem menor.');
  }
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_') || 'sticker';
  return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
}

/** Valida tamanho de upload client-side (100 KB). */
export function isWithinUploadLimit(file: File, maxBytes = 100 * 1024): boolean {
  return file.size <= maxBytes;
}

/* ------------------------- Soundboard: mute persistido ------------------------- */

const SOUNDBOARD_MUTE_KEY = 'righub:soundboard:muted';

/** `true` quando o usuário silenciou o soundboard (persistido no localStorage). */
export function isSoundboardMuted(): boolean {
  try {
    return localStorage.getItem(SOUNDBOARD_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundboardMuted(muted: boolean): void {
  try {
    localStorage.setItem(SOUNDBOARD_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignora
  }
}
