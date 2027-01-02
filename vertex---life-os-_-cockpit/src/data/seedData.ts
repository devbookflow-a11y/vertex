import {
  ActivityLog,
  ActivityTracker,
  Challenge,
  ColorThemeId,
  DEFAULT_USER_PROFILE,
  EcosystemApp,
  Goal,
  Habit,
  HomeMaintenance,
  LearningItem,
  MealDay,
  NoteItem,
  PersonEntry,
  PlannerState,
  RoutineFlow,
  Trip,
  UserProfile,
  WheelOfLifeSnapshot,
  WishlistItem,
  WorkoutDay,
  WorkoutLog,
  YearMilestone,
  YearReflection,
  addDaysToDateKey,
  createEmptyMealPlan,
  createEmptyWorkoutPlan,
  createInitialBrazilianHolidays,
  getCurrentQuarter,
  getLogicalDayKey,
  getLogicalWeekKey,
  getTodayDateKey,
  getTodayDayOfWeek,
} from '../types/planner';

export function createSeedGoals(): Goal[] {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentQuarter = getCurrentQuarter();
  const todayKey = getTodayDateKey();
  const isoNow = now.toISOString();

  return [
    {
      id: 'goal_doutorado',
      title: 'Submeter projeto de pesquisa no edital de Doutorado',
      pillarId: 'academic',
      year: currentYear,
      quarter: currentQuarter,
      targetDate: addDaysToDateKey(todayKey, 5),
      milestones: [
        { id: 'ms_doc_1', title: 'Consolidar revisão bibliográfica base', done: true },
        { id: 'ms_doc_2', title: 'Atualizar Currículo Lattes e comprovantes', done: true },
        { id: 'ms_doc_3', title: 'Validar anteprojeto com orientador', done: false },
        { id: 'ms_doc_4', title: 'Submeter documentação oficial no portal', done: false },
      ],
      status: 'active',
      createdAt: isoNow,
    },
    {
      id: 'goal_saas',
      title: 'Lançar FinFlow SaaS v1.0 com sincronização em nuvem',
      pillarId: 'dev',
      year: currentYear,
      quarter: currentQuarter,
      targetDate: addDaysToDateKey(todayKey, 9),
      milestones: [
        { id: 'ms_saas_1', title: 'Finalizar exportação e importação JSON mobile', done: true },
        { id: 'ms_saas_2', title: 'Configurar domínio customizado e SSL', done: true },
        { id: 'ms_saas_3', title: 'Publicar beta aberto para 20 primeiros usuários', done: false },
      ],
      status: 'active',
      createdAt: isoNow,
    },
    {
      id: 'goal_letivo',
      title: 'Consolidar trilha gamificada de Matemática do ano letivo',
      pillarId: 'school',
      year: currentYear,
      quarter: 'YEAR',
      targetDate: addDaysToDateKey(todayKey, 14),
      milestones: [
        { id: 'ms_let_1', title: 'Estruturar banco de questões do 8º e 9º ano', done: true },
        { id: 'ms_let_2', title: 'Aplicar desafio bimestral com feedback instantâneo', done: true },
        { id: 'ms_let_3', title: 'Documentar resultados de engajamento das turmas', done: false },
      ],
      status: 'active',
      createdAt: isoNow,
    },
    {
      id: 'goal_escritorio',
      title: 'Transformar escritório em estação ergonômica de foco profundo',
      pillarId: 'personal',
      year: currentYear,
      quarter: 'Q1',
      milestones: [
        { id: 'ms_esc_1', title: 'Organizar cabeamento e suporte articulado', done: true },
        { id: 'ms_esc_2', title: 'Instalar iluminação indireta de monitor', done: false },
      ],
      status: 'active',
      createdAt: isoNow,
    },
  ];
}

export function createSeedHabits(): Habit[] {
  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const now = new Date().toISOString();

  return [
    {
      id: 'hab_leitura',
      title: 'Leitura técnica ou literária (20 min)',
      pillarId: 'academic',
      frequency: 'daily',
      customDays: [0, 1, 2, 3, 4, 5, 6],
      completedDates: [
        addDaysToDateKey(todayKey, -4),
        addDaysToDateKey(todayKey, -3),
        addDaysToDateKey(todayKey, -2),
        addDaysToDateKey(todayKey, -1),
        todayKey,
      ],
      targetStreak: 21,
      externalUrl: 'https://read.amazon.com',
      createdAt: now,
    },
    {
      id: 'hab_guitarra',
      title: 'Prática de Guitarra (15 min)',
      pillarId: 'personal',
      frequency: 'custom_days',
      customDays: Array.from(new Set([1, 3, 5, 6, todayDow])).sort(),
      completedDates: [
        addDaysToDateKey(todayKey, -3),
        addDaysToDateKey(todayKey, -1),
      ],
      targetStreak: 12,
      externalUrl: 'https://www.ultimate-guitar.com',
      createdAt: now,
    },
    {
      id: 'hab_top3_amanha',
      title: 'Definir Top 3 de amanhã (5 min)',
      pillarId: 'focus',
      frequency: 'weekdays',
      customDays: [1, 2, 3, 4, 5],
      completedDates: [
        addDaysToDateKey(todayKey, -2),
        addDaysToDateKey(todayKey, -1),
      ],
      targetStreak: 15,
      createdAt: now,
    },
    {
      id: 'hab_financas',
      title: 'Checar caixa e aportes da semana',
      pillarId: 'focus',
      frequency: 'custom_days',
      customDays: Array.from(new Set([1, 4, todayDow])).sort(),
      completedDates: [addDaysToDateKey(todayKey, -2)],
      targetStreak: 8,
      externalUrl: 'https://sheets.google.com',
      createdAt: now,
    },
  ];
}

