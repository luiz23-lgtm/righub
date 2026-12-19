import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Cpu, ImagePlus, Loader2, X } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { dataService } from '../services/dataService';
import { clampInt, cleanText, parsePrice } from '../utils/formatters';
import type { BadgeTeam, Peripherals, SetupCategory } from '../types';

const BADGE_TEAMS: BadgeTeam[] = ['#TeamAMD', '#TeamIntel', '#TeamNVIDIA', '#SniperDePromo'];

const CHAIRS = [
  'Cadeira Gamer',
  'Cadeira de Escritório',
  'Cadeira de bar de plástico',
  'Banquinho de madeira',
  'Sofá / cama',
];

interface FormState {
  title: string;
  photo_url: string | null;
  category: SetupCategory;
  cpu: string;
  gpu: string;
  motherboard: string;
  ram_gb: string;
  ram_info: string;
  storage_info: string;
  psu: string;
  cooler: string;
  case_name: string;
  monitor_name: string;
  monitor_hz: string;
  total_cost: string;
  badge_team: BadgeTeam | '';
  chair_preset: string;
  mouse: string;
  keyboard: string;
  headset: string;
  best_buy: string;
  worst_buy: string;
  playing_now: string;
  last_cleaning_date: string;
  has_rgb: boolean;
  has_dual_boot: boolean;
}

const EMPTY: FormState = {
  title: '',
  photo_url: null,
  category: 'igpu',
  cpu: '',
  gpu: '',
  motherboard: '',
  ram_gb: '',
  ram_info: '',
  storage_info: '',
  psu: '',
  cooler: '',
  case_name: '',
  monitor_name: '',
  monitor_hz: '',
  total_cost: '',
  badge_team: '',
  chair_preset: '',
  mouse: '',
  keyboard: '',
  headset: '',
  best_buy: '',
  worst_buy: '',
  playing_now: '',
  last_cleaning_date: '',
  has_rgb: false,
  has_dual_boot: false,
};

