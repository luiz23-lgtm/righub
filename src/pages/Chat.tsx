import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  Download,
  File as FileIcon,
  FileArchive,
  FileJson,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Mic,
  Paperclip,
  Pause,
  Pin,
  Play,
  Reply,
  Send,
  Sticker as StickerIcon,
  Trash2,
  Video,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { dataService } from '../services/dataService';
import { getSupabase } from '../lib/supabase';
import { dayLabel, formatClock, formatDuration, formatFileSize, markChatSeen, sameDay } from '../utils/chat';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { PresenceBar } from '../components/extras/PresenceBar';
import { StickerPicker } from '../components/extras/StickerPicker';
import { CommandMessage } from '../components/extras/CommandMessage';
import { COMMAND_HINTS, parseCommandContent, parseCommandInput, serializeCommand } from '../utils/chatCommands';
import type { ChatMessage, ChatReaction } from '../types';
import type { Sticker } from '../types/extras';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_AUDIO_SECONDS = 120;
const ACCEPT_FILES = '.pdf,.zip,.rar,.7z,.txt,.json,.csv,.docx,.png,.jpg,.jpeg,.webp,.mp4';

/** Reações rápidas exibidas na barra de emojis de cada mensagem. */
const QUICK_REACTIONS = ['😂', '🔥', '💀', '👍'] as const;

/** Comprime a imagem antes de subir (mesma estratégia do formulário de setup). */
async function compressImage(file: File): Promise<File> {
  try {
    const mod = await import('browser-image-compression');
    const compress = mod.default;
    return await compress(file, { maxWidthOrHeight: 1280, maxSizeMB: 0.4, useWebWorker: true });
  } catch {
    return file;
  }
}

/** Melhor MIME de áudio suportado pelo navegador (Safari/iOS usa mp4). */
function pickAudioMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t));
}

/** Rótulo curto de um comando (usado em respostas, fixadas e prévias). */
function commandLabel(kind: string): string {
  switch (kind) {
    case 'dado':
      return '🎲 Rolou um dado';
    case 'moeda':
      return '🪙 Cara ou coroa';
    case 'sortear':
      return '🎯 Sorteio';
    case 'spoiler':
      return '🙈 Spoiler';
    case 'enquete':
      return '🗳️ Enquete';
    case 'vs':
      return '⚔️ Duelo 1v1';
    default:
      return 'Comando';
  }
}

/** Prévia curta de uma mensagem (usada em respostas e no card da Home). */
function previewText(m: ChatMessage): string {
  const cmd = parseCommandContent(m.content);
  if (cmd) return commandLabel(cmd.kind);
  switch (m.type) {
    case 'image':
      return m.content === '[sticker]' ? '🖼️ Figurinha' : m.content ? `📷 ${m.content}` : '📷 Foto';
    case 'audio':
      return '🎤 Mensagem de voz';
    case 'file':
      return `📎 ${m.file_name ?? 'Arquivo'}`;
    default:
      return m.content ?? '';
  }
}

/** Ícone do card de arquivo conforme o tipo. */
function fileIconFor(name: string | null, mime: string | null): LucideIcon {
  const n = (name ?? '').toLowerCase();
  const m = (mime ?? '').toLowerCase();
  if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(n)) return ImageIcon;
  if (m.startsWith('video/') || /\.(mp4|mov|webm)$/.test(n)) return Video;
  if (/\.(zip|rar|7z)$/.test(n)) return FileArchive;
  if (m.includes('json') || /\.json$/.test(n)) return FileJson;
  if (m.includes('csv') || m.includes('sheet') || /\.(csv|xlsx?)$/.test(n)) return FileSpreadsheet;
  if (/\.(pdf|docx?|txt)$/.test(n)) return FileText;
  return FileIcon;
}

