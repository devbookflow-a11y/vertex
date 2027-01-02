import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  Compass,
  CornerDownLeft,
  Download,
  Dumbbell,
  ExternalLink,
  Flag,
  Flame,
  Gift,
  GraduationCap,
  Home,
  Inbox,
  Layers,
  ListChecks,
  Moon,
  MoonStar,
  Plane,
  Play,
  Plus,
  Search,
  Settings,
  StickyNote,
  Sun,
  Trophy,
  User,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  ECOSYSTEM_CATEGORY_LABELS,
  PlanningView,
  TabId,
  Task,
  formatSafeUrl,
} from '../types/planner';
import { TaskEditModal } from './TaskEditModal';

interface CommandItem {
  id: string;
  group:
    | 'Ações Rápidas'
    | 'Ecossistema'
    | 'Navegação (20 Módulos)'
    | 'Tarefas'
    | 'Projetos'
    | 'Anotações'
    | 'Pessoas'
    | 'Aprendizado';
  title: string;
  subtitle?: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  dotColor?: string;
  externalUrl?: string;
  onSelect: () => void;
  focusTaskId?: string;
}

const MODULE_COMMANDS: {
  id: string;
  title: string;
  subtitle: string;
  tab: TabId;
  subView?: PlanningView;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
}[] = [
  { id: 'nav_today', title: 'Hoje · Foco (Top 3)', subtitle: 'Planejamento · Top 3 e Blocos de Tempo', tab: 'planning', subView: 'today', icon: CalendarCheck2, keywords: 'hoje foco top 3 planejamento' },
  { id: 'nav_day', title: 'Dia (24h) · Timeline', subtitle: 'Planejamento · Linha do Tempo 24h de Qualquer Data', tab: 'planning', subView: 'day', icon: CalendarDays, keywords: 'dia timeline 24h agenda horario google' },
  { id: 'nav_week', title: 'Semana (24h)', subtitle: 'Planejamento · Grade 7x24h e Calibragem Semanal', tab: 'planning', subView: 'week', icon: CalendarDays, keywords: 'semana grade 24h pilares triagem' },
  { id: 'nav_month', title: 'Mês', subtitle: 'Planejamento · Radar Mensal de Datas', tab: 'planning', subView: 'month', icon: Calendar, keywords: 'mes calendario mensal datas' },
  { id: 'nav_projects', title: 'Projetos', subtitle: 'Produtividade · 3 Projetos em Foco', tab: 'projects', icon: Layers, keywords: 'projetos kanban incubadora' },
  { id: 'nav_habits', title: 'Hábitos', subtitle: 'Produtividade · Consistência e Streaks', tab: 'habits', icon: Flame, keywords: 'habitos streaks recorrentes' },
  { id: 'nav_routines', title: 'Rotinas', subtitle: 'Produtividade · Fluxos e Checklists', tab: 'routines', icon: ListChecks, keywords: 'rotinas manha noite fluxos' },
  { id: 'nav_notes', title: 'Anotações', subtitle: 'Produtividade · Caderno e Inbox', tab: 'notes', icon: StickyNote, keywords: 'anotacoes notas inbox' },
  { id: 'nav_year', title: 'Seu Ano', subtitle: 'Visão · Marcos e Reflexões do Ano', tab: 'year', icon: Compass, keywords: 'ano marcos reflexao' },
  { id: 'nav_goals', title: 'Metas', subtitle: 'Visão · Horizonte Trimestral e Anual', tab: 'goals', icon: Flag, keywords: 'metas objetivos trimestres' },
  { id: 'nav_wishlist', title: 'Lista de Desejos', subtitle: 'Visão · Compras e Experiências', tab: 'wishlist', icon: Gift, keywords: 'wishlist desejos compras' },
  { id: 'nav_challenges', title: 'Desafios', subtitle: 'Autocuidado · Ciclos de 21/30/75 dias', tab: 'challenges', icon: Trophy, keywords: 'desafios autocuidado' },
  { id: 'nav_workouts', title: 'Treinos', subtitle: 'Autocuidado · Grade Semanal de Treinos', tab: 'workouts', icon: Dumbbell, keywords: 'treinos academia exercicios' },
  { id: 'nav_meals', title: 'Refeições', subtitle: 'Autocuidado · Cardápio Semanal', tab: 'meals', icon: Utensils, keywords: 'refeicoes cardapio alimentacao' },
  { id: 'nav_learning', title: 'Aprendizado', subtitle: 'Estilo de Vida · Cursos, Artigos e Estudos', tab: 'learning', icon: GraduationCap, keywords: 'aprendizado estudos cursos' },
  { id: 'nav_trips', title: 'Viagens', subtitle: 'Estilo de Vida · Roteiros e Bagagem', tab: 'trips', icon: Plane, keywords: 'viagens roteiro mala' },
  { id: 'nav_home', title: 'Casa', subtitle: 'Estilo de Vida · Manutenções Preventivas', tab: 'home', icon: Home, keywords: 'casa manutencao lar' },
  { id: 'nav_people', title: 'Pessoas', subtitle: 'Estilo de Vida · Contatos, Aniversários e Presentes', tab: 'people', icon: Users, keywords: 'pessoas contatos aniversarios' },
  { id: 'nav_review', title: 'Revisão', subtitle: 'Analytics · Métricas, Revisão Semanal e Relatórios', tab: 'review', icon: Activity, keywords: 'revisao metricas relatorio analytics' },
  { id: 'nav_profile', title: 'Meu Perfil', subtitle: 'Conta · Identidade, Avatar, Estatísticas e Pilares', tab: 'profile', icon: User, keywords: 'meu perfil usuario avatar bio mantra estatisticas conta' },
  { id: 'nav_settings', title: 'Configurações', subtitle: 'Sistema · Aparência, Pilares, Foco, Notificações e Backup', tab: 'settings', icon: Settings, keywords: 'configuracoes ajustes preferencias tema backup nuvem supabase pilares' },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const CommandPalette: React.FC = () => {
  const {
    state,
    commandPaletteOpen,
    setCommandPaletteOpen,
    navigateTo,
    toggleTheme,
    exportBackupJson,
    setQuickCaptureOpen,
    setNewTaskModalOpen,
    setShutdownOpen,
    openFocusMode,
  } = usePlanner();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [editingTaskFromPalette, setEditingTaskFromPalette] = useState<Task | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
  }, [commandPaletteOpen]);

  const closePalette = () => setCommandPaletteOpen(false);

  const openExternalAnchor = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const allItems = useMemo<CommandItem[]>(() => {
    const isDark = state.settings.theme === 'dark';

    const quickActions: CommandItem[] = [
      {
        id: 'act_new_task',
        group: 'Ações Rápidas',
        title: '+ Nova Tarefa',
        subtitle: 'Abrir formulário completo de tarefa com subtarefas e data',
        keywords: 'nova tarefa criar task adicionar',
        icon: Plus,
        badge: 'Ação',
        onSelect: () => {
          closePalette();
          setNewTaskModalOpen(true);
        },
      },
      {
        id: 'act_quick_capture',
        group: 'Ações Rápidas',
        title: '+ Captura na Inbox',
        subtitle: 'Registrar ideia ou tarefa rápida (atalho N)',
        keywords: 'captura rapida inbox ideia n',
        icon: Inbox,
        badge: 'N',
        onSelect: () => {
          closePalette();
          setQuickCaptureOpen(true);
        },
      },
      {
        id: 'act_shutdown',
        group: 'Ações Rápidas',
        title: 'Encerrar Dia (Shutdown Ritual)',
        subtitle: 'Revisar pendências e pré-definir Top 3 de amanhã',
        keywords: 'encerrar dia shutdown ritual noite resumo',
        icon: MoonStar,
        badge: 'Ritual',
        onSelect: () => {
          closePalette();
          setShutdownOpen(true);
        },
      },
      {
        id: 'act_theme',
        group: 'Ações Rápidas',
        title: isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro',
        subtitle: 'Trocar tema Light / Dark instantaneamente',
        keywords: 'alternar tema light dark claro escuro aparencia',
        icon: isDark ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          closePalette();
        },
      },
      {
        id: 'act_export_json',
        group: 'Ações Rápidas',
        title: 'Exportar Backup .json',
        subtitle: 'Baixar cópia completa do seu NexusPlanner',
        keywords: 'exportar backup json download dados',
        icon: Download,
        onSelect: () => {
          exportBackupJson();
          closePalette();
        },
      },
    ];

    const ecosystemItems: CommandItem[] = state.ecosystemApps
      .map((app) => {
        const safeUrl = formatSafeUrl(app.url);
        if (!safeUrl) return null;
        return {
          id: `eco_${app.id}`,
          group: 'Ecossistema' as const,
          title: app.name,
          subtitle: app.description || `Abrir sistema externo (${ECOSYSTEM_CATEGORY_LABELS[app.category]})`,
          keywords: `${app.name} ${app.description ?? ''} ${ECOSYSTEM_CATEGORY_LABELS[app.category]} ecossistema app link externo`,
          icon: ExternalLink,
          badge: 'Externo',
          dotColor: app.color,
          externalUrl: safeUrl,
          onSelect: () => {
            openExternalAnchor(safeUrl);
            closePalette();
          },
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const navItems: CommandItem[] = MODULE_COMMANDS.map((m) => ({
      id: m.id,
      group: 'Navegação (20 Módulos)',
      title: m.title,
      subtitle: m.subtitle,
      keywords: `${m.title} ${m.subtitle} ${m.keywords}`,
      icon: m.icon,
      onSelect: () => {
        navigateTo(m.tab, m.subView);
        closePalette();
      },
    }));

    const taskItems: CommandItem[] = state.tasks
      .filter((t) => !t.archived)
      .map((t) => ({
        id: `task_${t.id}`,
        group: 'Tarefas',
        title: t.title,
        subtitle: t.completed
          ? 'Concluída'
          : t.isTodayTop3
            ? 'Top 3 de Hoje · Clique para editar'
            : 'Clique para editar ou inicie foco',
        keywords: `${t.title} tarefa ${t.isTodayTop3 ? 'top 3 hoje' : ''}`,
        icon: CalendarCheck2,
        badge: t.isTodayTop3 ? 'Top 3' : undefined,
        focusTaskId: t.completed ? undefined : t.id,
        onSelect: () => {
          closePalette();
          setEditingTaskFromPalette(t);
        },
      }));

    const projectItems: CommandItem[] = state.projects.map((p) => ({
      id: `proj_${p.id}`,
      group: 'Projetos',
      title: p.title,
      subtitle: p.nextAction ? `Próximo passo: ${p.nextAction}` : `${p.progress}% concluído`,
      keywords: `${p.title} ${p.nextAction} projeto`,
      icon: Layers,
      badge: p.status === 'focus' ? 'Foco' : undefined,
      onSelect: () => {
        navigateTo('projects');
        closePalette();
      },
    }));

    const noteItems: CommandItem[] = state.notes.map((n) => ({
      id: `note_${n.id}`,
      group: 'Anotações',
      title: n.title,
      subtitle: n.tags.length > 0 ? `#${n.tags.join(' #')}` : 'Anotação no Caderno',
      keywords: `${n.title} ${n.tags.join(' ')} nota`,
      icon: StickyNote,
      onSelect: () => {
        navigateTo('notes');
        closePalette();
      },
    }));

    const peopleItems: CommandItem[] = state.people.map((person) => ({
      id: `person_${person.id}`,
      group: 'Pessoas',
      title: person.name,
      subtitle: person.birthday ? `Aniversário: ${person.birthday}` : 'Contato em Pessoas',
      keywords: `${person.name} pessoa contato aniversario`,
      icon: Users,
      onSelect: () => {
        navigateTo('people');
        closePalette();
      },
    }));

    const learningItems: CommandItem[] = state.learningItems.map((l) => ({
      id: `learn_${l.id}`,
      group: 'Aprendizado',
      title: l.title,
      subtitle: l.nextAction || `${l.progressPercent}% concluído`,
      keywords: `${l.title} ${l.nextAction} aprendizado curso estudo`,
      icon: GraduationCap,
      onSelect: () => {
        navigateTo('learning');
        closePalette();
      },
    }));

    return [
      ...quickActions,
      ...ecosystemItems,
      ...navItems,
      ...taskItems,
      ...projectItems,
      ...noteItems,
      ...peopleItems,
      ...learningItems,
    ];
  }, [
    state.settings.theme,
    state.ecosystemApps,
    state.tasks,
    state.projects,
    state.notes,
    state.people,
    state.learningItems,
    navigateTo,
    toggleTheme,
    exportBackupJson,
    setQuickCaptureOpen,
    setNewTaskModalOpen,
    setShutdownOpen,
  ]);

  const filteredItems = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) {
      // Show Quick Actions + Ecosystem Dock + All 18 Modules cleanly by default when search is empty
      return allItems.filter(
        (i) =>
          i.group === 'Ações Rápidas' ||
          i.group === 'Ecossistema' ||
          i.group === 'Navegação (20 Módulos)'
      );
    }
    return allItems.filter(
      (i) =>
        normalizeText(i.title).includes(q) ||
        normalizeText(i.keywords).includes(q) ||
        (i.subtitle ? normalizeText(i.subtitle).includes(q) : false)
    );
  }, [allItems, query]);

  // Clamp activeIndex when filtered list shrinks
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const el = itemRefs.current.get(activeIndex);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const handlePaletteKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closePalette();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length === 0
          ? 0
          : (prev - 1 + filteredItems.length) % filteredItems.length
      );
      return;
    }
    if (e.key === 'Enter' && filteredItems[activeIndex]) {
      e.preventDefault();
      filteredItems[activeIndex].onSelect();
    }
  };

  // Group filtered items while preserving global flat index for keyboard nav
  const groupedSections = useMemo(() => {
    const sections: { group: CommandItem['group']; entries: { item: CommandItem; flatIdx: number }[] }[] = [];
    const map = new Map<CommandItem['group'], { item: CommandItem; flatIdx: number }[]>();

    filteredItems.forEach((item, flatIdx) => {
      let arr = map.get(item.group);
      if (!arr) {
        arr = [];
        map.set(item.group, arr);
        sections.push({ group: item.group, entries: arr });
      }
      arr.push({ item, flatIdx });
    });

    return sections;
  }, [filteredItems]);

  return (
    <>
      {commandPaletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paleta de Comandos Global"
          onKeyDown={handlePaletteKeyDown}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 dark:bg-black/60 backdrop-blur-sm px-3 pt-[10vh] sm:pt-[14vh] pb-6 animate-fade-in"
          onClick={closePalette}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-3xl border border-[var(--card-border)] dark:border-white/10 bg-card text-card-foreground shadow-2xl"
          >
            {/* Search Input Header */}
            <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
              <Search className="h-4 w-4 text-primary shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar módulos, tarefas, projetos, notas, pessoas ou ações..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpar busca"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={closePalette}
                className="rounded-md border border-input bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground"
              >
                ESC
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[58vh] overflow-y-auto p-2 space-y-3">
              {groupedSections.length === 0 ? (
                <div className="py-10 text-center space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Nenhum resultado para &ldquo;{query}&rdquo;
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tente buscar por módulo, tarefa, projeto, nota, pessoa ou curso.
                  </p>
                </div>
              ) : (
                groupedSections.map((section) => (
                  <div key={section.group} className="space-y-0.5">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                      {section.group}
                    </div>
                    {section.entries.map(({ item, flatIdx }) => {
                      const Icon = item.icon;
                      const isActive = flatIdx === activeIndex;
                      return (
                        <div
                          key={item.id}
                          ref={(node) => {
                            if (node) itemRefs.current.set(flatIdx, node);
                            else itemRefs.current.delete(flatIdx);
                          }}
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors ${
                            isActive
                              ? 'bg-[var(--primary-soft)] text-foreground'
                              : 'text-foreground hover:bg-accent/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={item.onSelect}
                            className="flex flex-1 items-center gap-2.5 min-w-0 text-left focus:outline-none"
                          >
                              <span
                                className={`flex h-8 w-8 items-center justify-center rounded-lg border shrink-0 ${
                                  isActive
                                    ? 'border-primary/40 bg-card text-primary'
                                    : 'border-border bg-secondary text-muted-foreground'
                                }`}
                              >
                                {item.dotColor ? (
                                  <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{
                                      backgroundColor: item.dotColor,
                                      boxShadow: `0 0 8px ${item.dotColor}99`,
                                    }}
                                  />
                                ) : (
                                  <Icon className="h-4 w-4" />
                                )}
                              </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-medium truncate">
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.focusTaskId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  closePalette();
                                  openFocusMode(item.focusTaskId!);
                                }}
                                title="Iniciar Modo Foco nesta tarefa"
                                className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-card px-2 py-1 text-[10px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                              >
                                <Play className="h-2.5 w-2.5 fill-current" />
                                <span>Foco</span>
                              </button>
                            )}
                            {item.badge && (
                              <span className="rounded-md bg-secondary border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                {item.badge}
                              </span>
                            )}
                            {isActive && (
                              <CornerDownLeft className="h-3.5 w-3.5 text-primary hidden sm:block" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer Keyboard Hints */}
            <div className="flex items-center justify-between gap-2 border-t border-border bg-secondary/50 px-4 py-2 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-input bg-card px-1 py-0.5 text-[10px]">↑↓</kbd>
                  navegar
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-input bg-card px-1 py-0.5 text-[10px]">↵</kbd>
                  abrir
                </span>
              </div>
              <span className="tabular-nums">
                {filteredItems.length} {filteredItems.length === 1 ? 'resultado' : 'resultados'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Task Edit Modal triggered when selecting a task inside Command Palette */}
      <TaskEditModal
        open={editingTaskFromPalette !== null}
        onClose={() => setEditingTaskFromPalette(null)}
        task={editingTaskFromPalette}
      />
    </>
  );
};