export function SetupForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { setupById, createSetup, updateSetup, addActivity } = useData();
  const { profile, isVisitor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [moreOpen, setMoreOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const existing = id ? setupById(id) : null;

  useEffect(() => {
    if (!existing) return;
    const p: Peripherals = existing.peripherals ?? {};
    setForm({
      title: existing.title,
      photo_url: existing.photo_url,
      category: existing.category,
      cpu: existing.cpu,
      gpu: existing.gpu ?? '',
      motherboard: existing.motherboard ?? '',
      ram_gb: existing.ram_gb !== null ? String(existing.ram_gb) : '',
      ram_info: existing.ram_info ?? '',
      storage_info: existing.storage_info ?? '',
      psu: existing.psu ?? '',
      cooler: existing.cooler ?? '',
      case_name: existing.case_name ?? '',
      monitor_name: existing.monitor_name ?? '',
      monitor_hz: existing.monitor_hz !== null ? String(existing.monitor_hz) : '',
      total_cost: existing.total_cost !== null ? String(existing.total_cost) : '',
      badge_team: existing.badge_team ?? '',
      chair_preset: existing.chair_preset ?? '',
      mouse: p.mouse ?? '',
      keyboard: p.keyboard ?? '',
      headset: p.headset ?? '',
      best_buy: existing.best_buy ?? '',
      worst_buy: existing.worst_buy ?? '',
      playing_now: existing.playing_now ?? '',
      last_cleaning_date: existing.last_cleaning_date ?? '',
      has_rgb: existing.has_rgb,
      has_dual_boot: existing.has_dual_boot,
    });
  }, [existing]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  if (isVisitor || !profile) {
    return (
      <PageHeader
        title="Entrar pra lançar teu PC"
        subtitle="Esse cadastro é self-service. Entra na panela pra liberar."
        actions={
          <button type="button" onClick={() => navigate('/login')} className="btn-primary">
            Entrar
          </button>
        }
      />
    );
  }

  if (editing && !existing) {
    return (
      <PageHeader
        title="Setup não encontrado"
        subtitle="Esse PC pode ter sido apagado."
        actions={
          <button type="button" onClick={() => navigate('/setups')} className="btn-secondary">
            Voltar pra garagem
          </button>
        }
      />
    );
  }

  const handlePhoto = async (file: File) => {
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const url = await dataService.uploadPhoto(compressed, 'setups');
      set('photo_url', url);
      toast.success('Foto carregada!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui subir a foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = cleanText(form.title);
    const cpu = cleanText(form.cpu);
    if (!title) {
      toast.error('Dá um nome pro teu PC pelo menos.');
      return;
    }
    if (!cpu) {
      toast.error('Diz qual é o processador (CPU) que tá no PC.');
      return;
    }

    const peripherals: Peripherals = {
      mouse: cleanText(form.mouse) || null,
      keyboard: cleanText(form.keyboard) || null,
      headset: cleanText(form.headset) || null,
      monitor: cleanText(form.monitor_name) || null,
    };

    const gpu = cleanText(form.gpu);
    const category: SetupCategory = form.category === 'notebook' ? 'notebook' : gpu ? 'gpu' : 'igpu';

    const payload = {
      user_id: profile.id,
      title,
      photo_url: form.photo_url,
      badge_team: form.badge_team || null,
      category,
      cpu,
      gpu: gpu || null,
      motherboard: cleanText(form.motherboard) || null,
      ram_gb: clampInt(form.ram_gb, 1, 512),
      ram_info: cleanText(form.ram_info) || null,
      storage_info: cleanText(form.storage_info) || null,
      psu: cleanText(form.psu) || null,
      cooler: cleanText(form.cooler) || null,
      case_name: cleanText(form.case_name) || null,
      monitor_name: cleanText(form.monitor_name) || null,
      monitor_hz: clampInt(form.monitor_hz, 30, 1000),
      total_cost: parsePrice(form.total_cost),
      chair_preset: cleanText(form.chair_preset) || null,
      peripherals,
      best_buy: cleanText(form.best_buy) || null,
      worst_buy: cleanText(form.worst_buy) || null,
      playing_now: cleanText(form.playing_now) || null,
      last_cleaning_date: form.last_cleaning_date || null,
      game_overrides: existing?.game_overrides ?? null,
      has_rgb: form.has_rgb,
      has_dual_boot: form.has_dual_boot,
    };

    setBusy(true);
    try {
      if (editing && id) {
        await updateSetup(id, payload);
        await addActivity(profile.id, 'status', `atualizou o setup "${title}"`, id);
        toast.success('Setup atualizado!');
        navigate(`/setups/${id}`);
      } else {
        const created = await createSetup(payload);
        await addActivity(profile.id, 'status', `lançou o PC "${title}" na garagem`, created.id);
        toast.success('PC lançado na garagem!');
        navigate(`/setups/${created.id}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não consegui salvar o setup.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={editing ? 'Editar meu PC' : 'Lançar meu PC'}
        subtitle="Preenche só o que lembrar. Dá pra completar depois."
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
        <div className="lg:col-span-1 glass rounded-lg p-5 flex flex-col gap-3 turbo-rgb">
          <span className="label-text">Foto do PC (opcional)</span>
          <div className="relative aspect-video rounded-md bg-surface-elevated border border-outline flex items-center justify-center overflow-hidden">
            {form.photo_url ? (
              <>
                <img src={form.photo_url} alt="Prévia do setup" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => set('photo_url', null)}
                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-surface/85 backdrop-blur-md border border-outline flex items-center justify-center text-on-surface"
                  aria-label="Remover foto"
                >
                  <X size={16} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 text-on-surface-muted">
                {uploading ? <Loader2 size={24} className="animate-spin" /> : <Cpu size={26} />}
                <span className="font-label text-label-sm">{uploading ? 'Comprimindo...' : 'Sem foto ainda'}</span>
              </div>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handlePhoto(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="btn-secondary w-full justify-center"
          >
            <ImagePlus size={16} />
            {form.photo_url ? 'Trocar foto' : 'Subir foto'}
          </button>
          <p className="font-body text-body-sm text-on-surface-muted">
            A imagem é comprimida no celular antes de subir. Foto é sempre opcional.
          </p>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-gutter-lg">
          <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
            <h2 className="section-title">Básico</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="label-text">Nome do setup *</span>
                <input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Ex: PC do Tonik Strak" className="input" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">Processador (CPU) *</span>
                <input value={form.cpu} onChange={(e) => set('cpu', e.target.value)} placeholder="Ex: Ryzen 5 5600GT" className="input" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">GPU / Placa de vídeo</span>
                <div className="flex gap-2">
                  <input value={form.gpu} onChange={(e) => set('gpu', e.target.value)} placeholder="Ex: RTX 4060" className="input" />
                  <button type="button" onClick={() => set('gpu', '')} className="btn-ghost shrink-0 !border !border-outline">
                    Integrado
                  </button>
                </div>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">Memória RAM (GB)</span>
                <input value={form.ram_gb} onChange={(e) => set('ram_gb', e.target.value)} inputMode="numeric" placeholder="Ex: 16" className="input" />
                <span className="font-body text-body-sm text-on-surface-muted">Opcional, mas melhora teu cálculo no ranking.</span>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">RAM (detalhes)</span>
                <input value={form.ram_info} onChange={(e) => set('ram_info', e.target.value)} placeholder="Ex: 16 GB (2x8) DDR4 3200" className="input" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">Categoria</span>
                <select value={form.category} onChange={(e) => set('category', e.target.value as SetupCategory)} className="input">
                  <option value="igpu">Desktop — Vídeo Integrado</option>
                  <option value="gpu">Desktop — GPU Dedicada</option>
                  <option value="notebook">Notebook</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="label-text">Selo do time</span>
                <select value={form.badge_team} onChange={(e) => set('badge_team', e.target.value as BadgeTeam | '')} className="input">
                  <option value="">Sem selo</option>
                  {BADGE_TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="label-text">Jogando atualmente</span>
                <input value={form.playing_now} onChange={(e) => set('playing_now', e.target.value)} placeholder="Ex: Fortnite, GTA RP..." className="input" />
              </label>
            </div>
          </section>

          <section className="glass rounded-lg p-5 flex flex-col gap-gutter-md turbo-rgb">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="flex items-center justify-between w-full text-left"
            >
              <span className="section-title">Mais peças e detalhes (tudo opcional)</span>
              <span className="font-label text-label-md text-primary">{moreOpen ? 'Fechar' : 'Expandir'}</span>
            </button>

            {moreOpen && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-1">
                <Field label="Placa-mãe" value={form.motherboard} onChange={(v) => set('motherboard', v)} placeholder="Ex: B550M Aorus Elite" />
                <Field label="Armazenamento (SSD/HD)" value={form.storage_info} onChange={(v) => set('storage_info', v)} placeholder="Ex: SSD 1 TB NVMe" />
                <Field label="Fonte" value={form.psu} onChange={(v) => set('psu', v)} placeholder="Ex: 600W 80 Plus" />
                <Field label="Cooler / Water Cooler" value={form.cooler} onChange={(v) => set('cooler', v)} placeholder="Ex: Water Cooler 240mm" />
                <Field label="Gabinete" value={form.case_name} onChange={(v) => set('case_name', v)} placeholder="Ex: Mancer CV500L" />
                <Field label="Monitor (nome)" value={form.monitor_name} onChange={(v) => set('monitor_name', v)} placeholder="Ex: Ninja Tenseigan" />
                <Field label="Monitor (Hz)" value={form.monitor_hz} onChange={(v) => set('monitor_hz', v)} placeholder="Ex: 180" inputMode="numeric" />
                <Field label="Valor aproximado gasto (R$)" value={form.total_cost} onChange={(v) => set('total_cost', v)} placeholder="Ex: 3500" inputMode="decimal" />
                <Field label="Melhor compra 🏆" value={form.best_buy} onChange={(v) => set('best_buy', v)} placeholder="Ex: GPU em promoção maluca" />
                <Field label="Maior furada 🤡" value={form.worst_buy} onChange={(v) => set('worst_buy', v)} placeholder="Ex: Fonte genérica" />
                <label className="flex flex-col gap-1.5">
                  <span className="label-text">Cadeira & Preset</span>
                  <select value={form.chair_preset} onChange={(e) => set('chair_preset', e.target.value)} className="input">
                    <option value="">Não informado</option>
                    {CHAIRS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <Field label="Mouse" value={form.mouse} onChange={(v) => set('mouse', v)} placeholder="Ex: Logitech G203" />
                <Field label="Teclado" value={form.keyboard} onChange={(v) => set('keyboard', v)} placeholder="Ex: Redragon Kumara" />
                <Field label="Headset" value={form.headset} onChange={(v) => set('headset', v)} placeholder="Ex: HyperX Cloud II" />
                <label className="flex flex-col gap-1.5">
                  <span className="label-text">Última limpeza / pasta térmica</span>
                  <input type="date" value={form.last_cleaning_date} onChange={(e) => set('last_cleaning_date', e.target.value)} className="input" />
                </label>
                <div className="flex flex-col gap-3">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input type="checkbox" checked={form.has_rgb} onChange={(e) => set('has_rgb', e.target.checked)} className="rounded-sm bg-surface-elevated border-outline-strong text-primary" />
                    <span className="font-body text-body-md text-on-surface">Tem RGB?</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input type="checkbox" checked={form.has_dual_boot} onChange={(e) => set('has_dual_boot', e.target.checked)} className="rounded-sm bg-surface-elevated border-outline-strong text-primary" />
                    <span className="font-body text-body-md text-on-surface">Faz dual boot?</span>
                  </label>
                </div>
              </div>
            )}
          </section>

          <div className="flex flex-col sm:flex-row gap-3">
            <button type="submit" disabled={busy} className="btn-primary !py-2.5 !text-label-lg flex-1 justify-center">
              {busy ? 'Salvando...' : editing ? 'Salvar alterações' : 'Lançar na garagem'}
            </button>
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary justify-center">
              Cancelar
            </button>
          </div>
        </div>
      </form>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputMode?: 'numeric' | 'decimal';
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="label-text">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} className="input" />
    </label>
  );
}

async function compressImage(file: File): Promise<File> {
  try {
    const mod = await import('browser-image-compression');
    const compress = mod.default;
    return await compress(file, { maxWidthOrHeight: 1280, maxSizeMB: 0.4, useWebWorker: true });
  } catch {
    return file;
  }
}
