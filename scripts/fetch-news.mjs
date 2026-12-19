#!/usr/bin/env node
/**
 * Coletor de notícias do RigHub — alimenta a tabela `news` do Supabase.
 *
 * - Lê feeds RSS reais (Adrenaline, Tecnoblog, Tom's Hardware, TechCrunch,
 *   Olhar Digital, Canaltech) + a API oficial do Hacker News.
 * - Extrai title, url, summary (sem HTML), source, published_at (<= agora),
 *   image_url e tags (#BigTech, #Startups, #IA, #GPU, #CPU, #Lançamentos).
 * - Mantém SÓ notícias dos últimos 3 dias e deduplica por url.
 * - Grava via REST (upsert por url) e apaga tudo com mais de 3 dias.
 *
 * Uso:
 *   node scripts/fetch-news.mjs --dry-run     # só relatório, sem chave
 *   node scripts/fetch-news.mjs               # grava no Supabase
 *
 * Sem `--dry-run` são exigidas as variáveis de ambiente:
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * (nunca com prefixo VITE_ e nunca logadas no console). Suporta tanto a chave
 * clássica `eyJ...` (service_role) quanto a nova chave secreta `sb_secret_...`.
 *
 * Node 18+ (usa `fetch` global). Cada feed é isolado em try/catch.
 */

const FRESH_DAYS = 3;
const FRESH_MS = FRESH_DAYS * 24 * 60 * 60 * 1000;
const MAX_SUMMARY = 220;
const TIMEOUT_MS = 15000;

/** Tags válidas — precisam bater com o tipo NewsTag do app. */
const TAGS = ['#BigTech', '#Startups', '#IA', '#GPU', '#CPU', '#Lançamentos'];

const FEEDS = [
  { url: 'https://adrenaline.com.br/feed/', source: 'Adrenaline' },
  { url: 'https://tecnoblog.net/feed/', source: 'Tecnoblog' },
  { url: 'https://www.tomshardware.com/feeds/all', source: "Tom's Hardware" },
  { url: 'https://techcrunch.com/feed/', source: 'TechCrunch' },
  { url: 'https://olhardigital.com.br/feed/', source: 'Olhar Digital' },
  { url: 'https://canaltech.com.br/rss/', source: 'Canaltech' },
];

/** Palavras-chave para classificar cada notícia em uma ou mais tags. */
const TAG_RULES = [
  { tag: '#GPU', kw: ['gpu', 'geforce', 'rtx', 'radeon', 'placa de vídeo', 'vram', 'gddr', 'dlss', 'fsr', 'gráficos'] },
  { tag: '#CPU', kw: ['cpu', 'ryzen', 'intel', 'core i', 'core ultra', 'processador', 'ddr5', 'socket', 'chipset'] },
  { tag: '#IA', kw: ['ia ', 'ia,', 'ia.', ' ai ', 'inteligência artificial', 'chatgpt', 'llm', 'machine learning', 'copilot', 'generativa', 'openai'] },
  { tag: '#Startups', kw: ['startup', 'investimento', 'rodada', 'aporte', 'funding', 'série a', 'unicórnio', 'venture'] },
  { tag: '#BigTech', kw: ['google', 'apple', 'microsoft', 'meta', 'amazon', 'nvidia', 'cloud', 'big tech', 'samsung'] },
];

/** Classifica o texto em uma lista de tags (na ordem das regras). */
function classifyTags(text) {
  const t = ` ${String(text).toLowerCase()} `;
  const found = TAG_RULES.filter((rule) => rule.kw.some((k) => t.includes(k))).map((r) => r.tag);
  return found.length ? found : ['#Lançamentos'];
}

