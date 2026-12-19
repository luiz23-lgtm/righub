import type { ArchetypeId, QuizQuestion } from '../types';

export const ARCHETYPE_LABELS: Record<ArchetypeId, string> = {
  sniper: 'Sniper de Promo da Madrugada',
  sommelier: 'Sommelier de FPS',
  gambiarra: 'Rei da Gambiarra',
  cable: 'Maníaco do Cable Management',
  minimalista: 'Minimalista do Custo-Benefício',
};

export const ARCHETYPE_EMOJI: Record<ArchetypeId, string> = {
  sniper: '🎯',
  sommelier: '🍷',
  gambiarra: '🔩',
  cable: '🧵',
  minimalista: '🍃',
};

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: 'Caísse um cupom de 30% na madrugada, o que tu faz?',
    options: [
      { label: 'Levanto às 3h e garanto o preço errado', archetype: 'sniper' },
      { label: 'Testo o FPS antes de comprar', archetype: 'sommelier' },
      { label: 'Resolvo com fita isolante e um cabo velho', archetype: 'gambiarra' },
      { label: 'Só compro se deixar o gabinete simétrico', archetype: 'cable' },
      { label: 'Passo, tô feliz com o que tenho', archetype: 'minimalista' },
    ],
  },
  {
    id: 2,
    question: 'Chegou peça nova no correio. Primeira coisa que tu faz?',
    options: [
      { label: 'Confiro se a promo valeu mesmo', archetype: 'sniper' },
      { label: 'Rodo o benchmark e posto o gráfico', archetype: 'sommelier' },
      { label: 'Instalo do jeito que der, depois ajeito', archetype: 'gambiarra' },
      { label: 'Desmonto tudo pra passar cabo escondido', archetype: 'cable' },
      { label: 'Reavalio se era mesmo necessário', archetype: 'minimalista' },
    ],
  },
  {
    id: 3,
    question: 'Como tá o cable management do teu PC agora?',
    options: [
      { label: 'O que importa é o desconto', archetype: 'sniper' },
      { label: 'Bonito, pra foto com RGB aceso', archetype: 'sommelier' },
      { label: 'Parece um ninho de rato, sem julgamentos', archetype: 'gambiarra' },
      { label: 'Certinho, abraçadeira em cada cabo', archetype: 'cable' },
      { label: 'O mínimo possível de cabos, sempre', archetype: 'minimalista' },
    ],
  },
  {
    id: 4,
    question: 'Teu maior orgulho no setup é...',
    options: [
      { label: 'Comprei a GPU pela metade do preço', archetype: 'sniper' },
      { label: 'Rodo tudo no ultra com FPS cravado', archetype: 'sommelier' },
      { label: 'Revivi uma peça que era pra estar no lixo', archetype: 'gambiarra' },
      { label: 'Nenhum cabo à vista', archetype: 'cable' },
      { label: 'Gastei pouco e roda tudo', archetype: 'minimalista' },
    ],
  },
  {
    id: 5,
    question: 'Sonho de consumo pro futuro?',
    options: [
      { label: 'Achados em preço errado toda semana', archetype: 'sniper' },
      { label: 'O setup mais bonito do ranking', archetype: 'sommelier' },
      { label: 'Uma bancada cheia de peças sobrando', archetype: 'gambiarra' },
      { label: 'Gabinete vitrine impecável', archetype: 'cable' },
      { label: 'Um PC silencioso e eficiente', archetype: 'minimalista' },
    ],
  },
];

export function archetypeFromAnswers(answers: ArchetypeId[]): ArchetypeId {
  const counts = new Map<ArchetypeId, number>();
  for (const a of answers) counts.set(a, (counts.get(a) ?? 0) + 1);
  let best: ArchetypeId = 'minimalista';
  let bestCount = -1;
  for (const [key, value] of counts) {
    if (value > bestCount) {
      best = key;
      bestCount = value;
    }
  }
  return best;
}
