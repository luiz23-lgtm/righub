import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ExternalLink, Newspaper, Plus, RefreshCw, Tag, TrendingDown, TrendingUp } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { Reactions } from '../components/Reactions';
import { NewsImage } from '../components/ui/NewsImage';
import { NEWS_FRESH_LABEL, NEWS_TAGS } from '../services/newsService';
import { formatBRL, formatDate, parsePrice, safeText, timeAgo, toAcai, toPizzas } from '../utils/formatters';
import type { NewsTag, PriceLog } from '../types';

type Tab = 'news' | 'prices';

const STORES = ['KaBuM!', 'Pichau', 'Terabyte', 'Mercado Livre', 'AliExpress', 'Amazon', 'Outra'];

function normalizedKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function priceSearchLinks(name: string) {
  const q = encodeURIComponent(name.trim());
  return [
    { label: 'KaBuM!', url: `https://www.kabum.com.br/busca/${q}` },
    { label: 'Pichau', url: `https://www.pichau.com.br/search?q=${q}` },
    { label: 'Terabyte', url: `https://www.terabyteshop.com.br/busca?str=${q}` },
    { label: 'Mercado Livre', url: `https://lista.mercadolivre.com.br/${q}` },
    { label: 'AliExpress', url: `https://pt.aliexpress.com/wholesale?SearchText=${q}` },
    { label: 'Amazon', url: `https://www.amazon.com.br/s?k=${q}` },
    { label: 'Google Shopping', url: `https://www.google.com/search?tbm=shop&q=${q}` },
  ];
}

