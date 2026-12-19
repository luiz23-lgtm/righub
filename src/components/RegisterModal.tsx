import { useNavigate } from 'react-router-dom';
import { Gamepad2, LayoutGrid, Megaphone, Monitor, Tag } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useAuthGuard } from '../hooks/useAuthGuard';

interface RegisterModalProps {
  open: boolean;
  onClose: () => void;
}

export function RegisterModal({ open, onClose }: RegisterModalProps) {
  const navigate = useNavigate();
  const guard = useAuthGuard();

  const go = (to: string, message?: string) => {
    if (!guard(message)) {
      onClose();
      return;
    }
    onClose();
    navigate(to);
  };

  const options = [
    {
      icon: Monitor,
      title: 'Lançar meu PC / Novo Upgrade',
      desc: 'Sobe a foto do PC, preenche o que lembrar e entra no ranking.',
      accent: 'text-primary',
      onClick: () => go('/setups/new'),
    },
    {
      icon: Tag,
      title: 'Postar Achado / Promo',
      desc: 'Achou GPU, SSD ou RAM em preço bom? Registra no Radar.',
      accent: 'text-success',
      onClick: () => go('/radar?new=price'),
    },
    {
      icon: LayoutGrid,
      title: 'Mandar no Mural',
      desc: 'Dream build, ideia, enquete ou frase mítica da panela.',
      accent: 'text-secondary',
      onClick: () => go('/mural?new=1'),
    },
    {
      icon: Gamepad2,
      title: 'Adicionar jogo',
      desc: 'Marca o que tu quer jogar, está jogando ou já zerou.',
      accent: 'text-warning',
      onClick: () => go('/jogos?new=1'),
    },
    {
      icon: Megaphone,
      title: 'Publicar aviso',
      desc: 'Recado rápido pra panela: vou sumir, voltei, PC parado ou importante.',
      accent: 'text-danger',
      onClick: () => go('/avisos?new=1'),
    },
  ];

  return (
    <Modal open={open} onClose={onClose} title="O que vamos registrar?">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((opt) => (
          <button
            key={opt.title}
            type="button"
            onClick={opt.onClick}
            className="text-left glass card-hover rounded-lg p-4 flex flex-col gap-2.5"
          >
            <span className={`w-10 h-10 rounded-md bg-surface-elevated border border-outline flex items-center justify-center ${opt.accent}`}>
              <opt.icon size={20} />
            </span>
            <span className="font-title text-title-md text-on-surface">{opt.title}</span>
            <span className="font-body text-body-sm text-on-surface-secondary">{opt.desc}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
