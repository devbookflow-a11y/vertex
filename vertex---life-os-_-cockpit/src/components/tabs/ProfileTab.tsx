import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  LogOut,
  MapPin,
  Pencil,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import { useAuth } from '../../context/AuthContext';
import {
  PILLAR_COLOR_PRESETS,
  formatHoursMinutes,
  getHabitBestStreak,
  getHabitCurrentStreak,
  getResolvedPillarList,
  getTodayDateKey,
  getUserInitials,
} from '../../types/planner';
import { FieldLabel, TactileInput } from '../ui/TactileFormControls';
import { ObsidianKpiCard } from '../ui/ObsidianKpiCard';
import { BrandLogo } from '../BrandLogo';

const SURFACE_CARD =
  'bento rounded-2xl text-[var(--text-main)] transition-colors duration-150';

const AVATAR_COLOR_OPTIONS = [
  '#8057E3',
  '#8FD84A',
  '#F9D354',
  '#38BDF8',
  '#FB7185',
  '#10B981',
  '#F97316',
  '#A78BFA',
] as const;

async function resizeImageToBase64(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas indisponível neste navegador.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve(dataUrl);
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileTab: React.FC = () => {
  const { state, updateUserProfile, navigateTo, showToast } = usePlanner();
  const { signOut } = useAuth();
  const profile = state.userProfile;

  const [name, setName] = useState(profile.name);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [role, setRole] = useState(profile.role);
  const [bio, setBio] = useState(profile.bio);
  const [mantra, setMantra] = useState(profile.mantra ?? '');
  const [location, setLocation] = useState(profile.location ?? '');
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor ?? '#8057E3');
  const [editing, setEditing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(profile.name);
    setDisplayName(profile.displayName);
    setRole(profile.role);
    setBio(profile.bio);
    setMantra(profile.mantra ?? '');
    setLocation(profile.location ?? '');
    setAvatarColor(profile.avatarColor ?? '#8057E3');
  }, [profile]);

  const hasUnsavedChanges =
    name.trim() !== profile.name.trim() ||
    displayName.trim() !== profile.displayName.trim() ||
    role.trim() !== profile.role.trim() ||
    bio.trim() !== profile.bio.trim() ||
    mantra.trim() !== (profile.mantra ?? '').trim() ||
    location.trim() !== (profile.location ?? '').trim() ||
    avatarColor !== (profile.avatarColor ?? '#8057E3');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Usuário Nexus';
    updateUserProfile({
      name: cleanName,
      displayName: displayName.trim(),
      role: role.trim(),
      bio: bio.trim(),
      mantra: mantra.trim(),
      location: location.trim(),
      avatarColor,
    });
    setEditing(false);
    showToast('Perfil atualizado com sucesso!', 'success');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecione um arquivo de imagem (PNG, JPG ou WebP).', 'warning');
      return;
    }
    try {
      const dataUrl = await resizeImageToBase64(file, 256);
      updateUserProfile({ avatarDataUrl: dataUrl });
      showToast('Foto de perfil atualizada!', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao processar a imagem.',
        'error'
      );
    }
  };

  const handleRemoveAvatar = () => {
    updateUserProfile({ avatarDataUrl: undefined });
    showToast('Foto removida. Avatar por iniciais restaurado.');
  };

  const globalStats = useMemo(() => {
    const todayKey = getTodayDateKey();
    const completedTasksCount = state.tasks.filter((t) => t.completed).length;

    const totalFocusedMinutes = state.tasks.reduce(
      (sum, t) => sum + (t.focusedMinutes ?? 0),
      0
    );

    const activeProjectsCount = state.projects.filter(
      (p) => p.status === 'focus' || p.status === 'waiting'
    ).length;
    const completedProjectsCount = state.projects.filter((p) => p.progress >= 100).length;

    let bestHabitStreak = 0;
    for (const habit of state.habits) {
      const hist = getHabitBestStreak(habit, state.vacation_periods);
      const curr = getHabitCurrentStreak(habit, todayKey, state.vacation_periods);
      bestHabitStreak = Math.max(bestHabitStreak, hist, curr);
    }

    // Activity score across tasks, habits, workouts & challenges for the Usage Seal
    const habitCheckins = state.habits.reduce((s, h) => s + h.completedDates.length, 0);
    const challengeCheckins = state.challenges.reduce((s, c) => s + c.completedDates.length, 0);
    const workoutDates = new Set<string>();
    for (const w of state.workoutPlan) {
      for (const d of w.completedDates) workoutDates.add(d);
    }
    for (const l of state.workoutLogs) {
      workoutDates.add(l.date);
    }
    const workoutCheckins = Math.max(workoutDates.size, state.workoutLogs.length);
    const totalActivityScore =
      completedTasksCount * 2 + habitCheckins + challengeCheckins + workoutCheckins;

    const activityLevel =
      totalActivityScore >= 120
        ? { label: 'Mestre do Cockpit', tone: '#8FD84A', desc: 'Ritmo consistente em múltiplos pilares' }
        : totalActivityScore >= 45
          ? { label: 'Alta Consistência', tone: '#8057E3', desc: 'Cadência sólida de execução e hábitos' }
          : totalActivityScore >= 12
            ? { label: 'Em Ritmo', tone: '#F9D354', desc: 'Construindo momentum diário no Life OS' }
            : { label: 'Explorador', tone: '#38BDF8', desc: 'Primeiros passos no seu cockpit pessoal' };

    return {
      completedTasksCount,
      totalFocusedMinutes,
      activeProjectsCount,
      completedProjectsCount,
      bestHabitStreak,
      totalActivityScore,
      activityLevel,
    };
  }, [
    state.tasks,
    state.projects,
    state.habits,
    state.challenges,
    state.workoutPlan,
    state.workoutLogs,
    state.vacation_periods,
  ]);

  const resolvedPillars = useMemo(
    () =>
      getResolvedPillarList(state.settings.customPillars).map((p) => {
        const activeTasks = state.tasks.filter(
          (t) => !t.archived && !t.completed && t.pillar === p.id
        ).length;
        const activeProjects = state.projects.filter(
          (proj) => proj.pillar === p.id && proj.status === 'focus'
        ).length;
        return { ...p, activeTasks, activeProjects };
      }),
    [state.settings.customPillars, state.tasks, state.projects]
  );

  const initials = getUserInitials(name || displayName || profile.name);
  const greetingPreview = (displayName || name).trim()
    ? `Bom dia, ${(displayName || name).trim()}`
    : 'Bom dia';

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Page Title Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
            Perfil do Usuário
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Sua identidade no cockpit, resumo de consistência e pilares ativos
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-secondary px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors min-h-[36px]"
          >
            <Settings className="h-3.5 w-3.5 text-primary" />
            <span>Configurações</span>
          </button>
          <button
            type="button"
            onClick={() => {
              signOut();
              showToast('Sessão encerrada. Seus dados locais continuam protegidos.');
            }}
            title="Voltar para a tela de acesso do Vertex"
            className="inline-flex items-center gap-1.5 rounded-xl border border-input bg-secondary px-3 py-2 text-xs font-medium text-muted-foreground hover:border-destructive/40 hover:text-destructive transition-colors min-h-[36px]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Section 1: Main Identity Card */}
      <section aria-labelledby="profile-identity-heading" className={`${SURFACE_CARD} p-5 sm:p-6`}>
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          {/* Avatar Column */}
          <div className="flex flex-col items-center sm:items-start gap-3 shrink-0">
            <div className="relative group">
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt={`Foto de ${profile.name}`}
                  className="h-24 w-24 rounded-2xl object-cover border-2 border-primary/40 shadow-md"
                />
              ) : (
                <div
                  className="flex h-24 w-24 items-center justify-center rounded-2xl text-2xl font-bold text-white shadow-md border border-white/15 select-none"
                  style={{
                    background: `linear-gradient(135deg, ${avatarColor}, #14141c)`,
                  }}
                  aria-hidden="true"
                >
                  {initials}
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Trocar foto de perfil"
                aria-label="Trocar foto de perfil"
                className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md hover:bg-primary-hover transition-colors border-2 border-card"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  void handleAvatarUpload(e);
                }}
                className="hidden"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-input bg-secondary px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/40 hover:text-primary transition-colors"
              >
                Trocar foto
              </button>
              {profile.avatarDataUrl && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  title="Remover foto e voltar às iniciais"
                  className="inline-flex items-center gap-1 rounded-lg border border-input bg-secondary px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remover</span>
                </button>
              )}
            </div>
          </div>

          {/* Identity Info or Edit Form */}
          <div className="flex-1 min-w-0">
            {!editing ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2
                      id="profile-identity-heading"
                      className="hero-heading text-xl sm:text-2xl font-semibold tracking-tight text-foreground whitespace-normal break-words leading-snug"
                    >
                      {profile.name || 'Usuário Vertex'}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {profile.role && (
                        <span className="font-medium text-primary">{profile.role}</span>
                      )}
                      {profile.role && profile.location && <span aria-hidden="true">·</span>}
                      {profile.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {profile.location}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Editar Perfil</span>
                  </button>
                </div>

                {profile.bio && (
                  <p className="text-sm text-muted-foreground leading-relaxed">{profile.bio}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {profile.mantra && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-primary/25 bg-[var(--primary-soft)] px-3 py-1.5 text-xs text-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="italic">&ldquo;{profile.mantra}&rdquo;</span>
                    </div>
                  )}
                  <span className="rounded-xl border border-border bg-secondary px-2.5 py-1.5 text-[11px] text-muted-foreground">
                    Saudação em Hoje: <strong className="text-foreground">{greetingPreview}</strong>
                  </span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-4 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <FieldLabel htmlFor="profile-name" required>
                      Nome completo / exibição
                    </FieldLabel>
                    <TactileInput
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Diego Marques"
                      required
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="profile-display-name">
                      Como ser chamado em Hoje
                    </FieldLabel>
                    <TactileInput
                      id="profile-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Ex.: Diego"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <FieldLabel htmlFor="profile-role">Papel / Título</FieldLabel>
                    <TactileInput
                      id="profile-role"
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="Ex.: Professor & Desenvolvedor"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="profile-location">Localização (opcional)</FieldLabel>
                    <TactileInput
                      id="profile-location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Ex.: São Paulo, BR"
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor="profile-bio">Bio curta</FieldLabel>
                  <textarea
                    id="profile-bio"
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Seu foco atual do ano ou uma breve descrição..."
                    className="w-full rounded-xl border border-input bg-secondary px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:border-primary/60 resize-none"
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="profile-mantra">
                    Mantra / Foco Central do Ano (opcional)
                  </FieldLabel>
                  <TactileInput
                    id="profile-mantra"
                    type="text"
                    value={mantra}
                    onChange={(e) => setMantra(e.target.value)}
                    placeholder="Ex.: Menos ruído, mais profundidade."
                  />
                </div>

                {!profile.avatarDataUrl && (
                  <div>
                    <FieldLabel>Cor do avatar por iniciais</FieldLabel>
                    <div className="flex flex-wrap items-center gap-2">
                      {AVATAR_COLOR_OPTIONS.map((hex) => {
                        const active = avatarColor === hex;
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setAvatarColor(hex)}
                            aria-label={`Selecionar cor ${hex}`}
                            className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform ${
                              active
                                ? 'border-foreground scale-110 shadow-sm'
                                : 'border-transparent opacity-80 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: hex }}
                          >
                            {active && <Check className="h-3.5 w-3.5 text-[#050507] stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setName(profile.name);
                      setDisplayName(profile.displayName);
                      setRole(profile.role);
                      setBio(profile.bio);
                      setMantra(profile.mantra ?? '');
                      setLocation(profile.location ?? '');
                      setAvatarColor(profile.avatarColor ?? '#8057E3');
                      setEditing(false);
                    }}
                    className="rounded-xl border border-input bg-secondary px-4 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors min-h-[38px]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[38px]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{hasUnsavedChanges ? 'Salvar Alterações' : 'Concluir'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Global Read-Only Stats (tabular-nums) */}
      <section aria-labelledby="profile-stats-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="profile-stats-heading"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Resumo de Estatísticas Globais
          </h2>
          <span className="text-[11px] text-muted-foreground">Histórico acumulado local</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <ObsidianKpiCard
            label="Tarefas Concluídas"
            value={String(globalStats.completedTasksCount)}
            trendText="entregas no histórico"
            trendTone={globalStats.completedTasksCount > 0 ? 'positive' : 'neutral'}
          />
          <ObsidianKpiCard
            label="Horas Focadas"
            value={formatHoursMinutes(globalStats.totalFocusedMinutes)}
            trendText="acumuladas no Modo Foco"
            trendTone={globalStats.totalFocusedMinutes > 0 ? 'positive' : 'neutral'}
          />
          <ObsidianKpiCard
            label="Projetos"
            value={`${globalStats.activeProjectsCount} / ${globalStats.completedProjectsCount}`}
            trendText="ativos · concluídos"
            trendTone="neutral"
          />
          <ObsidianKpiCard
            label="Maior Sequência"
            value={`🔥 ${globalStats.bestHabitStreak}d`}
            trendText="recorde em hábitos"
            trendTone={globalStats.bestHabitStreak > 0 ? 'positive' : 'neutral'}
          />
        </div>
      </section>

      {/* Section 3: Usage Seal & Active Pillars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Usage Seal Card */}
        <section className={`lg:col-span-5 ${SURFACE_CARD} p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Selo de Uso
            </span>
            <Award
              className="h-4 w-4"
              style={{ color: globalStats.activityLevel.tone }}
            />
          </div>

          <div className="rounded-xl border border-border bg-secondary/60 p-4 space-y-2">
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{
                  backgroundColor: globalStats.activityLevel.tone,
                  boxShadow: `0 0 10px ${globalStats.activityLevel.tone}99`,
                }}
              />
              <span className="text-base font-semibold text-foreground">
                {globalStats.activityLevel.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {globalStats.activityLevel.desc}
            </p>
            <div className="pt-2 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Índice de atividade</span>
              <span className="font-semibold text-foreground tabular-nums">
                {globalStats.totalActivityScore} pts
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Workspace</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <BrandLogo
                size="xs"
                alt={state.settings.appName.trim() || 'Vertex'}
                className="h-4 w-4 rounded"
              />
              <span>{state.settings.appName.trim() || 'NexusPlanner'} · Local-First</span>
            </span>
          </div>
        </section>

        {/* Active 5 Pillars Summary */}
        <section className={`lg:col-span-7 ${SURFACE_CARD} p-5 space-y-3.5`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Pilares Ativos ({resolvedPillars.length})
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Categorias centrais que equilibram seu planejamento
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('settings')}
              className="text-xs font-medium text-primary hover:underline whitespace-nowrap"
            >
              Personalizar →
            </button>
          </div>

          <div className="space-y-2">
            {resolvedPillars.map((pillar, idx) => (
              <div
                key={pillar.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: pillar.hex || PILLAR_COLOR_PRESETS[idx % PILLAR_COLOR_PRESETS.length],
                      boxShadow: `0 0 8px ${pillar.hex}88`,
                    }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground whitespace-normal break-words leading-snug">
                      {pillar.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Rótulo curto: {pillar.shortLabel}
                    </p>
                  </div>
                </div>
                <div className="text-right text-[11px] text-muted-foreground tabular-nums shrink-0">
                  <span className="font-medium text-foreground">{pillar.activeTasks}</span> pend.
                  {pillar.activeProjects > 0 && (
                    <span className="ml-1.5 text-primary">
                      · {pillar.activeProjects} foco
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
