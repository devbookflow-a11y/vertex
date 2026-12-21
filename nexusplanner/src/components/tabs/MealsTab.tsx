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
  StickyNote,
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

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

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

interface InlineMealFieldProps {
  label: string;
  value: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
  onSave: (nextValue: string) => void;
  imageSrc?: string;
  onOpenMedia?: () => void;
  onOpenLightbox?: () => void;
  thumbnailVariant?: 'today' | 'weekly';
}

const InlineMealField: React.FC<InlineMealFieldProps> = ({
  label,
  value,
  placeholder,
  icon: Icon,
  onSave,
  imageSrc,
  onOpenMedia,
  onOpenLightbox,
  thumbnailVariant = 'weekly',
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
      <div className="space-y-1.5 px-2 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
            <Icon className="h-3 w-3" />
            {label}
          </span>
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
            className="flex-1 min-w-0 h-9 rounded-lg border border-primary bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              commit();
            }}
            aria-label={`Salvar ${label}`}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shrink-0"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="group/meal rounded-lg border border-transparent hover:border-border hover:bg-muted/45 px-2.5 py-2 -mx-0.5 transition-colors">
      {/* Header row with meal label and discreet photo button */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={startEdit}
          className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground group-hover/meal:text-primary transition-colors text-left"
        >
          <Icon className="h-3 w-3" />
          {label}
        </button>

        {onOpenMedia && (
          <button
            type="button"
            onClick={onOpenMedia}
            title={imageSrc ? `Alterar ou remover foto (${label})` : `Adicionar foto (${label})`}
            aria-label={
              imageSrc ? `Alterar ou remover foto de ${label}` : `Adicionar foto para ${label}`
            }
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors shrink-0 ${
              imageSrc
                ? 'bg-[var(--primary-soft)] text-primary hover:bg-primary/25'
                : 'text-muted-foreground/70 hover:text-primary hover:bg-accent/70'
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Content + Optional Thumbnail */}
      {thumbnailVariant === 'weekly' && imageSrc ? (
        <div className="mt-1.5 flex sm:flex-col items-start gap-2.5 sm:gap-2">
          <button
            type="button"
            onClick={startEdit}
            className="min-w-0 flex-1 sm:w-full text-left focus-visible:outline-none"
          >
            <p
              className={`text-xs sm:text-[13px] leading-snug ${
                value.trim() ? 'text-foreground font-medium' : 'text-muted-foreground/65 italic'
              }`}
            >
              {value.trim() || placeholder}
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenLightbox}
            aria-label={`Ampliar foto de ${label}`}
            className="group/thumb relative shrink-0 w-16 h-16 sm:w-full sm:h-auto sm:aspect-video sm:max-h-36 overflow-hidden rounded-lg sm:rounded-xl border border-border dark:border-white/10 bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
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
        <div className="mt-0.5 space-y-2">
          <button
            type="button"
            onClick={startEdit}
            className="w-full text-left focus-visible:outline-none"
          >
            <p
              className={`text-xs sm:text-[13px] leading-snug ${
                value.trim() ? 'text-foreground font-medium' : 'text-muted-foreground/65 italic'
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
              className="group/thumb relative block w-full aspect-video max-h-32 overflow-hidden rounded-xl border border-border dark:border-white/10 bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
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
    <div className="space-y-5">
      {/* Header + Shopping Bridge + Week Actions */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-primary shrink-0">
              <Utensils className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                Cardápio Semanal
              </h1>
              <p className="text-xs text-muted-foreground">
                Toque em qualquer refeição para editar ou use o ícone de imagem para adicionar uma foto
              </p>
            </div>
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {safeShoppingUrl ? (
              <div className="flex items-center gap-1">
                <a
                  href={safeShoppingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px] whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Abrir Lista de Compras</span>
                </a>
                <button
                  type="button"
                  onClick={openShoppingUrlSheet}
                  title="Editar URL do app de compras"
                  aria-label="Editar URL do app de compras"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
                >
                  <Link2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openShoppingUrlSheet}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/60 hover:border-primary/40 transition-colors min-h-[36px] whitespace-nowrap"
              >
                <Link2 className="h-3.5 w-3.5 text-primary" />
                <span>Link de Compras</span>
              </button>
            )}

            <button
              type="button"
              onClick={duplicateMealPlanToNote}
              title="Salva uma cópia datada do cardápio atual em Anotações"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/60 transition-colors min-h-[36px] whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-primary" />
              <span>Duplicar Semana</span>
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors min-h-[36px] whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpar Cardápio</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1">
                <span className="text-[11px] font-medium text-destructive">Limpar tudo?</span>
                <button
                  type="button"
                  onClick={() => {
                    clearMealPlan();
                    setConfirmClear(false);
                  }}
                  className="rounded-md bg-destructive px-2 py-1 text-[11px] font-medium text-white"
                >
                  Sim
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  aria-label="Cancelar limpeza"
                  className="rounded-md p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Featured Card: Cardápio de Hoje */}
      {todayMeal && (
        <section
          aria-labelledby="today-meals-heading"
          className={`${SURFACE_CARD} border-primary/40 bg-card p-4 sm:p-5 space-y-3`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-xs font-semibold text-primary">
                Hoje · {todayMeta?.full}
              </span>
              <h2
                id="today-meals-heading"
                className="text-sm sm:text-base font-semibold tracking-tight text-foreground"
              >
                Refeições do Dia
              </h2>
            </div>
            <span className="text-[11px] text-muted-foreground hidden sm:inline">
              Clique no texto para editar ou na câmera para adicionar foto
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 sm:gap-3 pt-1">
            <div className="rounded-xl border border-border bg-secondary/60 p-2">
              <InlineMealField
                label="Café da manhã"
                value={todayMeal.breakfast}
                placeholder="Adicionar café da manhã..."
                icon={Coffee}
                onSave={(v) => handleUpdateField(todayDow, 'breakfast', v)}
                imageSrc={todayMeal.breakfastImage}
                thumbnailVariant="today"
                onOpenMedia={() =>
                  openMediaModal(
                    todayDow,
                    'breakfastImage',
                    'Café da manhã',
                    todayMeal.breakfast,
                    todayMeta?.full ?? 'Hoje',
                    todayMeal.breakfastImage
                  )
                }
                onOpenLightbox={() =>
                  todayMeal.breakfastImage &&
                  setLightboxPhoto({
                    src: todayMeal.breakfastImage,
                    mealLabel: 'Café da manhã',
                    dishTitle: todayMeal.breakfast,
                    dayLabel: todayMeta?.full ?? 'Hoje',
                  })
                }
              />
            </div>
            <div className="rounded-xl border border-border bg-secondary/60 p-2">
              <InlineMealField
                label="Almoço"
                value={todayMeal.lunch}
                placeholder="Definir almoço..."
                icon={Sun}
                onSave={(v) => handleUpdateField(todayDow, 'lunch', v)}
                imageSrc={todayMeal.lunchImage}
                thumbnailVariant="today"
                onOpenMedia={() =>
                  openMediaModal(
                    todayDow,
                    'lunchImage',
                    'Almoço',
                    todayMeal.lunch,
                    todayMeta?.full ?? 'Hoje',
                    todayMeal.lunchImage
                  )
                }
                onOpenLightbox={() =>
                  todayMeal.lunchImage &&
                  setLightboxPhoto({
                    src: todayMeal.lunchImage,
                    mealLabel: 'Almoço',
                    dishTitle: todayMeal.lunch,
                    dayLabel: todayMeta?.full ?? 'Hoje',
                  })
                }
              />
            </div>
            <div className="rounded-xl border border-border bg-secondary/60 p-2">
              <InlineMealField
                label="Jantar"
                value={todayMeal.dinner}
                placeholder="Definir jantar..."
                icon={Moon}
                onSave={(v) => handleUpdateField(todayDow, 'dinner', v)}
                imageSrc={todayMeal.dinnerImage}
                thumbnailVariant="today"
                onOpenMedia={() =>
                  openMediaModal(
                    todayDow,
                    'dinnerImage',
                    'Jantar',
                    todayMeal.dinner,
                    todayMeta?.full ?? 'Hoje',
                    todayMeal.dinnerImage
                  )
                }
                onOpenLightbox={() =>
                  todayMeal.dinnerImage &&
                  setLightboxPhoto({
                    src: todayMeal.dinnerImage,
                    mealLabel: 'Jantar',
                    dishTitle: todayMeal.dinner,
                    dayLabel: todayMeta?.full ?? 'Hoje',
                  })
                }
              />
            </div>
            <div className="rounded-xl border border-border bg-secondary/60 p-2">
              <InlineMealField
                label="Notas / Preparo"
                value={todayMeal.notes}
                placeholder="Ex.: Marmitas ou sobras..."
                icon={StickyNote}
                onSave={(v) => handleUpdateField(todayDow, 'notes', v)}
              />
            </div>
          </div>
        </section>
      )}

      {/* 7-Day Weekly Meal Cards (Seg a Dom) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Semana Completa (Seg – Dom)
          </h2>
          <span className="text-xs text-muted-foreground">Edição rápida inline</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          {WEEK_DAYS_MON_FIRST.map((dayMeta) => {
            const dow = dayMeta.id as DayOfWeekIndex;
            const meal = mealByDow.get(dow);
            if (!meal) return null;
            const isToday = dow === todayDow;
            const isCopying = copySourceDow === dow;

            return (
              <article
                key={dow}
                className={`${SURFACE_CARD} p-4 space-y-2.5 ${
                  isToday ? 'border-primary/45 ring-1 ring-primary/15' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <h3
                      className={`text-sm font-semibold ${
                        isToday ? 'text-primary' : 'text-foreground'
                      }`}
                    >
                      {dayMeta.full}
                    </h3>
                    {isToday && (
                      <span className="rounded-sm bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        Hoje
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCopySourceDow(isCopying ? null : dow)}
                    title="Replicar este dia para outros dias da semana"
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      isCopying
                        ? 'bg-[var(--primary-soft)] text-primary'
                        : 'text-muted-foreground hover:text-foreground hover:bg-accent/60'
                    }`}
                  >
                    <Repeat className="h-3 w-3" />
                    <span>Replicar</span>
                  </button>
                </div>

                {/* Quick Inline Replicate Strip */}
                {isCopying && (
                  <div className="rounded-lg border border-primary/30 bg-[var(--primary-soft)]/40 p-2.5 space-y-2">
                    <p className="text-[11px] font-medium text-foreground">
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
                        className="rounded-md bg-card border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:border-primary/50"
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
                        className="rounded-md bg-card border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:border-primary/50"
                      >
                        Seg–Sex
                      </button>
                      <button
                        type="button"
                        onClick={() => setCopySourceDow(null)}
                        className="rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-0.5">
                  <InlineMealField
                    label="Café da manhã"
                    value={meal.breakfast}
                    placeholder="Opcional — toque para preencher"
                    icon={Coffee}
                    onSave={(v) => handleUpdateField(dow, 'breakfast', v)}
                    imageSrc={meal.breakfastImage}
                    thumbnailVariant="weekly"
                    onOpenMedia={() =>
                      openMediaModal(
                        dow,
                        'breakfastImage',
                        'Café da manhã',
                        meal.breakfast,
                        dayMeta.full,
                        meal.breakfastImage
                      )
                    }
                    onOpenLightbox={() =>
                      meal.breakfastImage &&
                      setLightboxPhoto({
                        src: meal.breakfastImage,
                        mealLabel: 'Café da manhã',
                        dishTitle: meal.breakfast,
                        dayLabel: dayMeta.full,
                      })
                    }
                  />
                  <InlineMealField
                    label="Almoço"
                    value={meal.lunch}
                    placeholder="Toque para planejar o almoço..."
                    icon={Sun}
                    onSave={(v) => handleUpdateField(dow, 'lunch', v)}
                    imageSrc={meal.lunchImage}
                    thumbnailVariant="weekly"
                    onOpenMedia={() =>
                      openMediaModal(
                        dow,
                        'lunchImage',
                        'Almoço',
                        meal.lunch,
                        dayMeta.full,
                        meal.lunchImage
                      )
                    }
                    onOpenLightbox={() =>
                      meal.lunchImage &&
                      setLightboxPhoto({
                        src: meal.lunchImage,
                        mealLabel: 'Almoço',
                        dishTitle: meal.lunch,
                        dayLabel: dayMeta.full,
                      })
                    }
                  />
                  <InlineMealField
                    label="Jantar"
                    value={meal.dinner}
                    placeholder="Toque para planejar o jantar..."
                    icon={Moon}
                    onSave={(v) => handleUpdateField(dow, 'dinner', v)}
                    imageSrc={meal.dinnerImage}
                    thumbnailVariant="weekly"
                    onOpenMedia={() =>
                      openMediaModal(
                        dow,
                        'dinnerImage',
                        'Jantar',
                        meal.dinner,
                        dayMeta.full,
                        meal.dinnerImage
                      )
                    }
                    onOpenLightbox={() =>
                      meal.dinnerImage &&
                      setLightboxPhoto({
                        src: meal.dinnerImage,
                        mealLabel: 'Jantar',
                        dishTitle: meal.dinner,
                        dayLabel: dayMeta.full,
                      })
                    }
                  />
                  <InlineMealField
                    label="Notas"
                    value={meal.notes}
                    placeholder="Ex.: Marmitas ou sobras planejadas"
                    icon={StickyNote}
                    onSave={(v) => handleUpdateField(dow, 'notes', v)}
                  />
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
            ? `${mediaTarget.dayLabel} · ${mediaTarget.mealLabel}${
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
                className="mr-auto inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remover Imagem</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeMediaModal}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="meal-image-form"
              disabled={compressing || !activePreviewSrc}
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-45 disabled:pointer-events-none transition-colors shrink-0"
            >
              Salvar Imagem
            </button>
          </>
        }
      >
        <form id="meal-image-form" onSubmit={handleSaveMealImage} className="space-y-4">
          {/* Segmented control: Enviar Foto vs Colar URL */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 border border-border/60">
            <button
              type="button"
              onClick={() => {
                setMediaMode('upload');
                setMediaError(null);
                setPreviewImgError(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all ${
                mediaMode === 'upload'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all ${
                mediaMode === 'url'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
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
                className="w-full flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border hover:border-primary/60 bg-secondary/45 hover:bg-secondary/70 px-4 py-6 text-center transition-colors"
              >
                {compressing ? (
                  <>
                    <Loader2 className="h-6 w-6 text-primary animate-spin" />
                    <p className="text-xs font-medium text-foreground">
                      Comprimindo imagem para uso local...
                    </p>
                  </>
                ) : (
                  <>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-primary">
                      <Upload className="h-5 w-5" />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-xs sm:text-sm font-medium text-foreground">
                        {uploadedDataUrl
                          ? 'Escolher outra foto do dispositivo'
                          : 'Toque para enviar ou arraste uma foto'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Redimensionada automaticamente (máx. 600px · WebP/JPEG leve)
                      </p>
                    </div>
                  </>
                )}
              </button>

              {uploadedInfo && uploadedDataUrl && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
                  <span className="text-foreground font-medium">Imagem otimizada pronta</span>
                  <span className="tabular-nums">
                    ~{uploadedInfo.sizeKb} KB
                    {uploadedInfo.width > 0 ? ` · ${uploadedInfo.width}×${uploadedInfo.height}px` : ''}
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
                autoFocus
              />
              <p className="text-[11px] text-muted-foreground">
                Cole o link direto de uma foto ou receita. A pré-visualização aparece abaixo.
              </p>
            </div>
          )}

          {mediaError && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{mediaError}</span>
            </div>
          )}

          {/* Live Preview */}
          {activePreviewSrc && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Pré-visualização
                </span>
                {previewImgError && (
                  <span className="text-[11px] text-destructive">
                    Não foi possível carregar este link
                  </span>
                )}
              </div>
              <div className="relative overflow-hidden rounded-xl border border-border dark:border-white/10 bg-secondary/50 aspect-video flex items-center justify-center">
                {previewImgError ? (
                  <div className="flex flex-col items-center gap-1.5 p-4 text-center text-muted-foreground">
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
                className="mr-auto rounded-xl border border-border px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors shrink-0"
              >
                Remover
              </button>
            )}
            <button
              type="button"
              onClick={() => setLinkSheetOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="meals-shopping-link-form"
              className="flex-1 sm:flex-none rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors shrink-0"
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
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Quando preenchido, um botão de acesso direto "Abrir Lista de Compras" aparecerá no
              topo da tela de Refeições.
            </p>
          </div>
        </form>
      </ResponsiveSheet>

      {/* Fullscreen Meal Photo Lightbox */}
      <MealPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
};
