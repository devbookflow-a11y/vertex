import React, { useMemo, useRef, useState } from 'react';
import {
  Utensils,
  ExternalLink,
  Link2,
  Copy,
  Trash2,
  Check,
  X,
  Coffee,
  Sun,
  Moon,
  Apple,
  Repeat,
  ImagePlus,
  Upload,
  Maximize2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  DAYS_OF_WEEK,
  DayOfWeekIndex,
  MealDay,
  WEEK_DAYS_MON_FIRST,
  formatSafeUrl,
  getTodayDayOfWeek,
} from '../../types/planner';
import {
  compressMealImageFile,
  estimateDataUrlKb,
  validateMealImageUrl,
} from '../../utils/mealImage';
import {
  LightboxMealPhoto,
  MealPhotoLightbox,
  MealThumbnail,
} from '../MealImageLightbox';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import { DeepLinkInput, FieldLabel, TactileInput } from '../ui/TactileFormControls';

type MealFieldKey = 'breakfast' | 'lunch' | 'dinner' | 'notes';
type MealImageFieldKey = 'breakfastImage' | 'lunchImage' | 'dinnerImage';
type MediaInputMode = 'upload' | 'url';

interface MediaModalTarget {
  dow: DayOfWeekIndex;
  imageField: MealImageFieldKey;
  mealLabel: string;
  dishTitle: string;
  dayLabel: string;
  currentImage?: string;
}