export function createSeedRoutineFlows(): RoutineFlow[] {
  const logicalDay = getLogicalDayKey();
  const logicalWeek = getLogicalWeekKey();
  return [
    {
      id: 'flow_matinal',
      title: 'Rotina Matinal de Clareza',
      timeOfDay: 'morning',
      pillarId: 'focus',
      lastResetDate: logicalDay,
      steps: [
        { id: 'st_m1', text: 'Hidratação e 10 min sem notificações', done: true },
        { id: 'st_m2', text: 'Confirmar Top 3 Inadiáveis do dia', done: true },
        { id: 'st_m3', text: 'Revisar blocos fixos de aula e reuniões', done: true },
        { id: 'st_m4', text: 'Abrir ambiente do primeiro bloco profundo', done: false },
      ],
    },
    {
      id: 'flow_pre_aula',
      title: 'Preparação Pré-Aula',
      timeOfDay: 'afternoon',
      pillarId: 'school',
      externalUrl: 'https://notion.so',
      lastResetDate: logicalDay,
      steps: [
        { id: 'st_a1', text: 'Checar sequência didática e slides da turma', done: true },
        { id: 'st_a2', text: 'Separar lista de exercícios impressos ou digitais', done: false },
        { id: 'st_a3', text: 'Separar registro de frequência e observações', done: false },
      ],
    },
    {
      id: 'flow_fechamento_semanal',
      title: 'Fechamento Semanal Executivo',
      timeOfDay: 'weekly',
      pillarId: 'focus',
      lastResetDate: logicalWeek,
      steps: [
        { id: 'st_w1', text: 'Zerar Caixa de Entrada (Anotações)', done: false },
        { id: 'st_w2', text: 'Atualizar progresso dos 3 projetos em foco', done: false },
        { id: 'st_w3', text: 'Checar Balanço de Pilares e pontos cegos', done: false },
        { id: 'st_w4', text: 'Exportar backup JSON de segurança', done: false },
      ],
    },
  ];
}

export function createSeedNotes(): NoteItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'note_arquitetura_lifeos',
      title: 'Princípios do meu Cockpit Diário',
      content:
        'Regras para manter foco sem sobrecarga:\n- [x] Máximo de 3 prioridades inadiáveis por dia\n- [x] Máximo de 3 projetos ativos simultaneamente\n- [ ] Revisar metas trimestrais toda sexta à tarde\n\nLembrete: o cockpit roteia atenção — documentos longos ficam no Notion ou GitHub.',
      pillarId: 'focus',
      tags: ['sistema', 'foco'],
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note_pauta_orientador',
      title: 'Pauta de reunião — Orientador Doutorado',
      content:
        'Pontos para alinhar no próximo encontro:\n- [x] Delimitação metodológica do capítulo 2\n- [ ] Validar cronograma de coleta nas turmas piloto\n- [ ] Definir periódico alvo para primeiro artigo',
      pillarId: 'academic',
      tags: ['doutorado', 'reunião'],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note_finflow_ideias',
      title: 'Roadmap v1.1 FinFlow SaaS',
      content:
        'Melhorias após lançamento da v1.0:\n- [ ] Importação automática de extratos OFX\n- [ ] Modo comparativo mês a mês\n- [ ] Alertas de meta de reserva de emergência',
      pillarId: 'dev',
      tags: ['finflow', 'produto'],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createSeedYearMilestones(): YearMilestone[] {
  const year = new Date().getFullYear();
  const todayKey = getTodayDateKey();
  return [
    {
      id: 'ym_edital',
      title: 'Entrega final do edital de Doutorado',
      date: addDaysToDateKey(todayKey, 5),
      pillarId: 'academic',
      notes: 'Conferir todos os anexos em PDF e assinatura digital.',
      done: false,
    },
    {
      id: 'ym_bimestre',
      title: 'Fechamento de notas e conselho bimestral',
      date: `${year}-04-24`,
      pillarId: 'school',
      notes: 'Consolidar avaliações gamificadas do 8º e 9º ano.',
      done: false,
    },
    {
      id: 'ym_lancamento',
      title: 'Lançamento público FinFlow SaaS v1.0',
      date: addDaysToDateKey(todayKey, 9),
      pillarId: 'dev',
      notes: 'Landing page, onboarding e backup em nuvem ativos.',
      done: false,
    },
    {
      id: 'ym_viagem',
      title: 'Férias em família & descanso offline',
      date: `${year}-07-15`,
      pillarId: 'personal',
      notes: 'Desconectar de projetos paralelos por 10 dias.',
      done: false,
    },
  ];
}

export function createSeedYearReflections(): Record<number, YearReflection> {
  const year = new Date().getFullYear();
  return {
    [year]: {
      year,
      themeWord: 'Consistência',
      statement:
        'Menos frentes abertas, acabamento impecável nos projetos-chave e presença inteira em cada bloco.',
      quarterNotes: {
        Q1: 'Estruturar base sólida de rotinas matinais e destravar o anteprojeto do doutorado.',
        Q2: 'Consolidar entregas recorrentes nas turmas e validar o SaaS com usuários reais.',
        Q3: 'Aprofundar pesquisa acadêmica e preservar energia para a reta final do ano.',
        Q4: 'Colher resultados, fechar pendências e desenhar o próximo ciclo anual.',
      },
    },
  };
}

