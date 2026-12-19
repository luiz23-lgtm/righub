import type {
  Activity,
  AppNotification,
  BoardInteraction,
  BoardPost,
  CallRsvp,
  CallSession,
  ChatMessage,
  ChatPinned,
  ChatReaction,
  Game,
  GameInterest,
  MonthlyVote,
  Notice,
  NoticeAck,
  PriceLog,
  Profile,
  Reaction,
  Setup,
  SetupComment,
  Upgrade,
  WishlistItem,
} from '../types';

/** Estrutura completa do banco de demonstração (Modo Demo / localStorage). */
export interface DemoDB {
  profiles: Profile[];
  setups: Setup[];
  upgrades: Upgrade[];
  wishlist: WishlistItem[];
  priceLogs: PriceLog[];
  boardPosts: BoardPost[];
  boardInteractions: BoardInteraction[];
  monthlyVotes: MonthlyVote[];
  reactions: Reaction[];
  activities: Activity[];
  games: Game[];
  gameInterests: GameInterest[];
  chatMessages: ChatMessage[];
  notices: Notice[];
  noticeAcks: NoticeAck[];
  chatReactions: ChatReaction[];
  chatPinned: ChatPinned[];
  callSessions: CallSession[];
  callRsvps: CallRsvp[];
  setupComments: SetupComment[];
  notifications: AppNotification[];
}

const now = Date.now();
const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
const min = 60 * 1000;
const hour = 60 * min;
const day = 24 * hour;

export const DEMO_USER_ID = 'u-tonik';