interface MealPeriodMeta {
  field: MealFieldKey;
  imageField?: MealImageFieldKey;
  label: string;
  timeHint: string;
  placeholder: string;
  dotColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MEAL_PERIODS: MealPeriodMeta[] = [
  {
    field: 'breakfast',
    imageField: 'breakfastImage',
    label: 'Café da manhã',
    timeHint: 'Manhã',
    placeholder: 'Adicionar café da manhã...',
    dotColor: '#F9D354',
    icon: Coffee,
  },
  {
    field: 'lunch',
    imageField: 'lunchImage',
    label: 'Almoço',
    timeHint: 'Meio-dia',
    placeholder: 'Definir almoço...',
    dotColor: 'var(--lime)',
    icon: Sun,
  },
  {
    field: 'notes',
    label: 'Lanche',
    timeHint: 'Tarde • Notas',
    placeholder: 'Lanche da tarde ou notas de preparo...',
    dotColor: '#FB7185',
    icon: Apple,
  },
  {
    field: 'dinner',
    imageField: 'dinnerImage',
    label: 'Jantar',
    timeHint: 'Noite',
    placeholder: 'Definir jantar...',
    dotColor: 'var(--accent)',
    icon: Moon,
  },
];

interface InlineMealFieldProps {
  label: string;
  timeHint?: string;
  dotColor: string;
  value: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
  onSave: (nextValue: string) => void;
  imageSrc?: string;
  onOpenMedia?: () => void;
  onOpenLightbox?: () => void;
  variant: 'today' | 'weekly';
}

const InlineMealField: React.FC<InlineMealFieldProps> = ({
  label,
  timeHint,
  dotColor,
  value,
  placeholder,
  icon: Icon,
  onSave,
  imageSrc,
  onOpenMedia,
  onOpenLightbox,
  variant,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const startEdit = () => {
    setDraft(value);
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onSave(trimmed);
    }
  };

  const cancel = () => {
    setDraft(value);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className={variant === 'today' ? 'space-y-2.5' : 'py-2.5 space-y-2'}>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                cancel();
              }
            }}
            placeholder={placeholder}
            className="flex-1 min-w-0 h-9 rounded-xl border border-[var(--accent)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              commit();
            }}
            aria-label={`Salvar ${label}`}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white shrink-0"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={variant === 'today' ? 'space-y-3' : 'py-3 first:pt-0 last:pb-0 space-y-2'}>
      <div
        className={`flex items-center justify-between gap-2 ${
          variant === 'today' ? 'pb-2.5 border-b border-[var(--card-border)]' : ''
        }`}
      >
        <button
          type="button"
          onClick={startEdit}
          className="inline-flex flex-wrap items-center gap-1.5 text-left group min-w-0"
        >
          <span
            className="h-1.5 w-1.5 rounded-full shrink-0"
            style={{ backgroundColor: dotColor }}
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-[var(--text-main)] group-hover:text-[var(--accent)] transition-colors">
            {label}
          </span>
          {timeHint && (
            <span className="text-[11px] text-[var(--text-muted)]">• {timeHint}</span>
          )}
        </button>

        {onOpenMedia && (
          <button
            type="button"
            onClick={onOpenMedia}
            title={imageSrc ? `Alterar ou remover foto (${label})` : `Adicionar foto (${label})`}
            aria-label={
              imageSrc ? `Alterar ou remover foto de ${label}` : `Adicionar foto para ${label}`
            }
            className={`inline-flex h-6 w-6 items-center justify-center rounded-lg transition-colors shrink-0 ${
              imageSrc
                ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--card-border)]/40'
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {variant === 'weekly' && imageSrc ? (
        <div className="flex sm:flex-col items-start gap-2.5 sm:gap-2">
          <button
            type="button"
            onClick={startEdit}
            className="min-w-0 flex-1 sm:w-full text-left focus-visible:outline-none"
          >
            <p
              className={`text-xs sm:text-[13px] whitespace-normal break-words leading-snug ${
                value.trim()
                  ? 'text-[var(--text-main)] font-medium'
                  : 'text-[var(--text-muted)]/70 italic'
              }`}
            >
              {value.trim() || placeholder}
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenLightbox}
            aria-label={`Ampliar foto de ${label}`}
            className="group/thumb relative shrink-0 w-16 h-16 sm:w-full sm:h-auto sm:aspect-video sm:max-h-32 overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] focus-visible:outline-none"
          >
            <MealThumbnail
              src={imageSrc}
              alt={`${label}: ${value.trim() || 'Refeição'}`}
              className="h-full w-full object-cover transition-transform duration-200 group-hover/thumb:scale-[1.03]"
            />
            <span className="pointer-events-none absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/45 via-transparent to-transparent p-1.5 opacity-0 group-hover/thumb:opacity-100 transition-opacity">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-black/70 text-white">
                <Maximize2 className="h-3 w-3" />
              </span>
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={startEdit}
            className="w-full text-left focus-visible:outline-none"
          >
            <p
              className={`text-xs sm:text-sm whitespace-normal break-words leading-snug ${
                value.trim()
                  ? 'text-[var(--text-main)] font-medium'
                  : 'text-[var(--text-muted)]/70 italic'
              }`}
            >
              {value.trim() || placeholder}
            </p>
          </button>

          {imageSrc && (
            <button
              type="button"
              onClick={onOpenLightbox}
              aria-label={`Ampliar foto de ${label}`}
              className="group/thumb relative block w-full aspect-video max-h-32 overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] focus-visible:outline-none"
            >
              <MealThumbnail
                src={imageSrc}
                alt={`${label}: ${value.trim() || 'Refeição'}`}
                className="h-full w-full object-cover transition-transform duration-200 group-hover/thumb:scale-[1.03]"
              />
              <span className="pointer-events-none absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/45 via-transparent to-transparent p-1.5 opacity-0 group-hover/thumb:opacity-100 transition-opacity">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-black/70 text-white">
                  <Maximize2 className="h-3 w-3" />
                </span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const MealsTab: React.FC = () => {
  const {
    state,
    updateSettings,
    updateMealDay,
    copyMealDayTo,
    duplicateMealPlanToNote,
    clearMealPlan,
    showToast,
  } = usePlanner();

  const todayDow = getTodayDayOfWeek() as DayOfWeekIndex;
  const todayMeta = DAYS_OF_WEEK.find((d) => d.id === todayDow);

  // Shopping Link Modal state
  const [linkSheetOpen, setLinkSheetOpen] = useState(false);
  const [shoppingUrlDraft, setShoppingUrlDraft] = useState(state.settings.shoppingListUrl ?? '');

  // Replicate day popover state
  const [copySourceDow, setCopySourceDow] = useState<DayOfWeekIndex | null>(null);

  // Two-step inline clear confirmation
  const [confirmClear, setConfirmClear] = useState(false);

  // Meal photo media modal state
  const [mediaTarget, setMediaTarget] = useState<MediaModalTarget | null>(null);
  const [mediaMode, setMediaMode] = useState<MediaInputMode>('upload');
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [uploadedInfo, setUploadedInfo] = useState<{
    sizeKb: number;
    width: number;
    height: number;
  } | null>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [previewImgError, setPreviewImgError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Fullscreen photo lightbox state
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxMealPhoto | null>(null);

  const mealByDow = useMemo(() => {
    const map = new Map<DayOfWeekIndex, MealDay>();
    for (const m of state.mealPlan) map.set(m.dayOfWeek, m);
    return map;
  }, [state.mealPlan]);

  const todayMeal = mealByDow.get(todayDow);
  const safeShoppingUrl = formatSafeUrl(state.settings.shoppingListUrl);

  const weeklyStats = useMemo(() => {
    let plannedSlots = 0;
    let photoCount = 0;
    for (const m of state.mealPlan) {
      if (m.breakfast.trim()) plannedSlots += 1;
      if (m.lunch.trim()) plannedSlots += 1;
      if (m.notes.trim()) plannedSlots += 1;
      if (m.dinner.trim()) plannedSlots += 1;
      if (m.breakfastImage) photoCount += 1;
      if (m.lunchImage) photoCount += 1;
      if (m.dinnerImage) photoCount += 1;
    }
    return { plannedSlots, totalSlots: 28, photoCount };
  }, [state.mealPlan]);

  const openShoppingUrlSheet = () => {
    setShoppingUrlDraft(state.settings.shoppingListUrl ?? '');
    setLinkSheetOpen(true);
  };

  const handleSaveShoppingUrl = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ shoppingListUrl: shoppingUrlDraft.trim() });
    showToast(
      shoppingUrlDraft.trim()
        ? 'Atalho de Lista de Compras salvo!'
        : 'Atalho de Lista de Compras removido.',
      'success'
    );
    setLinkSheetOpen(false);
  };

  const handleUpdateField = (dow: DayOfWeekIndex, field: MealFieldKey, val: string) => {
    updateMealDay(dow, { [field]: val });
  };

  const openMediaModal = (
    dow: DayOfWeekIndex,
    imageField: MealImageFieldKey,
    mealLabel: string,
    dishTitle: string,
    dayLabel: string,
    currentImage?: string
  ) => {
    setMediaTarget({ dow, imageField, mealLabel, dishTitle, dayLabel, currentImage });
    setMediaError(null);
    setPreviewImgError(false);
    setCompressing(false);

    if (currentImage && currentImage.startsWith('http')) {
      setMediaMode('url');
      setUrlDraft(currentImage);
      setUploadedDataUrl(null);
      setUploadedInfo(null);
    } else if (currentImage && currentImage.startsWith('data:image/')) {
      setMediaMode('upload');
      setUploadedDataUrl(currentImage);
      const kb = estimateDataUrlKb(currentImage);
      setUploadedInfo(kb ? { sizeKb: kb, width: 0, height: 0 } : null);
      setUrlDraft('');
    } else {
      setMediaMode('upload');
      setUploadedDataUrl(null);
      setUploadedInfo(null);
      setUrlDraft('');
    }
  };

  const closeMediaModal = () => {
    setMediaTarget(null);
    setMediaError(null);
    setCompressing(false);
  };

  const processSelectedFile = async (file: File | undefined) => {
    if (!file) return;
    setMediaError(null);
    setPreviewImgError(false);
    setCompressing(true);
    try {
      const result = await compressMealImageFile(file);
      setUploadedDataUrl(result.dataUrl);
      setUploadedInfo({
        sizeKb: result.sizeKb,
        width: result.width,
        height: result.height,
      });
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Não foi possível processar esta imagem.'
      );
    } finally {
      setCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const validatedUrlDraft = useMemo(() => validateMealImageUrl(urlDraft), [urlDraft]);

  const activePreviewSrc =
    mediaMode === 'upload' ? uploadedDataUrl : validatedUrlDraft;

  const handleSaveMealImage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaTarget) return;

    const finalImage = mediaMode === 'upload' ? uploadedDataUrl : validatedUrlDraft;
    if (!finalImage) {
      setMediaError(
        mediaMode === 'upload'
          ? 'Envie uma foto do dispositivo antes de salvar.'
          : 'Informe uma URL de imagem válida (ex.: https://...).'
      );
      return;
    }

    updateMealDay(mediaTarget.dow, { [mediaTarget.imageField]: finalImage });
    showToast(`Foto de ${mediaTarget.mealLabel} salva!`, 'success');
    closeMediaModal();
  };

  const handleRemoveMealImage = () => {
    if (!mediaTarget) return;
    updateMealDay(mediaTarget.dow, { [mediaTarget.imageField]: undefined });
    showToast(`Foto de ${mediaTarget.mealLabel} removida.`);
    closeMediaModal();
  };

  return (
    <div className="space-y-6">
      {/* Header Row + Actions */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            NUTRIÇÃO & CARDÁPIO
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
            Refeições
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Organize o cardápio por período com edição inline rápida e fotos de referência.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {safeShoppingUrl ? (
            <div className="flex items-center gap-1">
              <a
                href={safeShoppingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity min-h-[38px]"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>Lista de Compras</span>
              </a>
              <button
                type="button"
                onClick={openShoppingUrlSheet}
                title="Editar URL do app de compras"
                aria-label="Editar URL do app de compras"
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[var(--card-border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors"
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={openShoppingUrlSheet}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-main)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors min-h-[38px]"
            >
              <Link2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span>Link de Compras</span>
            </button>
          )}

          <button
            type="button"
            onClick={duplicateMealPlanToNote}
            title="Salva uma cópia datada do cardápio atual em Anotações"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-main)] hover:border-[var(--card-hover)] transition-colors min-h-[38px]"
          >
            <Copy className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span>Duplicar Semana</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-destructive hover:border-destructive/40 transition-colors min-h-[38px]"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              <span>Limpar</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-1.5 min-h-[38px]">
              <span className="text-[11px] font-medium text-destructive">Limpar tudo?</span>
              <button
                type="button"
                onClick={() => {
                  clearMealPlan();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-destructive px-2 py-1 text-[11px] font-semibold text-white"
              >
                Sim
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                aria-label="Cancelar limpeza"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Featured Modular Period Cards for Today (Café da manhã, Almoço, Lanche, Jantar) */}
      {todayMeal && (
        <section aria-labelledby="today-meals-heading" className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2
                id="today-meals-heading"
                className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)]"
              >
                Cardápio de Hoje
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                • {todayMeta?.full}
              </span>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
              {weeklyStats.plannedSlots}/{weeklyStats.totalSlots} períodos planejados •{' '}
              {weeklyStats.photoCount} fotos
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
            {MEAL_PERIODS.map((period) => {
              const fieldVal = todayMeal[period.field];
              const imageSrc = period.imageField ? todayMeal[period.imageField] : undefined;
              return (
                <article
                  key={period.field}
                  className="bento rounded-2xl p-5 flex flex-col justify-between h-auto"
                >
                  <InlineMealField
                    label={period.label}
                    timeHint={period.timeHint}
                    dotColor={period.dotColor}
                    value={fieldVal}
                    placeholder={period.placeholder}
                    icon={period.icon}
                    onSave={(v) => handleUpdateField(todayDow, period.field, v)}
                    imageSrc={imageSrc}
                    variant="today"
                    onOpenMedia={
                      period.imageField
                        ? () =>
                            openMediaModal(
                              todayDow,
                              period.imageField!,
                              period.label,
                              fieldVal,
                              todayMeta?.full ?? 'Hoje',
                              imageSrc
                            )
                        : undefined
                    }
                    onOpenLightbox={
                      imageSrc
                        ? () =>
                            setLightboxPhoto({
                              src: imageSrc,
                              mealLabel: period.label,
                              dishTitle: fieldVal,
                              dayLabel: todayMeta?.full ?? 'Hoje',
                            })
                        : undefined
                    }
                  />
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 7-Day Weekly Meal Cards (Seg a Dom) */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-main)]">
              Semana Completa (Seg – Dom)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Toque em qualquer período para editar inline ou replique um dia inteiro
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          {WEEK_DAYS_MON_FIRST.map((dayMeta) => {
            const dow = dayMeta.id as DayOfWeekIndex;
            const meal = mealByDow.get(dow);
            if (!meal) return null;
            const isToday = dow === todayDow;
            const isCopying = copySourceDow === dow;
            const filledCount = MEAL_PERIODS.filter((p) => meal[p.field].trim().length > 0).length;

            return (
              <article
                key={dow}
                className={`bento rounded-2xl p-5 space-y-3.5 h-auto ${
                  isToday ? 'ring-1 ring-[var(--accent)]/50' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--card-border)]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: isToday ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                      aria-hidden="true"
                    />
                    <h3
                      className={`text-sm font-semibold ${
                        isToday ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'
                      }`}
                    >
                      {dayMeta.full}
                    </h3>
                    {isToday && (
                      <span className="text-[11px] font-medium text-[var(--accent)]">• Hoje</span>
                    )}
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      • {filledCount}/4
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCopySourceDow(isCopying ? null : dow)}
                    title="Replicar este dia para outros dias da semana"
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors shrink-0 ${
                      isCopying
                        ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--card-border)]/40'
                    }`}
                  >
                    <Repeat className="h-3 w-3 shrink-0" />
                    <span>Replicar</span>
                  </button>
                </div>

                {/* Quick Inline Replicate Strip */}
                {isCopying && (
                  <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-tint)] p-3 space-y-2">
                    <p className="text-[11px] font-medium text-[var(--text-main)]">
                      Copiar cardápio de {dayMeta.full} para:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextDow = ((dow + 1) % 7) as DayOfWeekIndex;
                          copyMealDayTo(dow, [nextDow]);
                          setCopySourceDow(null);
                        }}
                        className="rounded-lg bg-[var(--card)] border border-[var(--card-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--accent)]"
                      >
                        Dia seguinte
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const weekdays: DayOfWeekIndex[] = [1, 2, 3, 4, 5].filter(
                            (d) => d !== dow
                          ) as DayOfWeekIndex[];
                          copyMealDayTo(dow, weekdays);
                          setCopySourceDow(null);
                        }}
                        className="rounded-lg bg-[var(--card)] border border-[var(--card-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--accent)]"
                      >
                        Seg–Sex
                      </button>
                      <button
                        type="button"
                        onClick={() => setCopySourceDow(null)}
                        className="rounded-lg px-2 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                )}

                {/* 4 Periods Separated by Capillary Dividers */}
                <div className="divide-y divide-[var(--card-border)]">
                  {MEAL_PERIODS.map((period) => {
                    const fieldVal = meal[period.field];
                    const imageSrc = period.imageField ? meal[period.imageField] : undefined;
                    return (
                      <InlineMealField
                        key={period.field}
                        label={period.label}
                        dotColor={period.dotColor}
                        value={fieldVal}
                        placeholder={period.placeholder}
                        icon={period.icon}
                        onSave={(v) => handleUpdateField(dow, period.field, v)}
                        imageSrc={imageSrc}
                        variant="weekly"
                        onOpenMedia={
                          period.imageField
                            ? () =>
                                openMediaModal(
                                  dow,
                                  period.imageField!,
                                  period.label,
                                  fieldVal,
                                  dayMeta.full,
                                  imageSrc
                                )
                            : undefined
                        }
                        onOpenLightbox={
                          imageSrc
                            ? () =>
                                setLightboxPhoto({
                                  src: imageSrc,
                                  mealLabel: period.label,
                                  dishTitle: fieldVal,
                                  dayLabel: dayMeta.full,
                                })
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Meal Image Upload / URL Modal */}
      <ResponsiveSheet
        open={Boolean(mediaTarget)}
        onClose={closeMediaModal}
        title="Foto da Refeição"
        subtitle={
          mediaTarget
            ? `${mediaTarget.dayLabel} • ${mediaTarget.mealLabel}${
                mediaTarget.dishTitle.trim() ? ` — ${mediaTarget.dishTitle.trim()}` : ''
              }`
            : undefined
        }
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {mediaTarget?.currentImage && (
              <button
                type="button"
                onClick={handleRemoveMealImage}
                className="mr-auto inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/12 transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remover Imagem</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeMediaModal}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="meal-image-form"
              disabled={compressing || !activePreviewSrc}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all shrink-0 cursor-pointer"
            >
              Salvar Imagem
            </button>
          </>
        }
      >
        <form id="meal-image-form" onSubmit={handleSaveMealImage} className="space-y-4">
          {/* Segmented control: Enviar Foto vs Colar URL */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setMediaMode('upload');
                setMediaError(null);
                setPreviewImgError(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 min-h-[38px] text-xs font-medium transition-colors cursor-pointer ${
                mediaMode === 'upload'
                  ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground border border-transparent'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Enviar Foto</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaMode('url');
                setMediaError(null);
                setPreviewImgError(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 min-h-[38px] text-xs font-medium transition-colors cursor-pointer ${
                mediaMode === 'url'
                  ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground border border-transparent'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Colar URL</span>
            </button>
          </div>

          {mediaMode === 'upload' ? (
            <div className="space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void processSelectedFile(file);
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  void processSelectedFile(file);
                }}
                disabled={compressing}
                className="w-full flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--card-border)] hover:border-[var(--accent)] bg-[var(--bg-surface)] px-4 py-6 text-center transition-colors"
              >
                {compressing ? (
                  <>
                    <Loader2 className="h-6 w-6 text-[var(--accent)] animate-spin" />
                    <p className="text-xs font-medium text-[var(--text-main)]">
                      Comprimindo imagem para uso local...
                    </p>
                  </>
                ) : (
                  <>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-[var(--accent)]">
                      <Upload className="h-5 w-5" />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-xs sm:text-sm font-medium text-[var(--text-main)]">
                        {uploadedDataUrl
                          ? 'Escolher outra foto do dispositivo'
                          : 'Toque para enviar ou arraste uma foto'}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Redimensionada automaticamente (máx. 600px • WebP/JPEG leve)
                      </p>
                    </div>
                  </>
                )}
              </button>

              {uploadedInfo && uploadedDataUrl && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                  <span className="text-[var(--text-main)] font-medium">Imagem otimizada pronta</span>
                  <span className="font-mono tabular-nums">
                    ~{uploadedInfo.sizeKb} KB
                    {uploadedInfo.width > 0 ? ` • ${uploadedInfo.width}×${uploadedInfo.height}px` : ''}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <FieldLabel htmlFor="meal-image-url-input">URL da Imagem</FieldLabel>
              <TactileInput
                id="meal-image-url-input"
                type="url"
                value={urlDraft}
                onChange={(e) => {
                  setUrlDraft(e.target.value);
                  setMediaError(null);
                  setPreviewImgError(false);
                }}
                placeholder="https://images.unsplash.com/..."
              />
              <p className="text-[11px] text-[var(--text-muted)]">
                Cole o link direto de uma foto ou receita. A pré-visualização aparece abaixo.
              </p>
            </div>
          )}

          {mediaError && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="whitespace-normal break-words leading-snug">{mediaError}</span>
            </div>
          )}

          {/* Live Preview */}
          {activePreviewSrc && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Pré-visualização
                </span>
                {previewImgError && (
                  <span className="text-[11px] text-destructive">
                    Não foi possível carregar este link
                  </span>
                )}
              </div>
              <div className="relative overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--bg-surface)] aspect-video flex items-center justify-center">
                {previewImgError ? (
                  <div className="flex flex-col items-center gap-1.5 p-4 text-center text-[var(--text-muted)]">
                    <Utensils className="h-6 w-6 opacity-60" />
                    <p className="text-[11px]">
                      Verifique se a URL aponta diretamente para um arquivo de imagem.
                    </p>
                  </div>
                ) : (
                  <img
                    src={activePreviewSrc}
                    alt={`Pré-visualização de ${mediaTarget?.mealLabel ?? 'refeição'}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewImgError(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            </div>
          )}
        </form>
      </ResponsiveSheet>

      {/* Shopping App Deep Link Configuration Sheet */}
      <ResponsiveSheet
        open={linkSheetOpen}
        onClose={() => setLinkSheetOpen(false)}
        title="Ponte para Lista de Compras"
        subtitle="Salve o link do seu app de mercado/despensa (ex.: SmartCart, Keep, Notion)"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {state.settings.shoppingListUrl && (
              <button
                type="button"
                onClick={() => {
                  updateSettings({ shoppingListUrl: '' });
                  setShoppingUrlDraft('');
                  setLinkSheetOpen(false);
                  showToast('Atalho de compras removido.');
                }}
                className="mr-auto inline-flex items-center justify-center min-h-[40px] rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/12 transition-colors shrink-0 cursor-pointer"
              >
                Remover
              </button>
            )}
            <button
              type="button"
              onClick={() => setLinkSheetOpen(false)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="meals-shopping-link-form"
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              Salvar Atalho
            </button>
          </>
        }
      >
        <form id="meals-shopping-link-form" onSubmit={handleSaveShoppingUrl} className="space-y-4">
          <div>
            <FieldLabel>URL do Aplicativo de Compras</FieldLabel>
            <DeepLinkInput
              value={shoppingUrlDraft}
              onChange={setShoppingUrlDraft}
              placeholder="https://smartcart.app ou keep.google.com/..."
            />
            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
              Quando preenchido, um botão de acesso direto "Lista de Compras" aparecerá no topo da
              tela de Refeições.
            </p>
          </div>
        </form>
      </ResponsiveSheet>

      {/* Fullscreen Meal Photo Lightbox */}
      <MealPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
};
