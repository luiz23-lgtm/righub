import type { NewsItem, NewsTag } from '../types';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase';

/** Tags válidas exibidas como filtro no Radar. */
export const NEWS_TAGS: NewsTag[] = ['#BigTech', '#Startups', '#IA', '#GPU', '#CPU', '#Lançamentos'];

/** Janela de retenção/exibição das notícias (em dias). */
export const NEWS_FRESH_DAYS = 3;
/** Selo discreto exibido na aba de notícias. */
export const NEWS_FRESH_LABEL = 'Atualizado automaticamente • Últimos 3 dias';

/** Fallback offline do Modo Demo (usado só quando `/news.json` não responde). */
const FALLBACK: NewsItem[] = [
  {
    id: 'n-rtx5060',
    title: 'RTX 5060 aparece em listagem preliminar com 8 GB GDDR7 e TDP de 145W',
    url: 'https://www.techpowerup.com/',
    source: 'TechPowerUp',
    tag: '#GPU',
    publishedAt: new Date().toISOString(),
  },
  {
    id: 'n-ryzen',
    title: 'Nova geração de CPUs intermediárias promete salto de IPC sem trocar de plataforma',
    url: 'https://www.tomshardware.com/',
    source: "Tom's Hardware",
    tag: '#CPU',
    publishedAt: new Date().toISOString(),
  },
  {
    id: 'n-ia',
    title: 'Modelos de IA rodando local no PC ganham versão otimizada para GPUs de 8 GB',
    url: 'https://www.theverge.com/',
    source: 'The Verge',
    tag: '#IA',
    publishedAt: new Date().toISOString(),
  },
];

/** Linha da tabela `public.news` no Supabase. */
interface NewsRow {
  id: string;
  url: string;
  title: string;
  summary: string | null;
  source: string;
  image_url: string | null;
  tags: string[] | null;
  published_at: string;
}

function isNewsItem(v: unknown): v is NewsItem {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.title === 'string' && typeof o.url === 'string' && typeof o.tag === 'string';
}

function tagFromRow(row: NewsRow): NewsTag {
  const found = (row.tags ?? []).find((t) => (NEWS_TAGS as string[]).includes(t));
  return (found as NewsTag | undefined) ?? '#Lançamentos';
}

function mapRow(row: NewsRow): NewsItem {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    source: row.source || 'Tech',
    tag: tagFromRow(row),
    publishedAt: row.published_at,
    summary: row.summary ?? null,
    imageUrl: row.image_url ?? null,
    tags: row.tags ?? [],
  };
}

/** Notícias dos últimos 3 dias direto da API do Supabase (Produção). */
export async function fetchNewsFromSupabase(): Promise<NewsItem[]> {
  const sb = getSupabase();
  const since = new Date(Date.now() - NEWS_FRESH_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await sb
    .from('news')
    .select('*')
    .gte('published_at', since)
    .order('published_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return ((data ?? []) as NewsRow[]).map(mapRow);
}

/** Lê o `/news.json` pré-populado (exclusivo do Modo Demo). */
export async function fetchNewsFromJson(): Promise<NewsItem[]> {
  try {
    const res = await fetch('/news.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('news.json indisponível');
    const json: unknown = await res.json();
    if (!Array.isArray(json)) throw new Error('formato inesperado');
    const items = json.filter(isNewsItem);
    if (items.length === 0) throw new Error('sem notícias');
    return items.map((n) => ({
      ...n,
      id: n.id || n.url,
      publishedAt: n.publishedAt || new Date().toISOString(),
    }));
  } catch {
    return FALLBACK;
  }
}

/**
 * Produção (Supabase conectado): lê da tabela `news` — sem fallback para as
 * notícias fixas, para nunca exibir conteúdo fake. Em caso de erro, o
 * DataContext mantém a lista vazia e a UI mostra o estado vazio.
 * Modo Demo (localStorage): lê o `public/news.json`.
 */
export async function fetchNews(): Promise<NewsItem[]> {
  if (isSupabaseConfigured) return fetchNewsFromSupabase();
  return fetchNewsFromJson();
}
