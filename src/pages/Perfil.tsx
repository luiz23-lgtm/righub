import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flame, Gamepad2, Download, ImagePlus, LayoutGrid, LogOut, Pencil, RefreshCw, RotateCcw, Sparkles, UserCog } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { GameIdsEditor } from '../components/GameIds';
import { XpBar } from '../components/Xp';
import { InstallAppButton } from '../components/InstallAppButton';
import { dataService } from '../services/dataService';
import { ARCHETYPE_EMOJI, ARCHETYPE_LABELS, QUIZ_QUESTIONS, archetypeFromAnswers } from '../data/quizQuestions';
import { formatDate } from '../utils/formatters';
import { xpForUser } from '../utils/xp';
import type { ArchetypeId } from '../types';

const STATUS_OPTIONS = [
  '🟢 On pro play',
  '🔧 Desmontando pra limpar',
  '😭 Tela azul agora há pouco',
  '🌡️ Fritando a 90°C',
  '💸 Juntando pra GPU',
];

/** Comprime a foto de perfil antes de subir (avatar leve e rápido de carregar). */
async function compressAvatar(file: File): Promise<File> {
  try {
    const mod = await import('browser-image-compression');
    const compress = mod.default;
    return await compress(file, { maxWidthOrHeight: 512, maxSizeMB: 0.2, useWebWorker: true });
  } catch {
    return file;
  }
}

export function Perfil() {
  const { profile, isDemo, signOut, switchDemoUser, resetDemo, setStatusTag, setArchetype, setAvatar, updateNick } = useAuth();
  const { profiles, setups, wishlist, games, upgrades, priceLogs, posts, setupComments, refresh } = useData();
  const { turbo, toggleTurbo } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingNick, setEditingNick] = useState(false);
  const [nickDraft, setNickDraft] = useState('');
  const [savingNick, setSavingNick] = useState(false);

  if (!profile) {
    return (
      <PageHeader
        title="Entrar no RigHub"
        subtitle="Entra pra ver teu perfil, wishlist e arquétipo."
        actions={
          <button type="button" onClick={() => navigate('/login')} className="btn-primary">
            Entrar
          </button>
        }
      />
    );
  }

  const mySetup = setups.find((s) => s.user_id === profile.id) ?? null;
  const myWishlist = mySetup ? wishlist.filter((w) => w.setup_id === mySetup.id) : [];
  const myGames = games.filter((g) => g.user_id === profile.id);
  const xp = xpForUser(profile.id, { setups, upgrades, games, priceLogs, posts, comments: setupComments });

  const startNickEdit = () => {
    setNickDraft(profile.nick);
    setEditingNick(true);
  };

  const handleSaveNick = async () => {
    const value = nickDraft.trim();
    if (!value) {
      toast.error('O nick não pode ficar vazio.');
      return;
    }
    setSavingNick(true);
    try {
      await updateNick(value);
      toast.success('Nick atualizado!');
      setEditingNick(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui atualizar o nick.');
    } finally {
      setSavingNick(false);
    }
  };

  const handleAvatar = async (file: File) => {
    setUploading(true);
    try {
      const compressed = await compressAvatar(file);
      const url = await dataService.uploadPhoto(compressed, 'avatars');
      await setAvatar(url);
      await refresh();
      toast.success('Foto de perfil atualizada!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui subir a foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleTurbo = () => {
    toggleTurbo();
    if (!turbo) toast.success('Overclock ativado: +15% de FPS no navegador!');
  };

  const handleSignOut = async () => {
    await signOut();
    toast.info('Saiu da panela. Volta logo!');
    navigate('/login');
  };

  return (
    <>
      <PageHeader
        title="Meu PC"
        subtitle={isDemo ? 'Modo Demo ativo (dados no navegador)' : 'Conectado ao Supabase'}
        actions={
          <>
            <InstallAppButton />
            <Link to="/baixar" className="btn-secondary">
              <Download size={16} />
              <span className="hidden sm:inline">Baixar App</span>
            </Link>
            <button type="button" onClick={handleSignOut} className="btn-secondary">
              <LogOut size={16} />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </>
        }
      />

      <section className="glass rounded-lg p-5 flex flex-col sm:flex-row items-center sm:items-start gap-gutter-lg turbo-rgb">
        <div className="flex flex-col items-center gap-3">
          <Avatar nick={profile.nick} url={profile.avatar_url} size={96} ring />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleAvatar(file);
              e.target.value = '';
            }}
          />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn-secondary">
            <ImagePlus size={15} />
            {uploading ? 'Subindo...' : 'Trocar foto'}
          </button>
        </div>

        <div className="flex-1 flex flex-col gap-gutter-md w-full">
          <div className="flex flex-col gap-1">
            {editingNick ? (
              <div className="flex flex-col gap-2 max-w-sm">
                <input
                  className="input"
                  value={nickDraft}
                  onChange={(e) => setNickDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveNick();
                    if (e.key === 'Escape') setEditingNick(false);
                  }}
                  autoFocus
                />
                <div className="flex gap-2">
                  <button type="button" onClick={handleSaveNick} disabled={savingNick} className="btn-primary">
                    Salvar
                  </button>
                  <button type="button" onClick={() => setEditingNick(false)} className="btn-secondary">
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-headline-md text-on-surface">{profile.nick}</h2>
                <button
                  type="button"
                  onClick={startNickEdit}
                  aria-label="Editar nick"
                  title="Trocar meu nick"
                  className="text-on-surface-muted hover:text-primary transition-colors duration-state-change"
                >
                  <Pencil size={15} />
                </button>
              </div>
            )}
            <p className="font-body text-body-sm text-on-surface-muted">Na panela desde {formatDate(profile.created_at)}</p>
          </div>

          {profile.archetype ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-3 py-1 rounded-full bg-secondary-container/50 text-on-secondary-container font-label text-label-md">
                {ARCHETYPE_EMOJI[profile.archetype]} {ARCHETYPE_LABELS[profile.archetype]}
              </span>
              <button type="button" onClick={() => setQuizOpen(true)} className="font-label text-label-md text-primary hover:underline">
                Refazer quiz
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setQuizOpen(true)} className="btn-violet self-start">
              <Sparkles size={16} />
              Descobrir meu arquétipo de PC
            </button>
          )}

          <label className="flex flex-col gap-1.5 max-w-sm">
            <span className="label-text">Meu status agora</span>
            <select
              value={profile.status_tag ?? STATUS_OPTIONS[0]}
              onChange={async (e) => {
                await setStatusTag(e.target.value);
                toast.success('Status atualizado!');
              }}
              className="input"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-3 cursor-pointer select-none">
            <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface">
              <Flame size={15} className="text-secondary" /> Turbo RGB (+15% FPS)
            </span>
            <button
              type="button"
              onClick={handleTurbo}
              aria-pressed={turbo}
              className={`w-11 h-6 rounded-full border relative transition-colors duration-state-change ${turbo ? 'bg-primary-container border-primary' : 'bg-surface-elevated border-outline'}`}
            >
              <span className={`absolute top-0.5 w-4.5 h-4.5 rounded-full transition-transform duration-state-change ${turbo ? 'translate-x-5 bg-primary' : 'translate-x-0.5 bg-on-surface-muted'}`} style={{ width: 18, height: 18 }} />
            </button>
          </label>

          <div className="border-t border-outline pt-gutter-md">
            <XpBar result={xp} />
          </div>

          <div className="border-t border-outline pt-gutter-md">
            <GameIdsEditor ids={profile.game_ids} />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <StatCard icon={<UserCog size={18} />} label="Meu setup" value={mySetup ? mySetup.title : 'Não lançado'} to={mySetup ? `/setups/${mySetup.id}` : '/setups/new'} cta={mySetup ? 'Ver setup' : 'Lançar meu PC'} />
        <StatCard icon={<Gamepad2 size={18} />} label="Jogos registrados" value={`${myGames.length}`} to="/jogos" cta="Ver Jogos" />
        <StatCard icon={<Sparkles size={18} />} label="Wishlist" value={`${myWishlist.length} peça(s)`} to={mySetup ? `/setups/${mySetup.id}` : '/setups/new'} cta="Ver lista" />
        <StatCard icon={<LayoutGrid size={18} />} label="Extras da Tropa" value="Wrapped & cia" to="/extras" cta="Abrir Extras" />
      </div>

      {isDemo && (
        <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
          <div className="flex items-center gap-2.5">
            <RefreshCw size={18} className="text-warning" />
            <h3 className="section-title">Ferramentas do Modo Demo</h3>
          </div>
          <p className="font-body text-body-sm text-on-surface-secondary">
            No Modo Demo os dados ficam no navegador. Troca de usuário pra testar como outro membro ou reseta tudo.
          </p>
          <div className="flex flex-wrap gap-2">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={async () => {
                  await switchDemoUser(p.id);
                  toast.info(`Agora tu é ${p.nick} (Modo Demo).`);
                }}
                className={`pill ${p.id === profile.id ? 'pill-active' : 'pill-idle'}`}
              >
                {p.nick}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={async () => {
              await resetDemo();
              toast.success('Dados de exemplo restaurados!');
            }}
            className="btn-secondary self-start"
          >
            <RotateCcw size={15} />
            Resetar dados demo
          </button>
        </section>
      )}

      <QuizModal
        open={quizOpen}
        onClose={() => setQuizOpen(false)}
        onDone={async (archetype) => {
          await setArchetype(archetype);
          toast.success(`Arquétipo salvo: ${ARCHETYPE_LABELS[archetype]}!`);
          setQuizOpen(false);
        }}
      />
    </>
  );
}

