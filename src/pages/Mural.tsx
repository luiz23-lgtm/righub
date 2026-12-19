import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Dices, Lightbulb, MessageSquareQuote, Plus, Shuffle, Sparkles, Trash2 } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Modal } from '../components/ui/Modal';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { sortearPergunta } from '../data/roletaQuestions';
import { formatBRL, timeAgo } from '../utils/formatters';
import type { BoardPost, BoardPostType, DreamChecklistItem } from '../types';

type Filter = 'all' | BoardPostType;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'dream', label: 'Dream Builds' },
  { value: 'idea', label: 'Cofre de Ideias' },
  { value: 'poll', label: 'Enquetes' },
  { value: 'quote', label: 'Frases Míticas' },
  { value: 'news_debate', label: 'Debates' },
];

export function Mural() {
  const { posts, interactions, loading, createPost, deletePost, updatePostMetadata, toggleJoinIdea, votePoll, addActivity, profileById } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>('all');
  const [newOpen, setNewOpen] = useState(params.get('new') === '1');
  const [question, setQuestion] = useState(sortearPergunta());

  const filtered = useMemo(
    () => (filter === 'all' ? posts : posts.filter((p) => p.type === filter)),
    [posts, filter],
  );

  const roletar = () => {
    setQuestion(sortearPergunta(question));
    toast.info('Resenha puxada!');
  };

  const handleDelete = async (post: BoardPost) => {
    if (!profile || (post.user_id !== profile.id && !profile.is_admin)) {
      toast.info('Só quem criou (ou o admin) pode apagar.');
      return;
    }
    try {
      await deletePost(post.id);
      toast.success('Post apagado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  return (
    <>
      <PageHeader
        title="Mural"
        subtitle="Sonhos, ideias e a resenha da panela."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button key={f.value} type="button" onClick={() => setFilter(f.value)} className={`pill ${filter === f.value ? 'pill-active' : 'pill-idle'}`}>
                {f.label}
              </button>
            ))}
          </div>
        }
        actions={
          <button type="button" onClick={() => setNewOpen(true)} className="btn-primary">
            <Plus size={16} />
            Postar
          </button>
        }
      />

      <article className="rounded-lg bg-secondary-container/40 backdrop-blur-xl border border-secondary/40 p-5 flex flex-col sm:flex-row sm:items-center gap-4 roleta-glow">
        <div className="flex-1 flex flex-col gap-1">
          <span className="font-label text-label-md text-on-secondary-container inline-flex items-center gap-1.5">
            <Dices size={16} className="text-secondary" /> Roleta da Resenha — Puxa Assunto
          </span>
          <p className="font-body text-body-lg text-on-surface">"{question}"</p>
        </div>
        <button type="button" onClick={roletar} className="btn-violet justify-center shrink-0">
          <Shuffle size={16} />
          Sortear
        </button>
      </article>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={24} />}
          title="Mural vazio"
          description="Manda um dream build, uma ideia de SaaS ou uma frase mítica pra inaugurar."
          action={
            <button type="button" onClick={() => setNewOpen(true)} className="btn-primary !py-2.5">
              Postar no Mural
            </button>
          }
        />
      ) : (
        <section className="columns-1 md:columns-2 lg:columns-3 gap-gutter-lg [&>*]:mb-gutter-lg">
          {filtered.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              authorNick={profileById(post.user_id)?.nick}
              authorAvatar={profileById(post.user_id)?.avatar_url ?? null}
              canDelete={Boolean(profile && (post.user_id === profile.id || profile.is_admin))}
              onDelete={() => void handleDelete(post)}
              onToggleItem={async (index) => {
                const items = (post.metadata?.items ?? []).map((it, i) => (i === index ? { ...it, done: !it.done } : it));
                await updatePostMetadata(post.id, { ...post.metadata, items });
              }}
              joins={interactions.filter((i) => i.post_id === post.id && i.interaction_type === 'join_idea')}
              joinNicks={interactions
                .filter((i) => i.post_id === post.id && i.interaction_type === 'join_idea')
                .map((i) => profileById(i.user_id)?.nick ?? 'Alguém')}
              myJoin={Boolean(profile && interactions.some((i) => i.post_id === post.id && i.user_id === profile.id && i.interaction_type === 'join_idea'))}
              onJoin={async () => {
                if (!profile) {
                  toast.info('Entra pra apoiar essa ideia.');
                  return;
                }
                await toggleJoinIdea(post.id, profile.id);
              }}
              pollMyChoice={profile ? interactions.find((i) => i.post_id === post.id && i.user_id === profile.id && i.interaction_type === 'poll_vote')?.choice ?? null : null}
              onVote={async (choice) => {
                if (!profile) {
                  toast.info('Entra pra votar na enquete.');
                  return;
                }
                await votePoll(post.id, profile.id, choice);
                toast.success('Voto computado!');
              }}
            />
          ))}
        </section>
      )}

      <NewPostModal
        open={newOpen}
        onClose={() => {
          setNewOpen(false);
          setParams({});
        }}
        onSubmit={async (input) => {
          if (!profile) {
            toast.info('Entra pra postar no Mural.');
            navigate('/login');
            return;
          }
          const created = await createPost({ ...input, user_id: profile.id });
          await addActivity(profile.id, 'post', `postou no Mural: ${input.title}`, created.id);
          toast.success('Post no Mural!');
        }}
      />
    </>
  );
}

