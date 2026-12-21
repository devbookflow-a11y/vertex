import React, { useEffect, useState } from 'react';
import { Utensils, X } from 'lucide-react';

export interface LightboxMealPhoto {
  src: string;
  mealLabel: string;
  dishTitle: string;
  dayLabel: string;
}

interface MealThumbnailProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Resilient meal image renderer with no-referrer policy and graceful fallback
 * if an external recipe photo URL is unavailable.
 */
export const MealThumbnail: React.FC<MealThumbnailProps> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-secondary to-muted text-muted-foreground ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="h-4 w-4 opacity-70" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface MealPhotoLightboxProps {
  photo: LightboxMealPhoto | null;
  onClose: () => void;
}

export const MealPhotoLightbox: React.FC<MealPhotoLightboxProps> = ({ photo, onClose }) => {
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
      aria-label={`Visualização de ${photo.mealLabel}: ${photo.dishTitle || photo.dayLabel}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 sm:p-6 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col max-w-2xl w-full rounded-2xl border border-white/10 bg-[#111116] shadow-2xl overflow-hidden"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A78BFA]">
              {photo.dayLabel} · {photo.mealLabel}
            </p>
            <h3 className="text-sm sm:text-base font-semibold text-white truncate">
              {photo.dishTitle.trim() || photo.mealLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar visualização da imagem"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Full image container */}
        <div className="bg-[#050507] flex items-center justify-center p-3 sm:p-5 max-h-[75vh]">
          {imgError ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center text-white/60">
              <Utensils className="h-8 w-8 opacity-60" />
              <p className="text-xs">
                Não foi possível carregar esta imagem. Verifique se o link externo ainda está ativo.
              </p>
            </div>
          ) : (
            <img
              src={photo.src}
              alt={`${photo.mealLabel} — ${photo.dishTitle || photo.dayLabel}`}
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
