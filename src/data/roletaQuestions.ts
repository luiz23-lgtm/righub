/** Perguntas da Roleta da Resenha ("Puxa Assunto"). */
export const ROLETA_QUESTIONS: string[] = [
  'Se caísse R$ 500 na conta hoje, o que trocava no PC?',
  'Qual foi o maior micão de hardware que tu já comprou?',
  'Vídeo integrado ou esperar 6 meses pela GPU dos sonhos?',
  'Qual jogo você zerou e ainda sente falta?',
  'RGB aceso ou setup 100% apagado? Defenda.',
  'Qual peça você trocou e se arrependeu amargamente?',
  'Se pudesse roubar uma peça do setup de alguém da panela, qual seria?',
  'Qual foi a melhor compra custo-benefício da tua vida?',
  'Windows, Linux ou dual boot? Escolha uma e justifique.',
  'Qual jogo você platina de novo agora mesmo, sem pensar?',
  'Quanto tempo aguenta sem olhar promoção de GPU?',
  'Qual periférico tu troca por último e por quê?',
  'Cadeira gamer ou cadeira de bar de plástico: qual a mais honesta?',
  'Qual foi o setup mais feio que já montou (e você tirava foto)?',
  'Se a panela fosse um time de esports, qual seria teu papel?',
  'Monitor 60 Hz ou RAM 8 GB? Escolha o mal menor.',
  'Qual upgrade você faria hoje se dinheiro não fosse problema?',
  'Qual jogo a panela toda deveria jogar junto esse fim de semana?',
];

export function sortearPergunta(seedAnterior?: string): string {
  if (ROLETA_QUESTIONS.length === 0) return 'Bora jogar algo, a resenha tá no modo silencioso.';
  let pick = ROLETA_QUESTIONS[Math.floor(Math.random() * ROLETA_QUESTIONS.length)];
  if (seedAnterior && ROLETA_QUESTIONS.length > 1) {
    let guard = 0;
    while (pick === seedAnterior && guard < 10) {
      pick = ROLETA_QUESTIONS[Math.floor(Math.random() * ROLETA_QUESTIONS.length)];
      guard += 1;
    }
  }
  return pick;
}
