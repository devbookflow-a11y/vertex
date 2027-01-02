import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Dumbbell,
  Link2,
  Loader2,
  Maximize2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  compressMealImageFile,
  estimateDataUrlKb,
  validateMealImageUrl,
} from '../../utils/mealImage';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import { FieldLabel, TactileInput } from '../ui/TactileFormControls';

export interface LightboxExercisePhoto {
  src: string;
  exerciseName: string;
  setsReps?: string;
  workoutTitle?: string;
}

interface ExerciseThumbnailProps {
  src: string;
  alt: string;
  onClick?: () => void;
  sizeClass?: string;
}

export const ExerciseThumbnail: React.FC<ExerciseThumbnailProps> = ({
  src,
  alt,
  onClick,
  sizeClass = 'w-14 h-14',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const inner = failed ? (
    <div
      className="flex h-full w-full items-center justify-center bg-secondary text-muted-foreground"
      role="img"
      aria-label={alt}
    >
      <Dumbbell className="h-4 w-4 opacity-70" />
    </div>
  ) : (
    <>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-200 group-hover/exthumb:scale-105"
      />
      {onClick && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 group-hover/exthumb:opacity-100 transition-opacity">
          <Maximize2 className="h-3.5 w-3.5 text-white" />
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        title="Ampliar imagem do exercício"
        aria-label={`Ampliar imagem de ${alt}`}
        className={`group/exthumb relative shrink-0 ${sizeClass} overflow-hidden rounded-xl border border-white/10 bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      className={`relative shrink-0 ${sizeClass} overflow-hidden rounded-xl border border-white/10 bg-secondary/60`}
    >
      {inner}
    </div>
  );
};

interface ExercisePhotoLightboxProps {
  photo: LightboxExercisePhoto | null;
  onClose: () => void;
}

export const ExercisePhotoLightbox: React.FC<ExercisePhotoLightboxProps> = ({
  photo,
  onClose,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [photo?.src]);

  useEffect(() => {
    if (!photo) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [photo, onClose]);

  if (!photo) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Visualização de ${photo.exerciseName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 sm:p-6 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col max-w-2xl w-full rounded-2xl border border-white/10 bg-[#111116] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="min-w-0">
            {photo.workoutTitle && (
              <p className="text-xs font-medium text-[#A78BFA] truncate">{photo.workoutTitle}</p>
            )}
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                {photo.exerciseName}
              </h3>
              {photo.setsReps && (
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/80 tabular-nums shrink-0">
                  {photo.setsReps}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar visualização"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="bg-[#050507] flex items-center justify-center p-3 sm:p-5 max-h-[75vh]">
          {imgError ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-white/60">
              <Dumbbell className="h-8 w-8 opacity-60" />
              <p className="text-xs">
                Não foi possível carregar esta imagem. Verifique se o link externo ainda está ativo.
              </p>
            </div>
          ) : (
            <img
              src={photo.src}
              alt={photo.exerciseName}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="max-h-[68vh] w-auto max-w-full rounded-xl object-contain border border-white/10"
            />
          )}
        </div>
      </div>
    </div>
  );
};

export interface ExerciseImageTarget {
  exerciseId: string;
  exerciseName: string;
  currentImage?: string;
}

interface ExerciseImageModalProps {
  target: ExerciseImageTarget | null;
  onClose: () => void;
  onSave: (imageUrl: string) => void;
  onRemove: () => void;
}

export const ExerciseImageModal: React.FC<ExerciseImageModalProps> = ({
  target,
  onClose,
  onSave,
  onRemove,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [urlDraft, setUrlDraft] = useState('');
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [uploadedInfo, setUploadedInfo] = useState<{
    sizeKb: number;
    width: number;
    height: number;
  } | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    if (!target) return;
    const isData = Boolean(target.currentImage?.startsWith('data:image/'));
    setMode(target.currentImage && !isData ? 'url' : 'upload');
    setUrlDraft(target.currentImage && !isData ? target.currentImage : '');
    setUploadedDataUrl(isData ? target.currentImage ?? null : null);
    setUploadedInfo(
      isData && target.currentImage
        ? { sizeKb: estimateDataUrlKb(target.currentImage) ?? 40, width: 0, height: 0 }
        : null
    );
    setCompressing(false);
    setError(null);
    setPreviewError(false);
  }, [target]);

  const handleSelectFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setPreviewError(false);
    setCompressing(true);
    try {
      const compressed = await compressMealImageFile(file);
      setUploadedDataUrl(compressed.dataUrl);
      setUploadedInfo({
        sizeKb: compressed.sizeKb,
        width: compressed.width,
        height: compressed.height,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar a imagem.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const activePreviewSrc =
    mode === 'upload' ? uploadedDataUrl : validateMealImageUrl(urlDraft);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;

    if (mode === 'upload') {
      if (!uploadedDataUrl) {
        setError('Selecione uma imagem do dispositivo para salvar.');
        return;
      }
      onSave(uploadedDataUrl);
      onClose();
      return;
    }

    const validated = validateMealImageUrl(urlDraft);
    if (!validated) {
      setError('Cole uma URL válida começando com https:// ou http://.');
      return;
    }
    onSave(validated);
    onClose();
  };

  return (
    <ResponsiveSheet
      open={target !== null}
      onClose={onClose}
      title={target?.currentImage ? 'Imagem do Exercício' : 'Adicionar Imagem ao Exercício'}
      subtitle={target?.exerciseName}
      maxWidthClass="md:max-w-md"
      footer={
        <>
          {target?.currentImage && (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onClose();
              }}
              className="mr-auto inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-destructive/25 bg-destructive/5 px-3.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/12 transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remover Imagem</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="exercise-image-form"
            disabled={compressing || !activePreviewSrc}
            className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none transition-all shrink-0 cursor-pointer"
          >
            Salvar Imagem
          </button>
        </>
      }
    >
      <form id="exercise-image-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Segmented control: Enviar Foto vs Colar URL */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode('upload');
              setError(null);
              setPreviewError(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 min-h-[38px] text-xs font-medium transition-all cursor-pointer ${
              mode === 'upload'
                ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground border border-transparent'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Enviar Foto</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('url');
              setError(null);
              setPreviewError(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 min-h-[38px] text-xs font-medium transition-all cursor-pointer ${
              mode === 'url'
                ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground border border-transparent'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Colar URL</span>
          </button>
        </div>

        {mode === 'upload' ? (
          <div className="space-y-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleSelectFile(file);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                void handleSelectFile(file);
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
            <FieldLabel htmlFor="exercise-image-url-input">URL da Imagem</FieldLabel>
            <TactileInput
              id="exercise-image-url-input"
              type="url"
              value={urlDraft}
              onChange={(e) => {
                setUrlDraft(e.target.value);
                setError(null);
                setPreviewError(false);
              }}
              placeholder="https://exemplo.com/exercicio.jpg"
            />
            <p className="text-[11px] text-muted-foreground">
              Cole o link direto de uma imagem de execução ou GIF estático do exercício.
            </p>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {activePreviewSrc && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Pré-visualização
              </span>
              {previewError && (
                <span className="text-[11px] text-destructive">
                  Não foi possível carregar este link
                </span>
              )}
            </div>
            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-secondary/50 aspect-video flex items-center justify-center">
              {previewError ? (
                <div className="flex flex-col items-center gap-1.5 p-4 text-center text-muted-foreground">
                  <Dumbbell className="h-6 w-6 opacity-60" />
                  <p className="text-[11px]">
                    Verifique se a URL aponta diretamente para um arquivo de imagem.
                  </p>
                </div>
              ) : (
                <img
                  src={activePreviewSrc}
                  alt={target?.exerciseName ?? 'Pré-visualização'}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewError(true)}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          </div>
        )}
      </form>
    </ResponsiveSheet>
  );
};