export function createSeedWishlist(): WishlistItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'wish_lightbar',
      title: 'Luminária de Monitor LED com controle sem fio',
      category: 'setup_tech',
      priority: 'high',
      estimatedPrice: 380,
      url: 'https://www.amazon.com.br',
      notes: 'Reduzir fadiga visual nos blocos de estudo noturno.',
      acquired: false,
      createdAt: now,
    },
    {
      id: 'wish_livro_deepwork',
      title: 'Livro: Trabalho Focado (Cal Newport) + Slow Productivity',
      category: 'books_courses',
      priority: 'medium',
      estimatedPrice: 129.9,
      url: 'https://www.amazon.com.br',
      notes: 'Referência para refinar blocos profundos.',
      acquired: false,
      createdAt: now,
    },
    {
      id: 'wish_suporte',
      title: 'Suporte articulado a gás para monitor 27"',
      category: 'setup_tech',
      priority: 'high',
      estimatedPrice: 245,
      url: 'https://www.mercadolivre.com.br',
      notes: 'Liberar espaço útil na mesa do escritório.',
      acquired: true,
      createdAt: now,
    },
    {
      id: 'wish_cafeteira',
      title: 'Moedor manual de café de precisão',
      category: 'home',
      priority: 'low',
      estimatedPrice: 320,
      notes: 'Ritual matinal antes do bloco de leitura.',
      acquired: false,
      createdAt: now,
    },
    {
      id: 'wish_viagem_serra',
      title: 'Fim de semana na serra com a família',
      category: 'experiences',
      priority: 'medium',
      estimatedPrice: 1450,
      notes: 'Pausa planejada no fechamento do semestre.',
      acquired: false,
      createdAt: now,
    },
  ];
}

export function createSeedChallenges(): Challenge[] {
  const todayKey = getTodayDateKey();
  const now = new Date().toISOString();
  // Started 5 days ago -> today is Day 6 of 21, with 5 previous days already completed
  const startDate = addDaysToDateKey(todayKey, -5);

  return [
    {
      id: 'chal_21_leitura',
      title: '21 Dias de Foco & Leitura',
      durationDays: 21,
      startDate,
      pillarId: 'personal',
      completedDates: [
        addDaysToDateKey(todayKey, -5),
        addDaysToDateKey(todayKey, -4),
        addDaysToDateKey(todayKey, -3),
        addDaysToDateKey(todayKey, -2),
        addDaysToDateKey(todayKey, -1),
      ],
      status: 'active',
      createdAt: now,
    },
  ];
}

export function createSeedWorkoutPlan(): WorkoutDay[] {
  const todayKey = getTodayDateKey();
  return [
    {
      dayOfWeek: 0,
      title: 'Descanso & Recuperação',
      focus: 'Caminhada leve ao ar livre e alongamento',
      durationMinutes: 25,
      exercises: [],
      isRestDay: true,
      completedDates: [],
    },
    {
      dayOfWeek: 1,
      title: 'Treino A — Superiores',
      focus: 'Peito, Ombro e Tríceps',
      durationMinutes: 50,
      isRestDay: false,
      completedDates: [addDaysToDateKey(todayKey, -7)],
      exercises: [
        { id: 'ex_1_1', name: 'Supino inclinado com halteres', setsReps: '4×10', done: false },
        { id: 'ex_1_2', name: 'Desenvolvimento militar', setsReps: '3×10', done: false },
        { id: 'ex_1_3', name: 'Elevação lateral', setsReps: '3×12', done: false },
        { id: 'ex_1_4', name: 'Tríceps corda na polia', setsReps: '3×12', done: false },
      ],
    },
    {
      dayOfWeek: 2,
      title: 'Cardio 5km + Mobilidade',
      focus: 'Corrida ritmo leve (Z2) e soltura de quadril',
      durationMinutes: 40,
      isRestDay: false,
      completedDates: [],
      exercises: [
        { id: 'ex_2_1', name: 'Aquecimento articular (tornozelo e quadril)', setsReps: '5 min', done: false },
        { id: 'ex_2_2', name: 'Corrida contínua 5 km (ritmo conversável)', setsReps: '30 min', done: false },
        { id: 'ex_2_3', name: 'Alongamento posterior e panturrilhas', setsReps: '5 min', done: false },
      ],
    },
    {
      dayOfWeek: 3,
      title: 'Treino B — Inferiores & Core',
      focus: 'Quadríceps, Posterior e Estabilidade',
      durationMinutes: 55,
      isRestDay: false,
      completedDates: [],
      exercises: [
        { id: 'ex_3_1', name: 'Agachamento livre ou goblet', setsReps: '4×10', done: false },
        { id: 'ex_3_2', name: 'Levantamento terra romeno (RDL)', setsReps: '4×10', done: false },
        { id: 'ex_3_3', name: 'Afundo búlgaro', setsReps: '3×10/lado', done: false },
        { id: 'ex_3_4', name: 'Prancha abdominal isométrica', setsReps: '3×45s', done: false },
      ],
    },
    {
      dayOfWeek: 4,
      title: 'Mobilidade & Cardio Leve',
      focus: 'Recuperação ativa, postura e respiração',
      durationMinutes: 35,
      isRestDay: false,
      completedDates: [],
      exercises: [
        { id: 'ex_4_1', name: 'Fluxo de mobilidade torácica e ombros', setsReps: '10 min', done: false },
        { id: 'ex_4_2', name: 'Bike ergométrica ou caminhada rápida', setsReps: '20 min', done: false },
        { id: 'ex_4_3', name: 'Dead bug + ponte de glúteo', setsReps: '3×12', done: false },
      ],
    },
    {
      dayOfWeek: 5,
      title: 'Treino C — Costas & Full Body',
      focus: 'Costas, Bíceps e Condicionamento',
      durationMinutes: 50,
      isRestDay: false,
      completedDates: [],
      exercises: [
        { id: 'ex_5_1', name: 'Puxada frontal ou barra fixa', setsReps: '4×10', done: false },
        { id: 'ex_5_2', name: 'Remada curvada com halteres', setsReps: '4×10', done: false },
        { id: 'ex_5_3', name: 'Rosca direta alternada', setsReps: '3×12', done: false },
        { id: 'ex_5_4', name: 'Kettlebell swing ou remo 10 min', setsReps: '10 min', done: false },
      ],
    },
    {
      dayOfWeek: 6,
      title: 'Fim de Semana Livre',
      focus: 'Esporte recreativo, caminhada ou descanso',
      durationMinutes: 30,
      exercises: [],
      isRestDay: true,
      completedDates: [],
    },
  ];
}