/** Gera uma cópia nova (e profunda) dos dados de exemplo. */
export function buildSeedData(): DemoDB {
  const profiles: Profile[] = [
    {
      id: 'u-tonik',
      nick: 'Tonik Strak',
      avatar_url: null,
      status_tag: '💸 Juntando pra GPU',
      archetype: 'sniper',
      game_ids: { steam: 'tonik_strak', discord: 'tonik#5512', riot: 'TonikStrak#BR1' },
      is_admin: true,
      created_at: iso(120 * day),
    },
    {
      id: 'u-lucas',
      nick: 'Lucas',
      avatar_url: null,
      status_tag: '🟢 On pro play',
      archetype: 'sommelier',
      game_ids: { steam: 'lucas_gtarp', epic: 'lucass', discord: 'lucas#0001' },
      is_admin: false,
      created_at: iso(110 * day),
    },
    {
      id: 'u-pedro',
      nick: 'Pedro',
      avatar_url: null,
      status_tag: '🟢 On pro play',
      archetype: 'cable',
      game_ids: null,
      is_admin: false,
      created_at: iso(95 * day),
    },
    {
      id: 'u-rafa',
      nick: 'Rafa',
      avatar_url: null,
      status_tag: '🔧 Desmontando pra limpar',
      archetype: 'gambiarra',
      game_ids: { psn: 'rafa_gambiarra' },
      is_admin: false,
      created_at: iso(80 * day),
    },
  ];

  const setups: Setup[] = [
    {
      id: 's-tonik',
      user_id: 'u-tonik',
      title: 'PC do Tonik Strak',
      photo_url: null,
      badge_team: '#TeamAMD',
      category: 'igpu',
      cpu: 'Ryzen 5 5600GT',
      gpu: null,
      motherboard: 'B550M Aorus Elite',
      ram_gb: 16,
      ram_info: '16 GB (2x8) DDR4 3200 MHz Dual Channel',
      storage_info: 'SSD 1 TB Kingston NVMe',
      psu: 'PCYES Shocker 600W',
      cooler: 'Water Cooler Husky Icy Comet WT550',
      case_name: 'Mancer CV500L',
      monitor_name: 'Ninja Tenseigan',
      monitor_hz: 180,
      total_cost: null,
      chair_preset: 'Cadeira de bar de plástico',
      peripherals: { mouse: 'Attack Shark X11', keyboard: 'Redragon Fizz', headset: 'HyperX Cloud II', monitor: 'Ninja Tenseigan 180Hz' },
      best_buy: 'SSD 1 TB NVMe na promoção da madrugada',
      worst_buy: 'Kit de fans RGB que durou um mês',
      playing_now: 'Fortnite',
      last_cleaning_date: iso(4 * 30 * day).slice(0, 10),
      game_overrides: { 'GTA RP': '60 FPS sofrido' },
      has_rgb: true,
      has_dual_boot: true,
      updated_at: iso(18 * min),
      created_at: iso(120 * day),
    },
    {
      id: 's-lucas',
      user_id: 'u-lucas',
      title: 'Rig do Lucas',
      photo_url: null,
      badge_team: '#TeamNVIDIA',
      category: 'gpu',
      cpu: 'Ryzen 7 5700X3D',
      gpu: 'RX 7700 XT',
      motherboard: 'B650M PG Riptide',
      ram_gb: 32,
      ram_info: '32 GB (2x16) DDR5 6000 MHz',
      storage_info: 'SSD 2 TB NVMe Gen4',
      psu: 'Corsair CX750M 750W',
      cooler: 'DeepCool AK620',
      case_name: 'Lian Li Lancool 216',
      monitor_name: 'LG UltraGear',
      monitor_hz: 180,
      total_cost: 9200,
      chair_preset: 'Cadeira Gamer',
      peripherals: { mouse: 'Logitech G Pro X', keyboard: 'Keychron K2', headset: 'SteelSeries Arctis 7' },
      best_buy: 'RX 7700 XT no menor preço em 90 dias',
      worst_buy: null,
      playing_now: 'GTA RP',
      last_cleaning_date: iso(60 * day).slice(0, 10),
      game_overrides: {},
      has_rgb: true,
      has_dual_boot: false,
      updated_at: iso(2 * day),
      created_at: iso(110 * day),
    },
    {
      id: 's-pedro',
      user_id: 'u-pedro',
      title: 'Notebook do Pedro',
      photo_url: null,
      badge_team: null,
      category: 'igpu',
      cpu: 'Ryzen 5 3500U',
      gpu: null,
      motherboard: null,
      ram_gb: null,
      ram_info: null,
      storage_info: null,
      psu: null,
      cooler: null,
      case_name: null,
      monitor_name: null,
      monitor_hz: null,
      total_cost: null,
      chair_preset: null,
      peripherals: null,
      best_buy: null,
      worst_buy: null,
      playing_now: null,
      last_cleaning_date: null,
      game_overrides: null,
      has_rgb: false,
      has_dual_boot: false,
      updated_at: iso(20 * day),
      created_at: iso(95 * day),
    },
    {
      id: 's-rafa',
      user_id: 'u-rafa',
      title: 'Setup desequilibrado do Rafa',
      photo_url: null,
      badge_team: '#TeamAMD',
      category: 'gpu',
      cpu: 'Ryzen 5 4600G',
      gpu: 'RTX 4070',
      motherboard: 'A520M',
      ram_gb: 8,
      ram_info: '8 GB DDR4 2666 MHz Single Channel',
      storage_info: 'HD 1 TB 7200 RPM',
      psu: 'Genérica 500W',
      cooler: 'Cooler box',
      case_name: 'Gabinete genérico sem airflow',
      monitor_name: 'Monitor antigo',
      monitor_hz: 60,
      total_cost: 6500,
      chair_preset: 'Cadeira de bar de plástico',
      peripherals: { mouse: 'Mouse de escritório', keyboard: 'Teclado de membrana antigo' },
      best_buy: 'RTX 4070 usada por um preço surreal',
      worst_buy: 'Não trocar a fonte até hoje',
      playing_now: 'Red Dead Redemption 2',
      last_cleaning_date: iso(15 * 30 * day).slice(0, 10),
      game_overrides: {},
      has_rgb: false,
      has_dual_boot: false,
      updated_at: iso(6 * hour),
      created_at: iso(80 * day),
    },
  ];

  const upgrades: Upgrade[] = [
    {
      id: 'up-1',
      setup_id: 's-tonik',
      user_id: 'u-tonik',
      part_category: 'Monitor',
      old_part: 'Monitor 60 Hz',
      new_part: 'Ninja Tenseigan 180 Hz',
      price_paid: 899,
      photo_before_url: null,
      photo_after_url: null,
      note: 'feat: finalmente enxergando os bonecos no Valorant',
      created_at: iso(12 * day),
    },
    {
      id: 'up-2',
      setup_id: 's-tonik',
      user_id: 'u-tonik',
      part_category: 'RAM',
      old_part: '8 GB Single Channel',
      new_part: '16 GB Dual Channel',
      price_paid: 240,
      photo_before_url: null,
      photo_after_url: null,
      note: 'perf: vídeo integrado agradeceu demais o dual channel',
      created_at: iso(34 * day),
    },
    {
      id: 'up-3',
      setup_id: 's-tonik',
      user_id: 'u-tonik',
      part_category: 'Build',
      old_part: null,
      new_part: 'Build inicial (Ryzen 5 5600GT)',
      price_paid: 2281,
      photo_before_url: null,
      photo_after_url: null,
      note: 'init: saindo do notebook da firma',
      created_at: iso(120 * day),
    },
    {
      id: 'up-4',
      setup_id: 's-rafa',
      user_id: 'u-rafa',
      part_category: 'GPU',
      old_part: 'GT 1030',
      new_part: 'RTX 4070',
      price_paid: 2800,
      photo_before_url: null,
      photo_after_url: null,
      note: 'feat: GPU boa num PC que ainda usa HD. Coragem.',
      created_at: iso(45 * day),
    },
  ];

  const wishlist: WishlistItem[] = [
    {
      id: 'w-1',
      setup_id: 's-tonik',
      user_id: 'u-tonik',
      name: 'RX 7600 8GB',
      target_price: 1800,
      category: 'GPU',
      store_url: null,
      purchased: false,
      created_at: iso(30 * day),
    },
    {
      id: 'w-2',
      setup_id: 's-tonik',
      user_id: 'u-tonik',
      name: 'RX 9060 XT 16GB',
      target_price: 2500,
      category: 'GPU',
      store_url: null,
      purchased: false,
      created_at: iso(20 * day),
    },
    {
      id: 'w-3',
      setup_id: 's-tonik',
      user_id: 'u-tonik',
      name: 'Segundo Monitor',
      target_price: 550,
      category: 'Monitor',
      store_url: null,
      purchased: false,
      created_at: iso(10 * day),
    },
  ];

  const priceLogs: PriceLog[] = [
    { id: 'p-1', user_id: 'u-lucas', part_name: 'RX 7600 8GB', normalized_key: 'rx7600', store: 'KaBuM!', price: 1789, url: null, created_at: iso(90 * day) },
    { id: 'p-2', user_id: 'u-lucas', part_name: 'RX 7600 8GB', normalized_key: 'rx7600', store: 'Pichau', price: 1849, url: null, created_at: iso(60 * day) },
    { id: 'p-3', user_id: 'u-tonik', part_name: 'RX 7600 8GB', normalized_key: 'rx7600', store: 'Terabyte', price: 1750, url: null, created_at: iso(30 * day) },
    { id: 'p-4', user_id: 'u-tonik', part_name: 'RX 7600 8GB', normalized_key: 'rx7600', store: 'KaBuM!', price: 1699, url: null, created_at: iso(7 * day) },
    { id: 'p-5', user_id: 'u-tonik', part_name: 'SSD 1 TB Kingston NVMe', normalized_key: 'ssd1tbkingston', store: 'KaBuM!', price: 429, url: null, created_at: iso(50 * day) },
    { id: 'p-6', user_id: 'u-lucas', part_name: 'SSD 1 TB Kingston NVMe', normalized_key: 'ssd1tbkingston', store: 'Pichau', price: 399, url: null, created_at: iso(25 * day) },
    { id: 'p-7', user_id: 'u-lucas', part_name: 'SSD 1 TB Kingston NVMe', normalized_key: 'ssd1tbkingston', store: 'AliExpress', price: 349, url: null, created_at: iso(5 * day) },
    { id: 'p-8', user_id: 'u-tonik', part_name: 'RAM 16 GB DDR4 3200', normalized_key: 'ram16ddr43200', store: 'KaBuM!', price: 289, url: null, created_at: iso(40 * day) },
    { id: 'p-9', user_id: 'u-lucas', part_name: 'RAM 16 GB DDR4 3200', normalized_key: 'ram16ddr43200', store: 'Mercado Livre', price: 259, url: null, created_at: iso(15 * day) },
    { id: 'p-10', user_id: 'u-lucas', part_name: 'RAM 16 GB DDR4 3200', normalized_key: 'ram16ddr43200', store: 'Pichau', price: 245, url: null, created_at: iso(3 * day) },
  ];

  const boardPosts: BoardPost[] = [
    {
      id: 'b-1',
      user_id: 'u-lucas',
      type: 'dream',
      title: 'Projeto SFF 10 Litros (2027)',
      content: 'Máquina pequena, silenciosa e potente. Objetivo: caber na mochila.',
      metadata: {
        budget: 6300,
        items: [
          { label: 'Gabinete Cooler Master NR200P', done: true },
          { label: 'Fonte SFX 750W Modular', done: true },
          { label: 'RX 7700 XT Dual Fan', done: false },
          { label: 'Placa-mãe B650I ITX', done: false },
        ],
      },
      created_at: iso(5 * day),
    },
    {
      id: 'b-2',
      user_id: 'u-pedro',
      type: 'idea',
      title: 'Bot de achados no Telegram',
      content: 'Micro-SaaS que monitora KaBuM, Pichau e Terabyte a cada 5 min e dispara alerta com gráfico de histórico real.',
      metadata: { tags: ['#Python', '#Bot', '#SaaS'] },
      created_at: iso(3 * hour),
    },
    {
      id: 'b-3',
      user_id: 'u-tonik',
      type: 'idea',
      title: 'Clube de aluguel de GPU entre a panela',
      content: 'Todo mundo tem uma GPU sobrando na gaveta. E se a gente emprestasse por temporada?',
      metadata: { tags: ['#Ideia', '#Comunidade'] },
      created_at: iso(2 * day),
    },
    {
      id: 'b-4',
      user_id: 'u-lucas',
      type: 'poll',
      title: 'Qual GPU fecha o melhor custo-benefício abaixo de R$ 1.850 hoje?',
      content: null,
      metadata: {
        options: [
          { label: 'RX 7600 8GB (R$ 1.789)', votes: 4 },
          { label: 'RTX 4060 em promo relâmpago', votes: 2 },
          { label: 'Segurar no vídeo integrado até 2027', votes: 1 },
        ],
        closesAt: iso(-4 * day),
      },
      created_at: iso(3 * day),
    },
    {
      id: 'b-5',
      user_id: 'u-tonik',
      type: 'quote',
      title: 'Comprei um monitor 180 Hz primeiro porque o olho não precisa de placa de vídeo pra admirar o cursor do mouse a 180 FPS.',
      content: null,
      metadata: { emoji: '🖥️' },
      created_at: iso(40 * day),
    },
    {
      id: 'b-6',
      user_id: 'u-rafa',
      type: 'quote',
      title: 'Fonte genérica é igual ex: só dá problema quando você menos espera.',
      content: null,
      metadata: { emoji: '⚡' },
      created_at: iso(15 * day),
    },
  ];

  const boardInteractions: BoardInteraction[] = [
    { id: 'bi-1', post_id: 'b-2', user_id: 'u-tonik', interaction_type: 'join_idea', choice: null, created_at: iso(2 * hour) },
    { id: 'bi-2', post_id: 'b-2', user_id: 'u-lucas', interaction_type: 'join_idea', choice: null, created_at: iso(90 * min) },
    { id: 'bi-3', post_id: 'b-3', user_id: 'u-pedro', interaction_type: 'join_idea', choice: null, created_at: iso(1 * day) },
    { id: 'bi-4', post_id: 'b-4', user_id: 'u-tonik', interaction_type: 'poll_vote', choice: 'RX 7600 8GB (R$ 1.789)', created_at: iso(2 * day) },
    { id: 'bi-5', post_id: 'b-4', user_id: 'u-lucas', interaction_type: 'poll_vote', choice: 'RX 7600 8GB (R$ 1.789)', created_at: iso(2 * day) },
  ];

  const monthlyVotes: MonthlyVote[] = [
    { id: 'mv-1', voter_id: 'u-tonik', setup_id: 's-lucas', month_key: new Date(now).toISOString().slice(0, 7), created_at: iso(6 * day) },
  ];

  const reactions: Reaction[] = [
    { id: 'r-1', target_type: 'news', target_id: 'n-rtx5060', user_id: 'u-tonik', emoji: '🤡', created_at: iso(2 * hour) },
    { id: 'r-2', target_type: 'news', target_id: 'n-rtx5060', user_id: 'u-lucas', emoji: '🔥', created_at: iso(2 * hour) },
    { id: 'r-3', target_type: 'post', target_id: 'b-2', user_id: 'u-pedro', emoji: '🔥', created_at: iso(1 * hour) },
  ];

  const activities: Activity[] = [
    { id: 'a-1', user_id: 'u-tonik', action_type: 'status', summary: 'atualizou o status para 💸 Juntando pra GPU', ref_id: 's-tonik', created_at: iso(18 * min) },
    { id: 'a-2', user_id: 'u-lucas', action_type: 'promo', summary: 'registrou promo: RX 7600 por R$ 1.789 na KaBuM!', ref_id: 'p-1', created_at: iso(1 * hour) },
    { id: 'a-3', user_id: 'u-pedro', action_type: 'post', summary: 'criou um post no Mural: Bot de achados no Telegram', ref_id: 'b-2', created_at: iso(3 * hour) },
    { id: 'a-4', user_id: 'u-rafa', action_type: 'upgrade', summary: 'trocou a pasta térmica e registrou commit no setup', ref_id: 's-rafa', created_at: iso(1 * day) },
    { id: 'a-5', user_id: 'u-lucas', action_type: 'ranking', summary: 'assumiu o #1 na liga Power Score', ref_id: 's-lucas', created_at: iso(2 * day) },
  ];

  const games: Game[] = [
    {
      id: 'g-fortnite',
      user_id: 'u-tonik',
      title: 'Fortnite',
      status: 'playing',
      platform: 'PC',
      genre: 'FPS',
      cover_url: null,
      price: null,
      is_coop: true,
      rating: 4,
      comment: 'Voltando a pegar o jeito no modo construção.',
      played_at: iso(1 * day),
      created_at: iso(6 * day),
    },
    {
      id: 'g-gtarp',
      user_id: 'u-lucas',
      title: 'GTA RP',
      status: 'recent',
      platform: 'Crossplay',
      genre: 'RP',
      cover_url: null,
      price: null,
      is_coop: true,
      rating: 5,
      comment: 'A panela toda na mesma city, isso é ouro.',
      played_at: iso(2 * day),
      created_at: iso(10 * day),
    },
    {
      id: 'g-rdr2',
      user_id: 'u-tonik',
      title: 'Red Dead Redemption 2',
      status: 'finished',
      platform: 'PC',
      genre: 'História',
      cover_url: null,
      price: 199,
      is_coop: false,
      rating: 5,
      comment: 'Zerei ontem, absurdo.',
      played_at: iso(3 * day),
      created_at: iso(12 * day),
    },
    {
      id: 'g-minecraft',
      user_id: 'u-pedro',
      title: 'Minecraft',
      status: 'want',
      platform: 'Crossplay',
      genre: 'Co-op',
      cover_url: null,
      price: 129,
      is_coop: true,
      rating: null,
      comment: 'Bora montar um servidor da tropa com mods.',
      played_at: iso(4 * day),
      created_at: iso(4 * day),
    },
    {
      id: 'g-gangbeasts',
      user_id: 'u-rafa',
      title: 'Gang Beasts',
      status: 'want',
      platform: 'Console',
      genre: 'Co-op',
      cover_url: null,
      price: 59,
      is_coop: true,
      rating: null,
      comment: 'Zoeira garantida pra 4 pessoas no sofá.',
      played_at: iso(5 * day),
      created_at: iso(5 * day),
    },
  ];

  const gameInterests: GameInterest[] = [
    { id: 'gi-1', game_id: 'g-fortnite', user_id: 'u-lucas', created_at: iso(2 * day) },
    { id: 'gi-2', game_id: 'g-fortnite', user_id: 'u-pedro', created_at: iso(1 * day) },
    { id: 'gi-3', game_id: 'g-minecraft', user_id: 'u-tonik', created_at: iso(2 * day) },
    { id: 'gi-4', game_id: 'g-minecraft', user_id: 'u-lucas', created_at: iso(1 * day) },
    { id: 'gi-5', game_id: 'g-minecraft', user_id: 'u-rafa', created_at: iso(20 * hour) },
    { id: 'gi-6', game_id: 'g-gangbeasts', user_id: 'u-tonik', created_at: iso(4 * day) },
    { id: 'gi-7', game_id: 'g-gangbeasts', user_id: 'u-pedro', created_at: iso(3 * day) },
  ];

  const chatMessages: ChatMessage[] = [
    {
      id: 'c-1',
      user_id: 'u-lucas',
      type: 'text',
      content: 'Bora marcar aquele GTA RP hoje à noite? Tô com o server de pé.',
      media_url: null,
      file_name: null,
      file_size: null,
      mime_type: null,
      audio_duration: null,
      reply_to_id: null,
      created_at: iso(3 * hour),
    },
    {
      id: 'c-2',
      user_id: 'u-pedro',
      type: 'text',
      content: 'Cola sim! Consigo entrar umas 21h.',
      media_url: null,
      file_name: null,
      file_size: null,
      mime_type: null,
      audio_duration: null,
      reply_to_id: 'c-1',
      created_at: iso(2 * hour),
    },
    {
      id: 'c-3',
      user_id: 'u-tonik',
      type: 'image',
      content: 'Olha o achado de hoje na KaBuM!',
      media_url: 'https://images.unsplash.com/photo-1591488320449-011701bb6704?w=900',
      file_name: null,
      file_size: null,
      mime_type: 'image/jpeg',
      audio_duration: null,
      reply_to_id: null,
      created_at: iso(90 * min),
    },
    {
      id: 'c-4',
      user_id: 'u-rafa',
      type: 'audio',
      content: null,
      media_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
      file_name: null,
      file_size: null,
      mime_type: 'audio/mpeg',
      audio_duration: 14,
      reply_to_id: null,
      created_at: iso(40 * min),
    },
    {
      id: 'c-5',
      user_id: 'u-lucas',
      type: 'file',
      content: 'Planilha de preços das GPUs, atualizada até ontem.',
      media_url: null,
      file_name: 'precos-gpu-2026.csv',
      file_size: 48210,
      mime_type: 'text/csv',
      audio_duration: null,
      reply_to_id: null,
      created_at: iso(12 * min),
    },
  ];

  const notices: Notice[] = [
    {
      id: 'n-1',
      user_id: 'u-pedro',
      category: 'ausencia',
      content: 'Rapaziada, Pedro aqui: vou sair hoje e só volto amanhã de tarde. Não contem comigo pra ranked.',
      expires_at: iso(-20 * hour),
      created_at: iso(4 * hour),
    },
    {
      id: 'n-2',
      user_id: 'u-rafa',
      category: 'pc',
      content: 'PC na assistência até sexta pra trocar a fonte. Jogo só no celular por enquanto. 🔧',
      expires_at: iso(-5 * day),
      created_at: iso(1 * day),
    },
  ];

  const noticeAcks: NoticeAck[] = [
    { id: 'na-1', notice_id: 'n-1', user_id: 'u-tonik', created_at: iso(3 * hour) },
    { id: 'na-2', notice_id: 'n-1', user_id: 'u-lucas', created_at: iso(2 * hour) },
    { id: 'na-3', notice_id: 'n-2', user_id: 'u-lucas', created_at: iso(20 * hour) },
  ];

  const chatReactions: ChatReaction[] = [
    { id: 'cr-1', message_id: 'c-1', user_id: 'u-tonik', emoji: '🔥', created_at: iso(2 * hour) },
    { id: 'cr-2', message_id: 'c-1', user_id: 'u-rafa', emoji: '👍', created_at: iso(110 * min) },
    { id: 'cr-3', message_id: 'c-3', user_id: 'u-lucas', emoji: '😂', created_at: iso(80 * min) },
  ];

  const chatPinned: ChatPinned[] = [];

  const callSessions: CallSession[] = [
    {
      id: 'call-1',
      user_id: 'u-lucas',
      game_title: 'Valorant',
      scheduled_for: '20h30',
      note: 'Ranked em trio',
      is_active: true,
      created_at: iso(50 * min),
    },
  ];

  const callRsvps: CallRsvp[] = [
    { id: 'crs-1', session_id: 'call-1', user_id: 'u-tonik', status: 'in', created_at: iso(40 * min) },
    { id: 'crs-2', session_id: 'call-1', user_id: 'u-pedro', status: 'late', created_at: iso(30 * min) },
  ];

  const setupComments: SetupComment[] = [
    {
      id: 'sc-1',
      setup_id: 's-tonik',
      upgrade_id: 'up-1',
      user_id: 'u-lucas',
      content: 'Esse monitor 180 Hz foi a melhor compra do ano, sem exagero.',
      created_at: iso(10 * day),
    },
    {
      id: 'sc-2',
      setup_id: 's-tonik',
      upgrade_id: null,
      user_id: 'u-rafa',
      content: 'Dual channel salvou esse vídeo integrado. Respect.',
      created_at: iso(30 * day),
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'ntf-1',
      recipient_id: 'u-tonik',
      actor_id: 'u-lucas',
      type: 'chat_reply',
      title: 'Lucas respondeu tua mensagem no Chat',
      link: '/chat',
      read: false,
      created_at: iso(2 * hour),
    },
    {
      id: 'ntf-2',
      recipient_id: 'u-tonik',
      actor_id: 'u-rafa',
      type: 'setup_comment',
      title: 'Rafa comentou no teu setup',
      link: '/setups/s-tonik',
      read: false,
      created_at: iso(30 * day),
    },
  ];

  return {
    profiles,
    setups,
    upgrades,
    wishlist,
    priceLogs,
    boardPosts,
    boardInteractions,
    monthlyVotes,
    reactions,
    activities,
    games,
    gameInterests,
    chatMessages,
    notices,
    noticeAcks,
    chatReactions,
    chatPinned,
    callSessions,
    callRsvps,
    setupComments,
    notifications,
  };
}