function StatCard({ icon, label, value, to, cta }: { icon: React.ReactNode; label: string; value: string; to: string; cta: string }) {
  return (
    <Link to={to} className="glass card-hover rounded-lg p-5 flex flex-col gap-2.5 turbo-rgb">
      <span className="w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center text-primary">{icon}</span>
      <div>
        <p className="label-text">{label}</p>
        <p className="font-title text-title-md text-on-surface truncate">{value}</p>
      </div>
      <span className="font-label text-label-md text-primary">{cta} →</span>
    </Link>
  );
}

function QuizModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (a: ArchetypeId) => Promise<void> }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<ArchetypeId[]>([]);

  const reset = () => {
    setStep(0);
    setAnswers([]);
  };

  const question = QUIZ_QUESTIONS[step];

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Qual seu arquétipo de PC?"
    >
      {question ? (
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between font-mono text-mono-sm text-on-surface-muted">
            <span>
              Pergunta {step + 1}/{QUIZ_QUESTIONS.length}
            </span>
          </div>
          <p className="font-title text-title-lg text-on-surface">{question.question}</p>
          <div className="flex flex-col gap-2">
            {question.options.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={async () => {
                  const next = [...answers, opt.archetype];
                  if (step + 1 < QUIZ_QUESTIONS.length) {
                    setAnswers(next);
                    setStep(step + 1);
                  } else {
                    await onDone(archetypeFromAnswers(next));
                    reset();
                  }
                }}
                className="text-left rounded-md bg-surface-elevated border border-outline hover:border-primary hover:bg-surface-card px-4 py-3 font-body text-body-md text-on-surface transition-colors duration-state-change"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="font-body text-body-md text-on-surface-secondary">Algo deu errado no quiz. Tenta de novo.</p>
      )}
    </Modal>
  );
}