export function createSeedWorkoutLogs(): WorkoutLog[] {
  const todayKey = getTodayDateKey();
  const sampleOffsets: { offset: number; dayId: string; name: string; done: number; total: number; duration: number; notes?: string }[] = [
    { offset: -2, dayId: '3', name: 'Treino B — Inferiores & Core', done: 4, total: 4, duration: 55, notes: 'Ótima estabilidade no agachamento' },
    { offset: -4, dayId: '1', name: 'Treino A — Superiores', done: 4, total: 4, duration: 50, notes: 'Progressão de carga no supino inclinado' },
    { offset: -7, dayId: '1', name: 'Treino A — Superiores', done: 4, total: 4, duration: 50 },
    { offset: -9, dayId: '5', name: 'Treino C — Costas & Full Body', done: 4, total: 4, duration: 50 },
    { offset: -11, dayId: '3', name: 'Treino B — Inferiores & Core', done: 3, total: 4, duration: 50 },
    { offset: -14, dayId: '2', name: 'Cardio 5km + Mobilidade', done: 3, total: 3, duration: 40, notes: 'Ritmo leve constante em Z2' },
  ];

  return sampleOffsets.map((item, idx) => ({
    id: `wlog_seed_${idx + 1}`,
    date: addDaysToDateKey(todayKey, item.offset),
    workoutDayId: item.dayId,
    workoutName: item.name,
    completedExercises: item.done,
    totalExercises: item.total,
    durationMinutes: item.duration,
    notes: item.notes,
  }));
}

export function createSeedMealPlan(): MealDay[] {
  return [
    {
      dayOfWeek: 0,
      breakfast: 'Panqueca de banana com aveia e café coado',
      lunch: 'Almoço em família (livre)',
      dinner: 'Lanche leve ou sopa de legumes',
      notes: 'Separar 1h no fim da tarde para adiantar marmitas da semana',
    },
    {
      dayOfWeek: 1,
      breakfast: 'Ovos mexidos, pão integral e fruta',
      lunch: 'Frango grelhado, arroz integral, feijão e salada verde',
      dinner: 'Omelete de queijo e espinafre com salada de tomate',
      notes: 'Marmita pronta do preparo de domingo',
    },
    {
      dayOfWeek: 2,
      breakfast: 'Iogurte natural com granola e chia',
      lunch: 'Patinho moído, purê de abóbora e brócolis no vapor',
      dinner: 'Wrap integral de frango desfiado com ricota',
      notes: 'Deixar sobra do patinho para o almoço de quarta se precisar',
    },
    {
      dayOfWeek: 3,
      breakfast: 'Café preto, tapioca com queijo minas e mamão',
      lunch: 'Filé de tilápia assado, batata rústica e legumes',
      dinner: 'Sopa creme de abóbora com frango desfiado',
      notes: 'Reforçar hidratação no dia de treino de inferiores',
    },
    {
      dayOfWeek: 4,
      breakfast: 'Mingau proteico de aveia com canela',
      lunch: 'Sobras planejadas de tilápia/frango + salada caprichada',
      dinner: 'Sanduíche natural de atum com pão de fermentação natural',
      notes: 'Sobras planejadas — zero desperdício',
    },
    {
      dayOfWeek: 5,
      breakfast: 'Ovos cozidos, queijo branco e café',
      lunch: 'Carne de panela, arroz, feijão e couve refogada',
      dinner: 'Jantar livre / pizza artesanal em família',
      notes: 'Revisar despensa antes de fazer compras do fim de semana',
    },
    {
      dayOfWeek: 6,
      breakfast: 'Café da manhã reforçado sem pressa',
      lunch: 'Livre / churrasco ou restaurante',
      dinner: 'Salada completa ou petiscos leves',
      notes: 'Feira livre pela manhã para frutas e verduras',
    },
  ];
}