export function Chat() {
  const { profile, isDemo } = useAuth();
  const {
    chatMessages,
    chatReactions,
    chatPinned,
    chatLive,
    profileById,
    createChatMessage,
    deleteChatMessage,
    toggleChatReaction,
    pinChatMessage,
    createNotification,
  } = useData();
  const toast = useToast();
  const navigate = useNavigate();

  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [imageDraft, setImageDraft] = useState<{ file: File; url: string } | null>(null);
  const [imageCaption, setImageCaption] = useState('');
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [showNewMsg, setShowNewMsg] = useState(false);
  const [typingIds, setTypingIds] = useState<string[]>([]);
  const [stickerOpen, setStickerOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);
  const cancelRef = useRef(false);
  const atBottomRef = useRef(true);
  const prevCountRef = useRef(0);
  const typingChannelRef = useRef<RealtimeChannel | null>(null);
  const lastTypingSentRef = useRef(0);
  const typingTimeoutsRef = useRef<Map<string, number>>(new Map());

  const messages = chatMessages;
  const myId = profile?.id ?? null;

  const participants = useMemo(() => new Set(messages.map((m) => m.user_id)).size, [messages]);

  /** Reações do chat agrupadas por mensagem e emoji. */
  const reactionsByMessage = useMemo(() => {
    const map = new Map<string, Map<string, ChatReaction[]>>();
    for (const r of chatReactions) {
      let byEmoji = map.get(r.message_id);
      if (!byEmoji) {
        byEmoji = new Map();
        map.set(r.message_id, byEmoji);
      }
      const list = byEmoji.get(r.emoji);
      if (list) list.push(r);
      else byEmoji.set(r.emoji, [r]);
    }
    return map;
  }, [chatReactions]);

  /** Mensagem fixada atual (só quando ainda existe na conversa). */
  const pinnedMessage = useMemo(
    () => (chatPinned?.message_id ? messages.find((m) => m.id === chatPinned.message_id) ?? null : null),
    [chatPinned, messages],
  );

  /** Texto do indicador "Fulano está digitando...". */
  const typingLabel = useMemo(() => {
    if (!myId || typingIds.length === 0) return null;
    const names = typingIds.map((id) => profileById(id)?.nick ?? 'Alguém');
    if (names.length === 1) return `${names[0]} está digitando…`;
    return `${names[0]} e mais ${names.length - 1} estão digitando…`;
  }, [myId, typingIds, profileById]);

  /** Sugestões de comando exibidas quando o usuário começa a digitar `/`. */
  const commandSuggestions = useMemo(() => {
    const value = text.replace(/^\s+/, '');
    if (!value.startsWith('/') || value.includes(' ')) return [];
    const head = value.toLowerCase();
    return COMMAND_HINTS.filter((h) => h.cmd.startsWith(head));
  }, [text]);

  /** Resumo de reações de uma mensagem (emoji, contagem e se o usuário logado reagiu). */
  const reactionSummary = (messageId: string): { emoji: string; count: number; mine: boolean }[] => {
    const byEmoji = reactionsByMessage.get(messageId);
    if (!byEmoji) return [];
    return Array.from(byEmoji.entries()).map(([emoji, list]) => ({
      emoji,
      count: list.length,
      mine: Boolean(myId && list.some((r) => r.user_id === myId)),
    }));
  };

  /** `true` quando o usuário logado já reagiu com este emoji nesta mensagem. */
  const hasMyReaction = (messageId: string, emoji: string): boolean => {
    const list = reactionsByMessage.get(messageId)?.get(emoji);
    return Boolean(myId && list?.some((r) => r.user_id === myId));
  };

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const scrollToMessage = useCallback((id: string) => {
    document.getElementById(`chat-msg-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, []);

  // Ao entrar: posiciona no fim e marca como visto.
  useEffect(() => {
    scrollToBottom('auto');
    atBottomRef.current = true;
    prevCountRef.current = messages.length;
    markChatSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ao chegar mensagem nova: auto-scroll se estiver no fim, senão mostra o atalho.
  useEffect(() => {
    const grew = messages.length > prevCountRef.current;
    prevCountRef.current = messages.length;
    if (grew) {
      if (atBottomRef.current) scrollToBottom('smooth');
      else setShowNewMsg(true);
    }
    markChatSeen();
  }, [messages, scrollToBottom]);

  // Limpeza do gravador ao desmontar.
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        cancelRef.current = true;
        rec.stop();
      }
    };
  }, []);

  // Indicador "está digitando..." via Supabase Realtime Broadcast (não grava nada no banco).
  useEffect(() => {
    if (isDemo) return;
    const sb = getSupabase();
    const channel = sb.channel('righub-chat');
    channel
      .on('broadcast', { event: 'typing' }, (message) => {
        const incoming = message.payload as { userId?: string; nick?: string } | null;
        const userId = incoming?.userId;
        if (!userId || userId === myId) return;
        setTypingIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
        const timeouts = typingTimeoutsRef.current;
        const existing = timeouts.get(userId);
        if (existing !== undefined) window.clearTimeout(existing);
        const handle = window.setTimeout(() => {
          timeouts.delete(userId);
          setTypingIds((prev) => prev.filter((id) => id !== userId));
        }, 3500);
        timeouts.set(userId, handle);
      })
      .subscribe();
    typingChannelRef.current = channel;
    const timeouts = typingTimeoutsRef.current;
    return () => {
      typingChannelRef.current = null;
      timeouts.forEach((handle) => window.clearTimeout(handle));
      timeouts.clear();
      void sb.removeChannel(channel);
    };
  }, [isDemo, myId]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    atBottomRef.current = near;
    if (near) setShowNewMsg(false);
  };

  /* ----------------------------- Texto ----------------------------- */

  /** Avisa a galera (broadcast) que o usuário está digitando, com throttle de ~2s. */
  const notifyTyping = useCallback(() => {
    if (isDemo || !profile) return;
    const channel = typingChannelRef.current;
    if (!channel) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 2000) return;
    lastTypingSentRef.current = now;
    void channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: profile.id, nick: profile.nick },
    });
  }, [isDemo, profile]);

  const handleSendText = async () => {
    const value = text.trim();
    if (!value || !profile || sending) return;
    const command = parseCommandInput(value);
    const content = command ? serializeCommand(command) : value;
    setSending(true);
    try {
      await createChatMessage({
        user_id: profile.id,
        type: 'text',
        content,
        reply_to_id: replyTo?.id ?? null,
      });
      if (replyTo && replyTo.user_id !== profile.id) {
        try {
          await createNotification({
            recipient_id: replyTo.user_id,
            actor_id: profile.id,
            type: 'reply',
            title: `${profile.nick} respondeu tua mensagem no chat`,
            link: '/chat',
          });
        } catch {
          // A notificação nunca deve quebrar o envio da mensagem.
        }
      }
      setText('');
      setReplyTo(null);
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui enviar a mensagem.');
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendText();
    }
  };

  /* --------------------------- Figurinhas --------------------------- */

  const handleSendSticker = async (sticker: Sticker) => {
    if (!profile || sending) return;
    setSending(true);
    try {
      await createChatMessage({
        user_id: profile.id,
        type: 'image',
        content: '[sticker]',
        media_url: sticker.image_url,
        file_name: sticker.name,
        reply_to_id: replyTo?.id ?? null,
      });
      setStickerOpen(false);
      setReplyTo(null);
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui enviar a figurinha.');
    } finally {
      setSending(false);
    }
  };

  /* ------------------------ Enquete (comando) ------------------------ */

  const handleEnqueteVote = async (option: string) => {
    if (!profile || sending) return;
    try {
      await createChatMessage({
        user_id: profile.id,
        type: 'text',
        content: `votou em “${option}”`,
        reply_to_id: null,
      });
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui registrar o voto.');
    }
  };

  /* ----------------------------- Foto ----------------------------- */

  const handleImagePicked = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Escolhe um arquivo de imagem.');
      return;
    }
    const compressed = await compressImage(file);
    setImageCaption('');
    setImageDraft({ file: compressed, url: URL.createObjectURL(compressed) });
  };

  const closeImageDraft = () => {
    if (imageDraft) URL.revokeObjectURL(imageDraft.url);
    setImageDraft(null);
    setImageCaption('');
  };

  const confirmSendImage = async () => {
    if (!imageDraft || !profile) return;
    setSending(true);
    try {
      const url = await dataService.uploadChatMedia(imageDraft.file, profile.id);
      await createChatMessage({
        user_id: profile.id,
        type: 'image',
        content: imageCaption.trim() || null,
        media_url: url,
        file_name: imageDraft.file.name,
        file_size: imageDraft.file.size,
        mime_type: imageDraft.file.type || null,
        reply_to_id: replyTo?.id ?? null,
      });
      closeImageDraft();
      setReplyTo(null);
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui enviar a foto.');
    } finally {
      setSending(false);
    }
  };

  /* ---------------------------- Arquivo ---------------------------- */

  const handleDocPicked = async (file: File) => {
    if (!profile) return;
    if (file.size > MAX_FILE_BYTES) {
      toast.error(`Arquivo grande demais (máx. 10 MB). Esse tem ${formatFileSize(file.size)}.`);
      return;
    }
    setSending(true);
    try {
      const url = await dataService.uploadChatMedia(file, profile.id);
      await createChatMessage({
        user_id: profile.id,
        type: 'file',
        media_url: url,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type || null,
        reply_to_id: replyTo?.id ?? null,
      });
      setReplyTo(null);
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui enviar o arquivo.');
    } finally {
      setSending(false);
    }
  };

  /* ----------------------------- Áudio ----------------------------- */

  const sendAudioBlob = async (blob: Blob, duration: number) => {
    if (!profile) return;
    setSending(true);
    try {
      const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
      const file = new File([blob], `audio-${Date.now()}.${ext}`, { type: blob.type || 'audio/webm' });
      const url = await dataService.uploadChatMedia(file, profile.id);
      await createChatMessage({
        user_id: profile.id,
        type: 'audio',
        media_url: url,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type,
        audio_duration: duration,
        reply_to_id: replyTo?.id ?? null,
      });
      setReplyTo(null);
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom('smooth'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui enviar o áudio.');
    } finally {
      setSending(false);
    }
  };

  const stopRecording = useCallback((cancel: boolean) => {
    cancelRef.current = cancel;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current = null;
    setRecording(false);
  }, []);

  const startRecording = async () => {
    if (!profile) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error('Seu navegador não deixa gravar áudio aqui.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickAudioMime();
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (cancelRef.current) {
          cancelRef.current = false;
          return;
        }
        const type = rec.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        void sendAudioBlob(blob, recordSecondsRef.current);
      };
      recordSecondsRef.current = 0;
      setRecordSeconds(0);
      setRecording(true);
      mediaRecorderRef.current = rec;
      rec.start();
      timerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= MAX_AUDIO_SECONDS) {
          toast.info('Limite de 2 minutos atingido, enviando o áudio...');
          stopRecording(false);
        }
      }, 1000);
    } catch {
      toast.error('Não consegui acessar o microfone. Confere a permissão ou se está em HTTPS.');
    }
  };

  /* ----------------------------- Apagar ----------------------------- */

  const handleDelete = async (m: ChatMessage) => {
    if (!window.confirm('Apagar essa mensagem pro grupo?')) return;
    try {
      await deleteChatMessage(m.id, m.media_url);
      toast.info('Mensagem apagada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui apagar a mensagem.');
    }
  };

  /* ------------------------- Reações e fixar ------------------------- */

  const handleReact = async (messageId: string, emoji: string) => {
    if (!profile) return;
    try {
      await toggleChatReaction(messageId, profile.id, emoji);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui reagir.');
    }
  };

  const handlePinToggle = async (m: ChatMessage) => {
    if (!profile) return;
    const isPinned = chatPinned?.message_id === m.id;
    try {
      await pinChatMessage(isPinned ? null : m.id, profile.id);
      toast.info(isPinned ? 'Mensagem desafixada.' : 'Mensagem fixada no topo.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui fixar a mensagem.');
    }
  };

  /* ----------------------------- Render ----------------------------- */

  const rows = messages.map((m, i) => {
    const prev = messages[i - 1];
    const newDay = !prev || !sameDay(prev.created_at, m.created_at);
    const continuation = Boolean(
      prev &&
        !newDay &&
        prev.user_id === m.user_id &&
        new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 2 * 60 * 1000,
    );
    return { m, newDay, continuation };
  });

  return (
    <div className="relative flex flex-col h-[calc(100dvh-12rem)] min-h-[440px] md:h-[calc(100dvh-8.5rem)] glass rounded-lg overflow-hidden">
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-outline bg-surface-card/80 backdrop-blur-xl">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-primary shrink-0">
            <MessageCircle size={20} />
          </span>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-on-surface truncate">Chat da Tropa</h1>
            <div className="flex items-center gap-2 flex-wrap">
              {isDemo ? (
                <span className="inline-flex items-center gap-1 font-mono text-mono-sm text-on-surface-muted">
                  <span className="w-1.5 h-1.5 rounded-full bg-warning" />
                  Modo Demo
                </span>
              ) : chatLive ? (
                <span className="inline-flex items-center gap-1 font-mono text-mono-sm text-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                  Ao vivo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-mono-sm text-on-surface-muted">
                  <span className="w-1.5 h-1.5 rounded-full bg-on-surface-muted" />
                  Conectando...
                </span>
              )}
              <span className="font-mono text-mono-sm text-on-surface-muted">• {participants} na conversa</span>
            </div>
          </div>
        </div>
      </header>

      <div className="shrink-0 border-b border-outline bg-surface-card/70 px-3 sm:px-4 py-2">
        <PresenceBar bare />
      </div>

      {pinnedMessage && (
        <div className="shrink-0 flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-outline bg-surface-elevated/70 backdrop-blur-xl">
          <Pin size={14} className="text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="block font-label text-label-sm text-primary">
              {profileById(pinnedMessage.user_id)?.nick ?? 'Alguém'}
            </span>
            <span className="block font-body text-body-sm text-on-surface-secondary truncate">
              {previewText(pinnedMessage)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => scrollToMessage(pinnedMessage.id)}
            className="shrink-0 px-2 py-1 rounded-full border border-outline font-mono text-mono-sm text-on-surface-secondary hover:text-primary hover:border-primary transition-colors duration-state-change"
            aria-label="Ir para a mensagem fixada"
          >
            ir
          </button>
          {profile && (
            <button
              type="button"
              onClick={() => void handlePinToggle(pinnedMessage)}
              className="p-1 rounded-full text-on-surface-muted hover:text-danger shrink-0"
              aria-label="Desafixar mensagem"
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 flex flex-col gap-1"
      >
        {messages.length === 0 ? (
          <div className="w-full my-auto">
            <EmptyState
              icon={<MessageCircle size={24} />}
              title="Nenhuma mensagem ainda"
              description="Manda a primeira mensagem pra galera da panela!"
            />
          </div>
        ) : (
          rows.map(({ m, newDay, continuation }) => {
            const mine = m.user_id === myId;
            const sender = profileById(m.user_id);
            const parent = m.reply_to_id ? messages.find((x) => x.id === m.reply_to_id) ?? null : null;
            const parentAuthor = parent ? profileById(parent.user_id) : null;
            const summary = reactionSummary(m.id);
            const isPinned = chatPinned?.message_id === m.id;
            const cmd = parseCommandContent(m.content);
            const isSticker = m.type === 'image' && m.content === '[sticker]';
            return (
              <div key={m.id} id={`chat-msg-${m.id}`}>
                {newDay && (
                  <div className="flex justify-center my-3">
                    <span className="px-3 py-1 rounded-full bg-surface-elevated border border-outline font-mono text-mono-sm text-on-surface-secondary">
                      {dayLabel(m.created_at)}
                    </span>
                  </div>
                )}
                <div className={`group flex items-end gap-2 ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
                  {mine || continuation ? (
                    <div className="w-8 shrink-0" />
                  ) : (
                    <Avatar nick={sender?.nick} url={sender?.avatar_url} size={32} />
                  )}

                  <div className={`flex flex-col max-w-[78%] sm:max-w-[68%] ${mine ? 'items-end' : 'items-start'}`}>
                    {!mine && !continuation && (
                      <span className="px-1 mb-0.5 font-label text-label-sm text-on-surface-secondary">
                        {sender?.nick ?? 'Alguém'}
                      </span>
                    )}
                    <div
                      className={`relative ${
                        isSticker
                          ? 'bg-transparent'
                          : `rounded-lg px-3 py-2 border ${
                              mine
                                ? 'bg-primary-container/60 border-primary/30 text-on-surface'
                                : 'bg-surface-elevated/80 border-outline text-on-surface'
                            }`
                      }`}
                    >
                      {parent && (
                        <div
                          className={`mb-1.5 rounded-md border-l-2 px-2 py-1 ${
                            mine ? 'border-primary bg-black/20' : 'border-secondary bg-black/20'
                          }`}
                        >
                          <span className="block font-label text-label-sm text-primary">
                            {parentAuthor?.nick ?? 'Alguém'}
                          </span>
                          <span className="block font-body text-body-sm text-on-surface-secondary truncate">
                            {previewText(parent)}
                          </span>
                        </div>
                      )}

                      {m.type === 'image' && m.media_url && (
                        <button
                          type="button"
                          onClick={() => setLightbox(m.media_url)}
                          className={isSticker ? 'block' : 'block mb-1 rounded-md overflow-hidden border border-outline'}
                        >
                          <img
                            src={m.media_url}
                            alt={isSticker ? m.file_name ?? 'Figurinha' : m.content ?? 'Foto'}
                            className={isSticker ? 'w-28 h-28 object-contain' : 'max-w-full max-h-72 object-cover'}
                            loading="lazy"
                          />
                        </button>
                      )}

                      {m.type === 'audio' && m.media_url && (
                        <AudioPlayer src={m.media_url} durationHint={m.audio_duration} />
                      )}

                      {m.type === 'file' && m.media_url && (
                        <FileCard url={m.media_url} name={m.file_name} size={m.file_size} mime={m.mime_type} />
                      )}

                      {cmd ? (
                        <CommandMessage payload={cmd} onEnqueteVote={(opt) => void handleEnqueteVote(opt)} />
                      ) : (
                        m.content &&
                        !isSticker && (
                          <p className="font-body text-body-md whitespace-pre-wrap break-words">{m.content}</p>
                        )
                      )}

                      <div className="flex items-center justify-end gap-1 mt-0.5">
                        <span className="font-mono text-[10px] text-on-surface-muted">{formatClock(m.created_at)}</span>
                      </div>
                    </div>

                    {summary.length > 0 && (
                      <div className={`flex flex-wrap gap-1 mt-1 ${mine ? 'justify-end' : 'justify-start'}`}>
                        {summary.map(({ emoji, count, mine: reacted }) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              if (profile) void handleReact(m.id, emoji);
                            }}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border font-mono text-[10px] transition-colors duration-state-change ${
                              reacted
                                ? 'border-primary text-primary bg-primary/10'
                                : 'border-outline text-on-surface-secondary bg-surface-elevated'
                            }`}
                            aria-label={`Reação ${emoji}`}
                          >
                            <span>{emoji}</span>
                            <span className="tabular-nums">{count}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 self-center opacity-70 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-state-change">
                    {profile && (
                      <>
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => void handleReact(m.id, emoji)}
                            className={`px-1 py-0.5 rounded-full leading-none transition-colors duration-state-change ${
                              hasMyReaction(m.id, emoji) ? 'bg-primary/15 ring-1 ring-primary' : 'hover:bg-surface-elevated'
                            }`}
                            aria-label={`Reagir com ${emoji}`}
                          >
                            <span className="text-[13px]">{emoji}</span>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => void handlePinToggle(m)}
                          className={`p-1 rounded-full ${
                            isPinned ? 'text-primary' : 'text-on-surface-muted hover:text-primary'
                          }`}
                          aria-label={isPinned ? 'Desafixar' : 'Fixar'}
                        >
                          <Pin size={15} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo(m);
                        textareaRef.current?.focus();
                      }}
                      className="p-1 rounded-full text-on-surface-muted hover:text-primary"
                      aria-label="Responder"
                    >
                      <Reply size={15} />
                    </button>
                    {mine && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(m)}
                        className="p-1 rounded-full text-on-surface-muted hover:text-danger"
                        aria-label="Apagar"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {showNewMsg && (
        <button
          type="button"
          onClick={() => {
            atBottomRef.current = true;
            setShowNewMsg(false);
            scrollToBottom('smooth');
          }}
          className="absolute left-1/2 -translate-x-1/2 bottom-24 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-md shadow-lg"
        >
          <ArrowDown size={14} />
          Novas mensagens
        </button>
      )}

      <div className="shrink-0 border-t border-outline bg-surface-card/80 backdrop-blur-xl px-3 sm:px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {typingLabel && (
          <p className="mb-2 flex items-center gap-1.5 font-body text-body-sm text-on-surface-muted">
            <span className="flex gap-0.5">
              <span className="w-1 h-1 rounded-full bg-on-surface-muted animate-bounce" />
              <span className="w-1 h-1 rounded-full bg-on-surface-muted animate-bounce [animation-delay:150ms]" />
              <span className="w-1 h-1 rounded-full bg-on-surface-muted animate-bounce [animation-delay:300ms]" />
            </span>
            {typingLabel}
          </p>
        )}
        {profile ? (
          recording ? (
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-danger animate-pulse shrink-0" />
              <span className="font-mono text-mono-md text-on-surface tabular-nums">{formatDuration(recordSeconds)}</span>
              <span className="font-label text-label-md text-on-surface-secondary flex-1">Gravando áudio...</span>
              <button
                type="button"
                onClick={() => stopRecording(true)}
                className="p-2 rounded-full text-on-surface-muted hover:text-danger"
                aria-label="Cancelar gravação"
              >
                <Trash2 size={18} />
              </button>
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="p-2.5 rounded-full bg-primary text-on-primary shrink-0"
                aria-label="Enviar áudio"
              >
                <Send size={18} />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {replyTo && (
                <div className="flex items-center gap-2 rounded-md border-l-2 border-primary bg-surface-elevated px-3 py-1.5">
                  <div className="min-w-0 flex-1">
                    <span className="block font-label text-label-sm text-primary">
                      {profileById(replyTo.user_id)?.nick ?? 'Alguém'}
                    </span>
                    <span className="block font-body text-body-sm text-on-surface-secondary truncate">
                      {previewText(replyTo)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="p-1 text-on-surface-muted hover:text-on-surface"
                    aria-label="Cancelar resposta"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {commandSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {commandSuggestions.map((h) => (
                    <button
                      key={h.cmd}
                      type="button"
                      onClick={() => {
                        setText(h.example);
                        requestAnimationFrame(() => {
                          resizeTextarea();
                          textareaRef.current?.focus();
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-outline bg-surface-elevated font-mono text-mono-sm text-on-surface-secondary hover:text-primary hover:border-primary transition-colors duration-state-change"
                      title={h.desc}
                    >
                      <span className="text-primary">{h.cmd}</span>
                      <span className="hidden sm:inline">{h.desc}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="relative flex items-end gap-2">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setStickerOpen(false);
                      setAttachmentOpen((v) => !v);
                    }}
                    className="p-2.5 rounded-full text-on-surface-secondary hover:text-primary"
                    aria-label="Anexar"
                  >
                    <Paperclip size={20} />
                  </button>
                  {attachmentOpen && (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-10 cursor-default"
                        aria-label="Fechar menu"
                        onClick={() => setAttachmentOpen(false)}
                      />
                      <div className="absolute bottom-14 left-0 z-20 glass rounded-lg p-1.5 flex flex-col gap-1 min-w-[168px] shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setAttachmentOpen(false);
                            imageInputRef.current?.click();
                          }}
                          className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-surface-elevated text-left font-body text-body-md text-on-surface"
                        >
                          <ImageIcon size={16} className="text-primary" /> Foto
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAttachmentOpen(false);
                            docInputRef.current?.click();
                          }}
                          className="flex items-center gap-2 px-3 py-2 rounded-md hover:bg-surface-elevated text-left font-body text-body-md text-on-surface"
                        >
                          <FileText size={16} className="text-secondary" /> Arquivo
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentOpen(false);
                      setStickerOpen((v) => !v);
                    }}
                    className="p-2.5 rounded-full text-on-surface-secondary hover:text-primary"
                    aria-label="Figurinhas"
                  >
                    <StickerIcon size={20} />
                  </button>
                  {stickerOpen && (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-10 cursor-default"
                        aria-label="Fechar figurinhas"
                        onClick={() => setStickerOpen(false)}
                      />
                      <StickerPicker
                        onPick={(s) => void handleSendSticker(s)}
                        onManage={() => navigate('/extras')}
                        onClose={() => setStickerOpen(false)}
                      />
                    </>
                  )}
                </div>

                <textarea
                  ref={textareaRef}
                  value={text}
                  rows={1}
                  onChange={(e) => {
                    setText(e.target.value);
                    resizeTextarea();
                    notifyTyping();
                  }}
                  onKeyDown={onKeyDown}
                  placeholder="Manda a real pra tropa..."
                  className="input flex-1 resize-none max-h-32 leading-6"
                />

                {text.trim() ? (
                  <button
                    type="button"
                    onClick={() => void handleSendText()}
                    disabled={sending}
                    className="p-2.5 rounded-full bg-primary text-on-primary disabled:opacity-50 shrink-0"
                    aria-label="Enviar"
                  >
                    <Send size={20} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    disabled={sending}
                    className="p-2.5 rounded-full bg-surface-elevated border border-outline text-on-surface hover:text-primary disabled:opacity-50 shrink-0"
                    aria-label="Gravar áudio"
                  >
                    <Mic size={20} />
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="font-body text-body-sm text-on-surface-secondary">
              Você está no modo leitura. Entra pra conversar com a tropa.
            </p>
            <button type="button" onClick={() => navigate('/login')} className="btn-primary shrink-0">
              Entrar pra conversar
            </button>
          </div>
        )}
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImagePicked(f);
          e.target.value = '';
        }}
      />
      <input
        ref={docInputRef}
        type="file"
        accept={ACCEPT_FILES}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleDocPicked(f);
          e.target.value = '';
        }}
      />

      <Modal open={Boolean(imageDraft)} onClose={closeImageDraft} title="Enviar foto">
        {imageDraft && (
          <div className="flex flex-col gap-gutter-md">
            <img
              src={imageDraft.url}
              alt="Prévia"
              className="w-full max-h-[50dvh] object-contain rounded-md border border-outline bg-surface"
            />
            <input
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              placeholder="Legenda (opcional)"
              className="input"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeImageDraft} className="btn-secondary">
                Cancelar
              </button>
              <button type="button" onClick={() => void confirmSendImage()} disabled={sending} className="btn-primary">
                <Send size={16} />
                Enviar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {lightbox && (
        <div
          className="fixed inset-0 z-[60] bg-surface/95 backdrop-blur-md flex flex-col"
          onClick={() => setLightbox(null)}
        >
          <div className="flex items-center justify-end gap-2 p-4">
            <a
              href={lightbox}
              target="_blank"
              rel="noreferrer"
              download
              onClick={(e) => e.stopPropagation()}
              className="btn-secondary"
            >
              <Download size={16} />
              Baixar
            </a>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="btn-ghost !p-2 rounded-full"
              aria-label="Fechar"
            >
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 overflow-auto" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox} alt="Foto" className="max-w-full max-h-full object-contain rounded-md" />
          </div>
        </div>
      )}
    </div>
  );
}

/* ----------------------------- Player de áudio ----------------------------- */

function AudioPlayer({ src, durationHint }: { src: string; durationHint: number | null }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [total, setTotal] = useState(durationHint ?? 0);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) void a.play();
    else a.pause();
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = ref.current;
    if (!a || !total) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    a.currentTime = ratio * total;
    setCurrent(ratio * total);
  };

  const pct = total > 0 ? Math.min(100, (current / total) * 100) : 0;

  return (
    <div className="flex items-center gap-2.5 min-w-[210px] max-w-[260px] py-0.5">
      <button
        type="button"
        onClick={toggle}
        className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0"
        aria-label={playing ? 'Pausar' : 'Reproduzir'}
      >
        {playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
      </button>
      <div className="flex-1 flex flex-col gap-1">
        <div onClick={seek} className="relative h-1.5 rounded-full bg-black/25 cursor-pointer">
          <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between font-mono text-[10px] text-on-surface-muted">
          <span className="tabular-nums">{formatDuration(current)}</span>
          <span className="tabular-nums">{formatDuration(total)}</span>
        </div>
      </div>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setTotal(d);
        }}
      />
    </div>
  );
}

/* ----------------------------- Card de arquivo ----------------------------- */

function FileCard({
  url,
  name,
  size,
  mime,
}: {
  url: string;
  name: string | null;
  size: number | null;
  mime: string | null;
}) {
  const Icon = fileIconFor(name, mime);
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      download
      className="flex items-center gap-3 min-w-[212px] max-w-[280px] rounded-md border border-outline bg-black/20 p-2.5 hover:border-primary transition-colors duration-state-change"
    >
      <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-primary shrink-0">
        <Icon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-label text-label-md text-on-surface truncate">{name ?? 'Arquivo'}</p>
        <p className="font-mono text-[10px] text-on-surface-muted">{formatFileSize(size)}</p>
      </div>
      <Download size={15} className="text-on-surface-muted shrink-0" />
    </a>
  );
}