export function RadarPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('new') === 'price' ? 'prices' : 'news');
  const [newsTag, setNewsTag] = useState<'Todas' | NewsTag>('Todas');
  const [convert, setConvert] = useState<'brl' | 'pizza' | 'acai'>('brl');
  const [priceOpen, setPriceOpen] = useState(params.get('new') === 'price');

  const { news, priceLogs, loading, createPriceLog, createPost, addActivity, refreshNews } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const filteredNews = useMemo(
    () => (newsTag === 'Todas' ? news : news.filter((n) => n.tag === newsTag)),
    [news, newsTag],
  );

  const groups = useMemo(() => {
    const map = new Map<string, PriceLog[]>();
    for (const log of priceLogs) {
      if (!map.has(log.normalized_key)) map.set(log.normalized_key, []);
      map.get(log.normalized_key)!.push(log);
    }
    return Array.from(map.entries()).map(([key, logs]) => {
      const sorted = [...logs].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const delta = first && last ? last.price - first.price : 0;
      return { key, name: last?.part_name ?? key, logs: sorted, latest: last, first, delta };
    });
  }, [priceLogs]);

  const formatPrice = (value: number | null): string => {
    if (convert === 'pizza') return toPizzas(value);
    if (convert === 'acai') return toAcai(value);
    return formatBRL(value);
  };

  const playNewsOnBoard = async (title: string, url: string, source: string) => {
    if (!profile) {
      toast.info('Entra pra jogar esse debate no Mural.');
      return;
    }
    try {
      const post = await createPost({
        user_id: profile.id,
        type: 'news_debate',
        title,
        content: null,
        metadata: { link: url, source },
      });
      await addActivity(profile.id, 'post', `abriu um debate no Mural: ${title}`, post.id);
      toast.success('Debate criado no Mural!');
      navigate('/mural');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui criar o debate.');
    }
  };

  return (
    <>
      <PageHeader
        title="Radar"
        subtitle="Notícias tech e caça aos preços."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setTab('news')} className={`pill ${tab === 'news' ? 'pill-active' : 'pill-idle'}`}>
              <Newspaper size={14} /> Notícias
            </button>
            <button type="button" onClick={() => setTab('prices')} className={`pill ${tab === 'prices' ? 'pill-active' : 'pill-idle'}`}>
              <Tag size={14} /> Preços & Achados
            </button>
          </div>
        }
        actions={
          tab === 'prices' && (
            <>
              <div className="flex items-center gap-1 rounded-full bg-surface-card border border-outline p-1">
                {(['brl', 'pizza', 'acai'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setConvert(c)}
                    className={`px-2.5 py-1 rounded-full font-label text-label-sm ${convert === c ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-secondary'}`}
                  >
                    {c === 'brl' ? 'R$' : c === 'pizza' ? '🍕' : '🍧'}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setPriceOpen(true)} className="btn-primary">
                <Plus size={16} />
                <span className="hidden sm:inline">Achado</span>
              </button>
            </>
          )
        }
      />

      {loading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : tab === 'news' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(['Todas', ...NEWS_TAGS] as const).map((t) => (
              <button key={t} type="button" onClick={() => setNewsTag(t)} className={`pill ${newsTag === t ? 'pill-active' : 'pill-idle'}`}>
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-on-surface-muted">
              <RefreshCw size={12} className="text-primary" />
              {NEWS_FRESH_LABEL}
            </span>
            <button
              type="button"
              onClick={() => void refreshNews()}
              className="font-label text-label-sm text-on-surface-secondary hover:text-primary inline-flex items-center gap-1"
            >
              <RefreshCw size={13} /> Recarregar
            </button>
          </div>

          {news.length === 0 ? (
            <EmptyState
              icon={<Newspaper size={24} />}
              title="Nenhuma notícia dos últimos 3 dias carregada ainda"
              description="O robô do Radar busca notícias reais automaticamente. Tenta recarregar daqui a pouco."
              action={
                <button type="button" onClick={() => void refreshNews()} className="btn-secondary !py-2.5">
                  <RefreshCw size={15} />
                  Recarregar
                </button>
              }
            />
          ) : filteredNews.length === 0 ? (
            <EmptyState icon={<Newspaper size={24} />} title="Sem notícias nessa tag" description="Volta mais tarde que o robô do Radar atualiza sozinho." />
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              {filteredNews.map((n) => {
                const tags = (n.tags ?? []).filter((t): t is NewsTag => (NEWS_TAGS as string[]).includes(t));
                return (
                  <article key={n.id} className="glass rounded-lg overflow-hidden flex flex-col turbo-rgb">
                    <NewsImage src={n.imageUrl} className="w-full aspect-video object-cover border-b border-outline" />
                    <div className="p-5 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">{n.tag}</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted">{n.source} • {timeAgo(n.publishedAt)}</span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface text-balance">{n.title}</h3>
                      {n.summary && (
                        <p className="font-body text-body-sm text-on-surface-secondary text-pretty line-clamp-2">{n.summary}</p>
                      )}
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {tags.map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setNewsTag(t)}
                              className={`font-mono text-mono-sm px-2 py-0.5 rounded-full border transition-colors duration-state-change ${
                                newsTag === t ? 'bg-primary-container text-on-primary-container border-primary' : 'bg-surface-elevated border-outline text-on-surface-secondary hover:text-primary'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      )}
                      <Reactions targetType="news" targetId={n.id} />
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <a href={n.url} target="_blank" rel="noopener noreferrer" className="font-label text-label-md text-primary hover:underline inline-flex items-center gap-1">
                          Ler na fonte <ExternalLink size={13} />
                        </a>
                        <button type="button" onClick={() => void playNewsOnBoard(n.title, n.url, n.source)} className="font-label text-label-md text-on-surface-secondary hover:text-on-surface">
                          Jogar no Mural →
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      ) : (
        <>
          {groups.length === 0 ? (
            <EmptyState
              icon={<Tag size={24} />}
              title="Nenhum achado registrado"
              description="Achou GPU, SSD ou RAM em preço bom? Registra aí pro time garimpar junto."
              action={
                <button type="button" onClick={() => setPriceOpen(true)} className="btn-primary !py-2.5">
                  Registrar achado
                </button>
              }
            />
          ) : (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
              {groups.map((g) => (
                <article key={g.key} className="glass rounded-lg p-5 flex flex-col gap-3 turbo-rgb">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-title text-title-md text-on-surface truncate">{g.name}</h3>
                      <p className="font-mono text-mono-sm text-on-surface-muted">
                        {g.logs.length} registro(s) • menor {formatPrice(Math.min(...g.logs.map((l) => l.price)))}
                      </p>
                    </div>
                    {g.delta !== 0 && (
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-label-sm ${g.delta < 0 ? 'bg-success-container text-on-success-container' : 'bg-danger-container text-on-danger-container'}`}>
                        {g.delta < 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
                        {g.delta < 0 ? 'caiu' : 'subiu'}
                      </span>
                    )}
                  </div>

                  <div className="h-32 -mx-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={g.logs.map((l) => ({ data: formatDate(l.created_at), preco: l.price }))}>
                        <XAxis dataKey="data" stroke="#8A8A93" fontSize={10} tickLine={false} axisLine={false} />
                        <YAxis stroke="#8A8A93" fontSize={10} tickLine={false} axisLine={false} width={40} />
                        <Tooltip
                          contentStyle={{ background: '#18181B', border: '1px solid #27272A', borderRadius: 10, fontSize: 12 }}
                          labelStyle={{ color: '#A1A1AA' }}
                          formatter={(v: number) => [formatBRL(v), 'Preço']}
                        />
                        <Line type="monotone" dataKey="preco" stroke="#22D3EE" strokeWidth={2} dot={{ r: 3, fill: '#22D3EE' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {g.logs.slice(-3).reverse().map((l) => (
                      <div key={l.id} className="flex items-center justify-between font-body text-body-sm">
                        <span className="text-on-surface-secondary">{safeText(l.store)} • {formatDate(l.created_at)}</span>
                        <span className="font-mono text-on-surface">{formatPrice(l.price)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {priceSearchLinks(g.name).map((s) => (
                      <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer" className="font-label text-label-sm px-2 py-0.5 rounded-full bg-surface-elevated border border-outline text-on-surface-secondary hover:text-primary">
                        {s.label}
                      </a>
                    ))}
                  </div>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      <PriceModal open={priceOpen} onClose={() => { setPriceOpen(false); setParams({}); }} onSave={createPriceLog} userId={profile?.id ?? ''} />
    </>
  );
}

function PriceModal({
  open,
  onClose,
  onSave,
  userId,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
  onSave: (input: { user_id: string; part_name: string; normalized_key: string; store: string; price: number; url: string | null }) => Promise<void>;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [store, setStore] = useState(STORES[0]);
  const [price, setPrice] = useState('');
  const [url, setUrl] = useState('');

  const submit = async () => {
    if (!name.trim()) {
      toast.error('Diz qual é a peça.');
      return;
    }
    const parsed = parsePrice(price);
    if (parsed === null) {
      toast.error('Coloca um preço válido aí.');
      return;
    }
    try {
      await onSave({
        user_id: userId,
        part_name: name.trim(),
        normalized_key: normalizedKey(name),
        store,
        price: parsed,
        url: url.trim() || null,
      });
      toast.success('Achado registrado! Valeu, garimpeiro.');
      setName('');
      setPrice('');
      setUrl('');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui registrar.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Registrar achado">
      <div className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Peça *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Ex: RX 7600 8GB" />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Loja</span>
            <select value={store} onChange={(e) => setStore(e.target.value)} className="input">
              {STORES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Preço (R$) *</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} className="input" inputMode="decimal" placeholder="Ex: 1789" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="label-text">Link (opcional)</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} className="input" placeholder="https://..." />
        </label>
        <div className="flex gap-3">
          <button type="button" onClick={submit} className="btn-primary flex-1 justify-center">
            <Plus size={16} />
            Registrar
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