export function createSeedLearningItems(): LearningItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'learn_estado_arte',
      title: 'Artigos Base — Estado da Arte Doutorado',
      type: 'paper_article',
      pillarId: 'academic',
      status: 'in_progress',
      progressPercent: 60,
      nextAction: 'Fichar páginas 12–25 do artigo sobre metodologias ativas',
      externalUrl: 'https://scholar.google.com',
      updatedAt: now,
    },
    {
      id: 'learn_react_perf',
      title: 'Curso React Performance & Arquitetura Local-First',
      type: 'course',
      pillarId: 'dev',
      status: 'queue',
      progressPercent: 0,
      nextAction: 'Assistir Módulo 1: Profiling de renderizações e estado derivado',
      externalUrl: 'https://react.dev',
      updatedAt: now,
    },
  ];
}

export function createSeedTrips(): Trip[] {
  const todayKey = getTodayDateKey();
  const now = new Date().toISOString();
  const startDate = addDaysToDateKey(todayKey, 18);
  const endDate = addDaysToDateKey(todayKey, 20);

  return [
    {
      id: 'trip_serra_congresso',
      destination: 'Campos do Jordão — Descanso & Imersão na Serra',
      startDate,
      endDate,
      status: 'upcoming',
      itinerary: [
        {
          id: 'it_1',
          dayLabel: 'Dia 1 — Chegada & Centro',
          activities:
            'Check-in na pousada às 14h, caminhada tranquila em Capivari e jantar de fondue em família.',
        },
        {
          id: 'it_2',
          dayLabel: 'Dia 2 — Natureza & Café Especial',
          activities:
            'Trilha leve no Parque Amantikir pela manhã, almoço artesanal e tarde livre para leitura.',
        },
        {
          id: 'it_3',
          dayLabel: 'Dia 3 — Mirante & Retorno',
          activities:
            'Café reforçado, passagem rápida no mirante e retorno sem pressa após o almoço.',
        },
      ],
      packingList: [
        { id: 'pk_1', category: 'Documentos', item: 'RG / CNH e comprovante da pousada', packed: true },
        { id: 'pk_2', category: 'Roupas', item: 'Casaco corta-vento e segunda pele', packed: false },
        { id: 'pk_3', category: 'Roupas', item: 'Tênis confortável para caminhada', packed: false },
        { id: 'pk_4', category: 'Tech', item: 'Carregador USB-C, power bank e fone', packed: true },
        { id: 'pk_5', category: 'Tech', item: 'Kindle / livro para leitura offline', packed: false },
        { id: 'pk_6', category: 'Higiene', item: 'Nécessaire completa e protetor labial', packed: false },
      ],
      links: [
        { id: 'tl_1', label: 'Reserva da Pousada (Booking)', url: 'https://www.booking.com' },
        { id: 'tl_2', label: 'Rota no Google Maps', url: 'https://maps.google.com' },
      ],
      createdAt: now,
    },
  ];
}

export function createSeedHomeMaintenances(): HomeMaintenance[] {
  const todayKey = getTodayDateKey();
  return [
    {
      id: 'home_robo_aspirador',
      title: 'Limpar filtros e escovas do robô aspirador',
      area: 'appliances',
      frequencyDays: 15,
      lastDoneDate: addDaysToDateKey(todayKey, -12),
      nextDueDate: addDaysToDateKey(todayKey, 3),
    },
    {
      id: 'home_energia_solar',
      title: 'Conferir geração solar e fatura de energia',
      area: 'energy_utilities',
      frequencyDays: 30,
      lastDoneDate: addDaysToDateKey(todayKey, -14),
      nextDueDate: addDaysToDateKey(todayKey, 16),
      externalUrl: 'https://sheets.google.com',
    },
    {
      id: 'home_calibragem_carro',
      title: 'Calibrar pneus e checar fluidos do carro',
      area: 'vehicle_yard',
      frequencyDays: 30,
      lastDoneDate: addDaysToDateKey(todayKey, -9),
      nextDueDate: addDaysToDateKey(todayKey, 21),
    },
  ];
}

export function createSeedPeople(): PersonEntry[] {
  const todayKey = getTodayDateKey();
  const upcomingBirthdayMD = addDaysToDateKey(todayKey, 2).slice(5); // 2 days from today -> triggers 3-day Today alert & Calendar marker!
  const friendBirthdayMD = addDaysToDateKey(todayKey, 17).slice(5);

  return [
    {
      id: 'person_familia_1',
      name: 'Camila (Família)',
      relationship: 'family',
      birthday: upcomingBirthdayMD,
      importantDates: [
        {
          id: 'imp_1',
          label: 'Aniversário de Casamento',
          date: addDaysToDateKey(todayKey, 24).slice(5),
        },
      ],
      giftIdeas: [
        'Jantar especial na serra',
        'Livro de crônicas edição especial',
      ],
      lastContactDate: todayKey,
      notes: 'Combinar programação especial do fim de semana de aniversário.',
    },
    {
      id: 'person_colega_1',
      name: 'Prof. Ricardo Almeida',
      relationship: 'academic_work',
      birthday: friendBirthdayMD,
      importantDates: [],
      giftIdeas: ['Café especial em grãos (torra média)'],
      lastContactDate: addDaysToDateKey(todayKey, -8),
      notes: 'Colega de pesquisa em Educação Matemática — alinhar revisão do artigo.',
    },
  ];
}