/** Remove tags HTML, decodifica entidades e normaliza espaços. */
function clean(raw) {
  return String(raw ?? '')
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => safeCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => safeCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function safeCodePoint(code) {
  try {
    return Number.isFinite(code) ? String.fromCodePoint(code) : '';
  } catch {
    return '';
  }
}

function truncate(text, max) {
  const t = String(text ?? '').trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}…`;
}

function firstMatch(block, regexes) {
  for (const re of regexes) {
    const m = block.match(re);
    if (m && m[1]) return m[1];
  }
  return '';
}

function decodeUrl(value) {
  return String(value ?? '').replace(/&amp;/g, '&').trim();
}

/** Tenta achar a imagem: media:content/thumbnail, enclosure ou <img> da descrição. */
function extractImage(block) {
  const patterns = [
    /<media:content[^>]*\burl=["']([^"']+)["']/i,
    /<media:thumbnail[^>]*\burl=["']([^"']+)["']/i,
    /<enclosure[^>]*\btype=["']image\/[^"']*["'][^>]*\burl=["']([^"']+)["']/i,
    /<enclosure[^>]*\burl=["']([^"']+)["'][^>]*\btype=["']image\/[^"']*["']/i,
    /<img[^>]*\bsrc=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = block.match(re);
    if (m && m[1]) return decodeUrl(m[1]);
  }
  return null;
}

/** Extrai itens de um XML RSS (2.0) ou Atom. */
function parseFeed(xml, source) {
  const isAtom = /<entry[\s>]/i.test(xml);
  const blocks = isAtom ? xml.split(/<entry[\s>]/i).slice(1) : xml.split(/<item[\s>]/i).slice(1);
  const out = [];

  for (const block of blocks) {
    const title = clean(firstMatch(block, [/<title[^>]*>([\s\S]*?)<\/title>/i]));
    let url = clean(
      firstMatch(block, [
        /<link[^>]*\brel=["']alternate["'][^>]*\bhref=["']([^"']+)["']/i,
        /<link[^>]*\bhref=["']([^"']+)["']/i,
        /<link[^>]*>([\s\S]*?)<\/link>/i,
        /<guid[^>]*>([\s\S]*?)<\/guid>/i,
        /<id[^>]*>([\s\S]*?)<\/id>/i,
      ]),
    );
    if (!/^https?:\/\//i.test(url)) url = '';
    const dateStr = clean(
      firstMatch(block, [
        /<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i,
        /<published[^>]*>([\s\S]*?)<\/published>/i,
        /<updated[^>]*>([\s\S]*?)<\/updated>/i,
        /<dc:date[^>]*>([\s\S]*?)<\/dc:date>/i,
      ]),
    );
    const desc = clean(
      firstMatch(block, [
        /<content:encoded[^>]*>([\s\S]*?)<\/content:encoded>/i,
        /<description[^>]*>([\s\S]*?)<\/description>/i,
        /<summary[^>]*>([\s\S]*?)<\/summary>/i,
        /<content[^>]*>([\s\S]*?)<\/content>/i,
      ]),
    );

    if (!title || !url) continue;
    out.push({
      title,
      url,
      summary: truncate(desc, MAX_SUMMARY),
      source,
      image_url: extractImage(block),
      tags: classifyTags(`${title} ${desc}`),
      published_at: dateStr,
    });
  }
  return out;
}

async function fetchWithTimeout(url, init = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function collectFeeds() {
  const out = [];
  await Promise.all(
    FEEDS.map(async (feed) => {
      try {
        const res = await fetchWithTimeout(feed.url, {
          headers: { 'User-Agent': 'RigHubNewsBot/1.0 (+https://github.com)', Accept: 'application/rss+xml, application/xml, text/xml, */*' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const xml = await res.text();
        if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new Error('resposta não é XML/RSS');
        const parsed = parseFeed(xml, feed.source);
        if (parsed.length === 0) throw new Error('XML sem itens');
        console.log(`  ✓ ${feed.source}: ${parsed.length} itens brutos`);
        out.push(...parsed);
      } catch (err) {
        console.warn(`  ✗ ${feed.source}: ${err.message}`);
      }
    }),
  );
  return out;
}

async function collectHackerNews() {
  const out = [];
  try {
    const res = await fetchWithTimeout('https://hacker-news.firebaseio.com/v0/topstories.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ids = (await res.json()).slice(0, 15);
    const items = await Promise.all(
      ids.map(async (id) => {
        try {
          const r = await fetchWithTimeout(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
          return r.ok ? r.json() : null;
        } catch {
          return null;
        }
      }),
    );
    for (const it of items) {
      if (!it || !it.title || !it.url) continue;
      out.push({
        title: clean(it.title),
        url: it.url,
        summary: '',
        source: 'Hacker News',
        image_url: null,
        tags: classifyTags(it.title),
        published_at: new Date((it.time ?? 0) * 1000).toISOString(),
      });
    }
    console.log(`  ✓ Hacker News: ${out.length} itens brutos`);
  } catch (err) {
    console.warn(`  ✗ Hacker News: ${err.message}`);
  }
  return out;
}

/** Normaliza, valida janela de 3 dias (clamp <= agora) e descarta inválidos. */
function toNewsRow(item) {
  const ts = Date.parse(item.published_at);
  if (!Number.isFinite(ts)) return null;
  const clamped = Math.min(ts, Date.now());
  if (clamped < Date.now() - FRESH_MS) return null;
  const cleanTags = (item.tags ?? []).filter((t) => TAGS.includes(t));
  return {
    url: item.url,
    title: item.title,
    summary: item.summary ? item.summary : null,
    source: item.source,
    image_url: item.image_url || null,
    tags: cleanTags.length ? cleanTags : ['#Lançamentos'],
    published_at: new Date(clamped).toISOString(),
  };
}

function dedupeByUrl(rows) {
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const key = row.url.replace(/[#?].*$/, '').replace(/\/+$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

function countBySource(rows) {
  const map = new Map();
  for (const row of rows) map.set(row.source, (map.get(row.source) ?? 0) + 1);
  return map;
}

function restHeaders(key, extra = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function upsertNews(baseUrl, key, rows) {
  if (rows.length === 0) {
    console.log('  • nada novo pra gravar.');
    return;
  }
  const res = await fetch(`${baseUrl}/rest/v1/news?on_conflict=url`, {
    method: 'POST',
    headers: restHeaders(key, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`upsert HTTP ${res.status}: ${await res.text()}`);
  console.log(`  ✓ ${rows.length} notícias gravadas/atualizadas (upsert por url).`);
}

async function pruneOldNews(baseUrl, key) {
  const cutoff = new Date(Date.now() - FRESH_MS).toISOString();
  const res = await fetch(`${baseUrl}/rest/v1/news?published_at=lt.${encodeURIComponent(cutoff)}`, {
    method: 'DELETE',
    headers: restHeaders(key, { Prefer: 'return=minimal' }),
  });
  if (!res.ok) throw new Error(`delete HTTP ${res.status}: ${await res.text()}`);
  console.log('  ✓ Retenção aplicada: removidas notícias com mais de 3 dias.');
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  console.log(dryRun ? 'Coletando notícias (--dry-run)...' : 'Coletando notícias para o Supabase...');

  const raw = [...(await collectFeeds()), ...(await collectHackerNews())];
  const valid = dedupeByUrl(raw.map(toNewsRow).filter(Boolean));
  const bySource = countBySource(valid);

  console.log(`\nVálidas dos últimos ${FRESH_DAYS} dias: ${valid.length}`);
  for (const [source, count] of [...bySource.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  • ${source}: ${count}`);
  }

  if (dryRun) {
    console.log('\n[dry-run] Nada foi gravado. Relatório concluído.');
    return;
  }

  const baseUrl = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!baseUrl || !key) {
    throw new Error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente (sem prefixo VITE_).');
  }

  console.log('\nGravando no Supabase...');
  await upsertNews(baseUrl, key, valid);
  await pruneOldNews(baseUrl, key);
  console.log('\nConcluído.');
}

main().catch((err) => {
  console.error(`Falha: ${err.message}`);
  process.exitCode = 1;
});
