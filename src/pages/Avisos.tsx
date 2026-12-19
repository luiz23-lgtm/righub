import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Megaphone, Plus, ThumbsUp, Trash2 } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useAuthGuard } from '../hooks/useAuthGuard';
import { PageHeader } from '../components/ui/PageHeader';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { timeAgo } from '../utils/formatters';
import {
  NOTICE_CATEGORIES,
  NOTICE_VALIDITIES,
  categoryMeta,
  expiresAtFor,
  isNoticeActive,
  markNoticesSeen,
} from '../utils/notices';
import type { Notice, NoticeCategory } from '../types';

const MAX_LEN = 280;

/** Texto de "expira em X" (ou `null` quando não tem validade). */
function expiresIn(expiresAt: string | null): string | null {
  if (!expiresAt) return null;
  const t = new Date(expiresAt).getTime();
  if (Number.isNaN(t)) return null;
  const diff = t - Date.now();
  if (diff <= 0) return 'expirado';
  const h = Math.floor(diff / 3_600_000);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `expira em ${d} ${d === 1 ? 'dia' : 'dias'}`;
  }
  if (h >= 1) return `expira em ${h}h`;
  const m = Math.max(1, Math.floor(diff / 60_000));
  return `expira em ${m} min`;
}

export function Avisos() {
  const { notices, noticeAcks, profiles, profileById, loading, createNotice, deleteNotice, toggleNoticeAck, createNotification } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const guard = useAuthGuard();
  const [params, setParams] = useSearchParams();
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const [showExpired, setShowExpired] = useState(false);
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('geral');
  const [validity, setValidity] = useState('24h');
  const [notifyAll, setNotifyAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const myId = profile?.id ?? null;

  /** Re-renderiza a cada minuto pra atualizar os countdowns. */
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  /** Abriu a aba → marca os avisos como vistos (zera o badge). */
  useEffect(() => {
    markNoticesSeen();
  }, [notices.length]);

  /** `?new=1` (vindo do RegisterModal) foca o composer direto. */
  useEffect(() => {
    if (params.get('new') !== '1') return;
    composerRef.current?.focus();
    const next = new URLSearchParams(params);
    next.delete('new');
    setParams(next, { replace: true });
  }, [params, setParams]);

  const active = notices.filter((n) => isNoticeActive(n));
  const listed = showExpired ? notices : active;

  const submit = async () => {
    if (!guard('Entra pra mandar um aviso pra panela.')) return;
    if (!profile) return;
    const text = content.trim();
    if (!text) {
      toast.info('Escreve alguma coisa primeiro. 😄');
      return;
    }
    setBusy(true);
    try {
      await createNotice({
        user_id: profile.id,
        category,
        content: text.slice(0, MAX_LEN),
        expires_at: expiresAtFor(validity),
      });
      if (notifyAll) {
        await Promise.all(
          profiles
            .filter((p) => p.id !== profile.id)
            .map((p) =>
              createNotification({
                recipient_id: p.id,
                actor_id: profile.id,
                type: 'notice',
                title: `${profile.nick} mandou um aviso: ${text.slice(0, 80)}`,
                link: '/avisos',
              }),
            ),
        );
      }
      toast.success('Aviso publicado! 📢');
      setContent('');
      setCategory('geral');
      setValidity('24h');
      setNotifyAll(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui publicar o aviso.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (n: Notice) => {
    if (!profile || (n.user_id !== profile.id && !profile.is_admin)) {
      toast.info('Só quem criou (ou o admin) pode apagar.');
      return;
    }
    if (!window.confirm('Apagar esse aviso?')) return;
    try {
      await deleteNotice(n.id);
      toast.info('Aviso apagado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar.');
    }
  };

  const handleAck = async (n: Notice) => {
    if (!guard('Entra pra dizer que viu.')) return;
    if (!myId) return;
    try {
      await toggleNoticeAck(n.id, myId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui marcar.');
    }
  };

  return (
    <>
      <PageHeader
        title="Avisos"
        subtitle="Recados rápidos da panela: quem tá fora, quem voltou, PC parado e o que rolar."
        filters={
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <span className="font-label text-label-sm text-on-surface-secondary">Mostrar expirados</span>
            <input type="checkbox" className="sr-only peer" checked={showExpired} onChange={() => setShowExpired((v) => !v)} />
            <span className="w-9 h-5 rounded-full bg-surface-elevated border border-outline peer-checked:bg-primary-container peer-checked:border-primary relative transition-colors duration-state-change after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-3.5 after:h-3.5 after:rounded-full after:bg-on-surface-muted peer-checked:after:translate-x-4 peer-checked:after:bg-primary after:transition-transform after:duration-state-change" />
          </label>
        }
        actions={
          <button type="button" onClick={() => composerRef.current?.focus()} className="btn-primary">
            <Plus size={16} />
            Novo aviso
          </button>
        }
      />

      <article className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
        <span className="font-label text-label-md text-on-surface flex items-center gap-1.5">
          <Megaphone size={16} className="text-warning" />
          Manda um recado pra panela
        </span>

        <label className="flex flex-col gap-1.5">
          <textarea
            ref={composerRef}
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, MAX_LEN))}
            rows={3}
            maxLength={MAX_LEN}
            className="input resize-none"
            placeholder="Ex: Vou sumir até domingo, volto na segunda. Ou: PC tá na assistência, não me chama pra ranked."
          />
          <span className="self-end font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {content.length}/{MAX_LEN}
          </span>
        </label>

        <div className="flex flex-col gap-2">
          <span className="label-text">Categoria</span>
          <div className="flex flex-wrap gap-2">
            {NOTICE_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategory(c.value)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm border transition-colors duration-state-change ${
                  category === c.value ? 'bg-primary-container text-on-primary-container border-primary/40' : 'bg-surface-card border-outline text-on-surface-secondary hover:border-outline-strong'
                }`}
              >
                <span aria-hidden="true">{c.emoji}</span>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="label-text">Validade</span>
          <div className="flex flex-wrap gap-2">
            {NOTICE_VALIDITIES.map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => setValidity(v.value)}
                className={`pill ${validity === v.value ? 'pill-active' : 'pill-idle'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input type="checkbox" className="sr-only peer" checked={notifyAll} onChange={() => setNotifyAll((v) => !v)} />
          <span className="w-4 h-4 rounded border border-outline bg-surface-elevated flex items-center justify-center peer-checked:bg-primary peer-checked:border-primary transition-colors duration-state-change">
            {notifyAll && <Bell size={11} className="text-on-primary" />}
          </span>
          <span className="font-body text-body-sm text-on-surface-secondary">
            Avisar a galera no sininho 🔔
          </span>
        </label>

        <div className="flex justify-end">
          <button type="button" onClick={submit} disabled={busy || !content.trim()} className="btn-primary">
            <Megaphone size={16} />
            {busy ? 'Publicando...' : 'Publicar aviso'}
          </button>
        </div>
      </article>

      {loading ? (
        <div className="flex flex-col gap-gutter-md">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : listed.length === 0 ? (
        <EmptyState
          icon={<Megaphone size={24} />}
          title={showExpired ? 'Nenhum aviso registrado' : 'Nenhum aviso ativo'}
          description={
            showExpired
              ? 'A panela tá quietinha. Manda o primeiro recado pra galera.'
              : 'Tá tudo na paz — ninguém avisou nada. Liga o "mostrar expirados" pra ver o histórico.'
          }
        />
      ) : (
        <ul className="flex flex-col gap-gutter-md">
          {listed.map((n) => {
            const meta = categoryMeta(n.category);
            const p = profileById(n.user_id);
            const mine = n.user_id === myId;
            const exp = expiresIn(n.expires_at);
            const isExpired = !isNoticeActive(n);
            const acks = noticeAcks.filter((a) => a.notice_id === n.id);
            const iAcked = Boolean(myId && acks.some((a) => a.user_id === myId));
            return (
              <li
                key={n.id}
                className={`glass rounded-lg p-4 flex flex-col gap-3 ${isExpired ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <Avatar nick={p?.nick} url={p?.avatar_url} size={38} />
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-title text-title-md text-on-surface">{p?.nick ?? 'Alguém'}</span>
                      <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${meta.chipClass}`}>
                        {meta.emoji} {meta.label}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-muted">{timeAgo(n.created_at)}</span>
                      {exp && (
                        <span className={`font-mono text-mono-sm ${isExpired ? 'text-danger' : 'text-warning'}`}>
                          • {exp}
                        </span>
                      )}
                    </div>
                    <p className="font-body text-body-md text-on-surface text-pretty whitespace-pre-wrap break-words">
                      {n.content}
                    </p>
                  </div>
                  {mine && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(n)}
                      className="btn-ghost !p-1.5 !text-danger shrink-0"
                      title="Apagar aviso"
                      aria-label="Apagar aviso"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => void handleAck(n)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm border transition-colors duration-state-change ${
                      iAcked ? 'bg-success-container text-on-success-container border-success/40' : 'bg-surface-card border-outline text-on-surface-secondary hover:border-outline-strong'
                    }`}
                  >
                    <ThumbsUp size={14} />
                    Visto {acks.length > 0 && <span className="font-mono tabular-nums">({acks.length})</span>}
                  </button>
                  {acks.length > 0 && (
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex -space-x-2">
                        {acks.slice(0, 5).map((a) => {
                          const ap = profileById(a.user_id);
                          return <Avatar key={a.id} nick={ap?.nick} url={ap?.avatar_url} size={20} className="ring-2 ring-surface-card" />;
                        })}
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface-muted truncate">
                        {acks.map((a) => profileById(a.user_id)?.nick ?? 'alguém').slice(0, 3).join(', ')} viram
                      </span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