export function createSeedEcosystemApps(): EcosystemApp[] {
  return [
    {
      id: 'eco_class_os',
      name: 'Class OS',
      url: 'https://www.notion.so',
      description: 'Gestão de aulas, turmas e planos de ensino',
      color: '#8057E3',
      category: 'work',
    },
    {
      id: 'eco_finflow',
      name: 'FinFlow',
      url: 'https://sheets.google.com',
      description: 'Fluxo de caixa, metas e controle financeiro',
      color: '#8FD84A',
      category: 'finance',
    },
    {
      id: 'eco_bookflow',
      name: 'BookFlow',
      url: 'https://www.goodreads.com',
      description: 'Biblioteca pessoal, leituras e fichamentos',
      color: '#F9D354',
      category: 'life',
    },
    {
      id: 'eco_smartcart',
      name: 'SmartCart',
      url: 'https://keep.google.com',
      description: 'Listas inteligentes de mercado e compras da casa',
      color: '#38BDF8',
      category: 'life',
    },
  ];
}

export function createSeedUserProfile(fallbackUserName?: string): UserProfile {
  const clean = (fallbackUserName ?? '').trim();
  return {
    ...DEFAULT_USER_PROFILE,
    name: clean || DEFAULT_USER_PROFILE.name,
    displayName: clean,
  };
}