function PostCard({
  post,
  authorNick,
  authorAvatar,
  canDelete,
  onDelete,
  onToggleItem,
  joins,
  joinNicks,
  myJoin,
  onJoin,
  pollMyChoice,
  onVote,
}: {
  post: BoardPost;
  authorNick?: string;
  authorAvatar: string | null;
  canDelete: boolean;
  onDelete: () => void;
  onToggleItem: (index: number) => void;
  joins: { id: string }[];
  joinNicks: string[];
  myJoin: boolean;
  onJoin: () => void;
  pollMyChoice: string | null;
  onVote: (choice: string) => void;
}) {
  const items = post.metadata?.items ?? [];
  const done = items.filter((i) => i.done).length;
  const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
  const options = post.metadata?.options ?? [];
  const totalVotes = options.reduce((sum, o) => sum + o.votes, 0);

  return (
    <article className="glass rounded-lg p-5 flex flex-col gap-3 break-inside-avoid turbo-rgb">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar nick={authorNick} url={authorAvatar} size={30} />
          <span className="font-title text-title-md text-on-surface truncate">{authorNick ?? 'Membro'}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-mono-sm text-on-surface-muted">{timeAgo(post.created_at)}</span>
          {canDelete && (
            <button type="button" onClick={onDelete} className="btn-ghost !p-1 !text-danger" aria-label="Apagar post">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {post.type === 'quote' ? (
        <blockquote className="font-display text-title-lg text-on-surface italic text-pretty">
          {post.metadata?.emoji && <span className="not-italic mr-1">{post.metadata.emoji}</span>}
          "{post.title}"
        </blockquote>
      ) : (
        <>
          <h3 className="font-title text-title-lg text-on-surface text-balance">{post.title}</h3>
          {post.content && <p className="font-body text-body-md text-on-surface-secondary text-pretty">{post.content}</p>}
        </>
      )}

      {post.type === 'dream' && items.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="h-2 rounded-full bg-surface-elevated border border-outline overflow-hidden">
            <div className="h-full bg-primary transition-all duration-state-change" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex items-center justify-between font-mono text-mono-sm text-on-surface-muted">
            <span>{pct}% montado</span>
            {post.metadata?.budget ? <span>Orçamento {formatBRL(post.metadata.budget)}</span> : null}
          </div>
          <ul className="flex flex-col gap-1.5">
            {items.map((it: DreamChecklistItem, i) => (
              <li key={i}>
                <button type="button" onClick={() => onToggleItem(i)} className="flex items-center gap-2 w-full text-left group">
                  <span className={`w-5 h-5 rounded-sm border flex items-center justify-center shrink-0 ${it.done ? 'bg-primary border-primary text-on-primary' : 'border-outline-strong text-transparent group-hover:border-primary'}`}>
                    <Check size={13} />
                  </span>
                  <span className={`font-body text-body-sm ${it.done ? 'text-on-surface-muted line-through' : 'text-on-surface'}`}>{it.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {post.type === 'idea' && (
        <div className="flex flex-wrap gap-1.5">
          {(post.metadata?.tags ?? []).map((t) => (
            <span key={t} className="px-2 py-0.5 rounded-full bg-secondary-container/50 text-on-secondary-container font-label text-label-sm">
              {t}
            </span>
          ))}
        </div>
      )}

      {post.type === 'poll' && options.length > 0 && (
        <div className="flex flex-col gap-2">
          {options.map((o) => {
            const oPct = totalVotes > 0 ? Math.round((o.votes / totalVotes) * 100) : 0;
            const mine = pollMyChoice === o.label;
            return (
              <button key={o.label} type="button" onClick={() => onVote(o.label)} className="relative w-full text-left rounded-md border border-outline bg-surface-elevated overflow-hidden px-3 py-2">
                <span className={`absolute inset-y-0 left-0 ${mine ? 'bg-primary/25' : 'bg-surface-card'}`} style={{ width: `${oPct}%` }} />
                <span className="relative flex items-center justify-between gap-3">
                  <span className={`font-body text-body-sm ${mine ? 'text-primary' : 'text-on-surface'}`}>{o.label}</span>
                  <span className="font-mono text-mono-sm text-on-surface-secondary">{oPct}%</span>
                </span>
              </button>
            );
          })}
          <span className="font-mono text-mono-sm text-on-surface-muted">{totalVotes} voto(s)</span>
        </div>
      )}

      {post.type === 'news_debate' && post.metadata?.link && (
        <a href={String(post.metadata.link)} target="_blank" rel="noopener noreferrer" className="font-label text-label-md text-primary hover:underline">
          {post.metadata.source ? `${post.metadata.source} →` : 'Ler a fonte →'}
        </a>
      )}

      {post.type === 'idea' && (
        <div className="flex flex-col gap-2">
          <button type="button" onClick={onJoin} className={myJoin ? 'btn-primary justify-center' : 'btn-secondary justify-center'}>
            <Lightbulb size={16} />
            {myJoin ? 'Tô dentro ✓' : 'Entro junto'}
          </button>
          {joins.length > 0 && (
            <p className="font-mono text-mono-sm text-on-surface-muted">
              {joins.length} apoiando: {joinNicks.join(', ')}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

function NewPostModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: { type: BoardPostType; title: string; content: string | null; metadata: BoardPost['metadata'] }) => Promise<void>;
}) {
  const toast = useToast();
  const [type, setType] = useState<BoardPostType>('dream');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [budget, setBudget] = useState('');
  const [checklist, setChecklist] = useState('');
  const [pollOptions, setPollOptions] = useState('');

  const submit = async () => {
    if (!title.trim()) {
      toast.error('Dá um título pro post.');
      return;
    }
    let metadata: BoardPost['metadata'] = {};
    if (type === 'dream') {
      metadata = {
        budget: budget ? Number(budget) : null,
        items: checklist
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((label) => ({ label, done: false })),
      };
    } else if (type === 'idea') {
      metadata = { tags: tags.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean).map((t) => (t.startsWith('#') ? t : `#${t}`)) };
    } else if (type === 'poll') {
      const opts = pollOptions
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((label) => ({ label, votes: 0 }));
      if (opts.length < 2) {
        toast.error('Enquete precisa de pelo menos 2 opções.');
        return;
      }
      metadata = { options: opts };
    } else if (type === 'quote') {
      metadata = { emoji: '💬' };
    }

    try {
      await onSubmit({ type, title: title.trim(), content: content.trim() || null, metadata });
      setTitle('');
      setContent('');
      setTags('');
      setBudget('');
      setChecklist('');
      setPollOptions('');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui postar.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Postar no Mural">
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap gap-2">
          {FILTERS.filter((f) => f.value !== 'all').map((f) => (
            <button key={f.value} type="button" onClick={() => setType(f.value as BoardPostType)} className={`pill ${type === f.value ? 'pill-active' : 'pill-idle'}`}>
              {f.label}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="label-text">{type === 'quote' ? 'A frase *' : 'Título *'}</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Ex: Projeto SFF 10 Litros" />
        </label>

        {type !== 'quote' && type !== 'poll' && (
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Descrição (opcional)</span>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={3} className="input resize-none" placeholder="Conta mais..." />
          </label>
        )}

        {type === 'dream' && (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="label-text">Orçamento (R$)</span>
              <input value={budget} onChange={(e) => setBudget(e.target.value)} className="input" inputMode="decimal" placeholder="Opcional" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label-text">Peças (uma por linha)</span>
              <textarea value={checklist} onChange={(e) => setChecklist(e.target.value)} rows={4} className="input resize-none" placeholder={'Gabinete NR200P\nRX 7700 XT\nB650I ITX'} />
            </label>
          </>
        )}

        {type === 'idea' && (
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Tags (separadas por espaço)</span>
            <input value={tags} onChange={(e) => setTags(e.target.value)} className="input" placeholder="#SaaS #Bot" />
          </label>
        )}

        {type === 'poll' && (
          <label className="flex flex-col gap-1.5">
            <span className="label-text">Opções (uma por linha)</span>
            <textarea value={pollOptions} onChange={(e) => setPollOptions(e.target.value)} rows={4} className="input resize-none" placeholder={'RX 7600\nRTX 4060\nSegurar o integrado'} />
          </label>
        )}

        <div className="flex gap-3">
          <button type="button" onClick={submit} className="btn-primary flex-1 justify-center">
            <MessageSquareQuote size={16} />
            Postar
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  );
}