export function createSeedWheelOfLifeSnapshots(): WheelOfLifeSnapshot[] {
  const currentYear = new Date().getFullYear();
  const startIso = `${currentYear}-01-10T10:00:00.000Z`;
  const midIso = `${currentYear}-06-20T10:00:00.000Z`;
  const nowIso = new Date().toISOString();

  return [
    {
      id: `wol_${currentYear}_start`,
      year: currentYear,
      periodKey: 'start',
      label: 'Início do Ano',
      scores: {
        career: 7,
        finances: 6,
        learning: 6,
        purpose: 7,
        health: 5,
        mind: 6,
        family: 8,
        leisure: 5,
      },
      createdAt: startIso,
      updatedAt: startIso,
    },
    {
      id: `wol_${currentYear}_mid`,
      year: currentYear,
      periodKey: 'mid',
      label: 'Meio do Ano',
      scores: {
        career: 8,
        finances: 7,
        learning: 8,
        purpose: 8,
        health: 7,
        mind: 7,
        family: 8,
        leisure: 6,
      },
      createdAt: midIso,
      updatedAt: midIso,
    },
    {
      id: `wol_${currentYear}_end`,
      year: currentYear,
      periodKey: 'end',
      label: 'Atual / Fim do Ano',
      scores: {
        career: 8,
        finances: 7,
        learning: 9,
        purpose: 8,
        health: 7,
        mind: 8,
        family: 9,
        leisure: 6,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function createEmptyCleanState(
  existingTheme?: 'light' | 'dark',
  existingColorTheme?: ColorThemeId
): PlannerState {
  const now = new Date().toISOString();
  return {
    version: 8,
    userProfile: createSeedUserProfile(),
    settings: {
      appName: 'NexusPlanner',
      userName: '',
      theme: existingTheme ?? 'dark',
      colorTheme: existingColorTheme ?? 'obsidian',
      density: 'comfortable',
      shoppingListUrl: '',
      readingAppUrl: '',
      dailyCapacityMinutes: 240,
      defaultFocusMinutes: 25,
      shutdownTime: '18:00',
      routineResetTime: '03:00',
      weekStartsOn: 'monday',
      notificationsEnabled: false,
      pomodoroSoundEnabled: true,
    },
    goals: [],
    habits: [],
    routineFlows: [],
    notes: [],
    yearMilestones: [],
    yearReflections: {},
    wheelOfLifeSnapshots: [],
    wishlist: [],
    challenges: [],
    workoutPlan: createEmptyWorkoutPlan(),
    workoutLogs: [],
    mealPlan: createEmptyMealPlan(),
    learningItems: [],
    trips: [],
    homeMaintenances: [],
    people: [],
    ecosystemApps: [],
    projects: [],
    tasks: [],
    timeBlocks: [],
    holidays: createInitialBrazilianHolidays(),
    vacation_periods: [],
    routines: [],
    inbox: [],
    weeklyReview: {
      step1InboxZero: false,
      step2PendingTasks: false,
      step3AuditProjects: false,
      step4NextWeekPlan: false,
    },
    dailyWellbeing: {},
    activity_trackers: [],
    activity_logs: [],
    updatedAt: now,
  };
}

export function createSeedActivityTrackers(): ActivityTracker[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'act_futebol',
      title: 'Futebol',
      pillar: 'Autocuidado',
      icon: 'trophy',
      goalCount: 2,
      goalPeriod: 'week',
      archived: false,
      createdAt: now,
    },
    {
      id: 'act_violao',
      title: 'Violão / Guitarra',
      pillar: 'Estilo de Vida',
      icon: 'music',
      goalCount: 8,
      goalPeriod: 'month',
      archived: false,
      createdAt: now,
    },
    {
      id: 'act_leitura',
      title: 'Leitura Livre',
      pillar: 'Visão',
      icon: 'book',
      goalCount: 40,
      goalPeriod: 'year',
      archived: false,
      createdAt: now,
    },
  ];
}

export function createSeedActivityLogs(): ActivityLog[] {
  const todayKey = getTodayDateKey();
  return [
    {
      id: 'actlog_1',
      trackerId: 'act_futebol',
      loggedAt: `${addDaysToDateKey(todayKey, -2)}T19:30:00`,
      durationMinutes: 60,
      note: 'Society com a turma',
    },
    {
      id: 'actlog_2',
      trackerId: 'act_violao',
      loggedAt: `${addDaysToDateKey(todayKey, -1)}T21:00:00`,
      durationMinutes: 30,
      note: 'Treino de dedilhado',
    },
    {
      id: 'actlog_3',
      trackerId: 'act_leitura',
      loggedAt: `${todayKey}T08:15:00`,
      durationMinutes: 25,
      note: null,
    },
  ];
}

export function createSeedState(
  existingTheme?: 'light' | 'dark',
  existingColorTheme?: ColorThemeId
): PlannerState {
  const now = new Date().toISOString();
  const todayKey = getTodayDateKey();
  const todayDow = getTodayDayOfWeek();
  const nextDow = (todayDow + 1) % 7;
  const afterNextDow = (todayDow + 2) % 7;

  return {
    version: 8,
    userProfile: createSeedUserProfile(),
    settings: {
      appName: 'NexusPlanner',
      userName: '',
      theme: existingTheme ?? 'dark',
      colorTheme: existingColorTheme ?? 'obsidian',
      density: 'comfortable',
      shoppingListUrl: '',
      readingAppUrl: '',
      dailyCapacityMinutes: 240,
      defaultFocusMinutes: 25,
      shutdownTime: '18:00',
      routineResetTime: '03:00',
      weekStartsOn: 'monday',
      notificationsEnabled: false,
      pomodoroSoundEnabled: true,
    },
    goals: createSeedGoals(),
    habits: createSeedHabits(),
    routineFlows: createSeedRoutineFlows(),
    notes: createSeedNotes(),
    yearMilestones: createSeedYearMilestones(),
    yearReflections: createSeedYearReflections(),
    wheelOfLifeSnapshots: createSeedWheelOfLifeSnapshots(),
    wishlist: createSeedWishlist(),
    challenges: createSeedChallenges(),
    workoutPlan: createSeedWorkoutPlan(),
    workoutLogs: createSeedWorkoutLogs(),
    mealPlan: createSeedMealPlan(),
    learningItems: createSeedLearningItems(),
    trips: createSeedTrips(),
    homeMaintenances: createSeedHomeMaintenances(),
    people: createSeedPeople(),
    ecosystemApps: createSeedEcosystemApps(),
    holidays: createInitialBrazilianHolidays(),
    projects: [
      {
        id: 'proj_finflow',
        title: 'FinFlow / Apps SaaS',
        pillar: 'dev',
        status: 'focus',
        progress: 68,
        nextAction: 'Testar exportação JSON em tela mobile',
        nextActionDuration: 30,
        externalUrl: 'https://github.com',
        goalId: 'goal_saas',
        updatedAt: now,
      },
      {
        id: 'proj_doutorado',
        title: 'Projeto de Pesquisa Doutorado',
        pillar: 'academic',
        status: 'focus',
        progress: 42,
        nextAction: 'Revisar bibliografia base e atualizar Lattes',
        nextActionDuration: 60,
        externalUrl: 'https://lattes.cnpq.br',
        goalId: 'goal_doutorado',
        updatedAt: now,
      },
      {
        id: 'proj_matematica',
        title: 'Material Gamificado Matemática',
        pillar: 'school',
        status: 'focus',
        progress: 75,
        nextAction: 'Finalizar banco de questões do 9º ano',
        nextActionDuration: 45,
        externalUrl: 'https://notion.so',
        goalId: 'goal_letivo',
        updatedAt: now,
      },
      {
        id: 'proj_supabase_sync',
        title: 'Migração Cloud & Auth Supabase',
        pillar: 'dev',
        status: 'waiting',
        progress: 15,
        nextAction: 'Modelar tabelas RLS no painel do Supabase',
        nextActionDuration: 60,
        externalUrl: 'https://supabase.com',
        goalId: 'goal_saas',
        updatedAt: now,
      },
      {
        id: 'proj_reforma_escritorio',
        title: 'Acústica e Iluminação do Escritório',
        pillar: 'personal',
        status: 'waiting',
        progress: 30,
        nextAction: 'Cotar luminária de monitor e suporte articulado',
        nextActionDuration: 30,
        goalId: 'goal_escritorio',
        updatedAt: now,
      },
      {
        id: 'proj_mini_curso',
        title: 'Minicurso de Estatística Aplicada',
        pillar: 'school',
        status: 'incubator',
        progress: 10,
        nextAction: 'Esboçar ementa em 4 módulos de 20 minutos',
        nextActionDuration: 30,
        goalId: 'goal_letivo',
        updatedAt: now,
      },
      {
        id: 'proj_app_estudos',
        title: 'App Flashcards Spaced Repetition',
        pillar: 'dev',
        status: 'incubator',
        progress: 5,
        nextAction: 'Validar algoritmo SM-2 em protótipo simples',
        nextActionDuration: 45,
        updatedAt: now,
      },
    ],
    tasks: [
      {
        id: 'task_top1',
        title: 'Testar exportação JSON em tela mobile',
        pillar: 'dev',
        durationMinutes: 30,
        completed: false,
        isTodayTop3: true,
        todaySlot: 0,
        plannedDay: todayDow,
        dueDate: todayKey,
        recurrence: 'none',
        impact: 'high',
        effort: 'low',
        externalUrl: 'https://github.com',
        projectId: 'proj_finflow',
        createdAt: now,
      },
      {
        id: 'task_top2',
        title: 'Finalizar banco de questões do 9º ano',
        pillar: 'school',
        durationMinutes: 60,
        completed: false,
        isTodayTop3: true,
        todaySlot: 1,
        plannedDay: todayDow,
        dueDate: todayKey,
        recurrence: 'none',
        impact: 'high',
        effort: 'medium',
        externalUrl: 'https://notion.so',
        projectId: 'proj_matematica',
        createdAt: now,
      },
      {
        id: 'task_week_1',
        title: 'Revisar bibliografia base e atualizar Lattes',
        pillar: 'academic',
        durationMinutes: 60,
        completed: false,
        isTodayTop3: false,
        plannedDay: todayDow,
        dueDate: todayKey,
        recurrence: 'weekly',
        impact: 'high',
        effort: 'medium',
        externalUrl: 'https://lattes.cnpq.br',
        projectId: 'proj_doutorado',
        createdAt: now,
      },
      {
        id: 'task_week_2',
        title: 'Responder e-mail do orientador sobre cronograma',
        pillar: 'academic',
        durationMinutes: 15,
        completed: false,
        isTodayTop3: false,
        plannedDay: todayDow,
        dueDate: todayKey,
        recurrence: 'none',
        impact: 'high',
        effort: 'low',
        externalUrl: 'https://mail.google.com',
        createdAt: now,
      },
      {
        id: 'task_week_3',
        title: 'Corrigir lista avaliativa das turmas 8A e 8B',
        pillar: 'school',
        durationMinutes: 45,
        completed: false,
        isTodayTop3: false,
        plannedDay: nextDow,
        dueDate: addDaysToDateKey(todayKey, 1),
        recurrence: 'weekly',
        impact: 'high',
        effort: 'medium',
        createdAt: now,
      },
      {
        id: 'task_week_4',
        title: 'Configurar domínio customizado e SSL do FinFlow',
        pillar: 'dev',
        durationMinutes: 30,
        completed: false,
        isTodayTop3: false,
        plannedDay: nextDow,
        dueDate: addDaysToDateKey(todayKey, 1),
        recurrence: 'none',
        impact: 'medium',
        effort: 'low',
        externalUrl: 'https://vercel.com',
        projectId: 'proj_finflow',
        createdAt: now,
      },
      {
        id: 'task_week_5',
        title: 'Agendar revisão do carro e renovar seguro',
        pillar: 'personal',
        durationMinutes: 15,
        completed: false,
        isTodayTop3: false,
        plannedDay: afterNextDow,
        dueDate: addDaysToDateKey(todayKey, 2),
        recurrence: 'none',
        impact: 'medium',
        effort: 'low',
        createdAt: now,
      },
      {
        id: 'task_week_6',
        title: 'Preparar pauta de reunião pedagógica semanal',
        pillar: 'school',
        durationMinutes: 30,
        completed: true,
        completedAt: todayKey,
        isTodayTop3: false,
        plannedDay: todayDow,
        dueDate: todayKey,
        recurrence: 'weekly',
        impact: 'medium',
        effort: 'low',
        createdAt: now,
      },
      {
        id: 'task_week_7',
        title: 'Organizar documentos de compras do mês com a família',
        pillar: 'personal',
        durationMinutes: 30,
        completed: false,
        isTodayTop3: false,
        plannedDay: null,
        dueDate: addDaysToDateKey(todayKey, 4),
        recurrence: 'monthly',
        impact: 'low',
        effort: 'low',
        createdAt: now,
      },
    ],
    timeBlocks: [
      {
        id: 'tb_1',
        startTime: '07:30',
        endTime: '11:30',
        title: 'Aulas de Matemática (Manhã)',
        type: 'fixed',
        pillar: 'school',
        order: 0,
        completedDates: [todayKey],
      },
      {
        id: 'tb_2',
        startTime: '12:00',
        endTime: '13:15',
        title: 'Almoço e Descompressão',
        type: 'fixed',
        pillar: 'personal',
        order: 1,
        completedDates: [todayKey],
      },
      {
        id: 'tb_3',
        startTime: '14:00',
        endTime: '16:00',
        title: 'Sprint Dev — FinFlow',
        type: 'flexible',
        pillar: 'dev',
        order: 2,
        completedDates: [addDaysToDateKey(todayKey, -1)],
      },
      {
        id: 'tb_4',
        startTime: '16:30',
        endTime: '18:00',
        title: 'Bloco Profundo: Doutorado',
        type: 'flexible',
        pillar: 'academic',
        order: 3,
        completedDates: [],
      },
      {
        id: 'tb_5',
        startTime: '19:30',
        endTime: '21:00',
        title: 'Família & Jantar sem Telas',
        type: 'flexible',
        pillar: 'personal',
        order: 4,
        completedDates: [],
      },
    ],
    vacation_periods: [],
    routines: [],
    inbox: [
      {
        id: 'inb_1',
        text: 'Avaliar biblioteca de gráficos leves para o módulo de relatórios do FinFlow',
        pillar: 'dev',
        createdAt: now,
      },
      {
        id: 'inb_2',
        text: 'Separar artigo do professor Marcos sobre metodologia ativa em geometria',
        pillar: 'academic',
        createdAt: now,
      },
      {
        id: 'inb_3',
        text: 'Comprar pilhas recarregáveis para o controle e afinador',
        pillar: 'personal',
        createdAt: now,
      },
    ],
    weeklyReview: {
      step1InboxZero: false,
      step2PendingTasks: false,
      step3AuditProjects: false,
      step4NextWeekPlan: false,
    },
    dailyWellbeing: {},
    activity_trackers: createSeedActivityTrackers(),
    activity_logs: createSeedActivityLogs(),
    updatedAt: now,
  };
}
