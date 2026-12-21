import { formatSafeUrl } from '../types/planner';

export interface CompressedMealImage {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
  mimeType: string;
}

const MAX_MEAL_IMAGE_WIDTH = 600;
const MEAL_IMAGE_QUALITY = 0.72;

/**
 * Compresses an uploaded meal photo using HTML5 Canvas before storing in localStorage.
 * - Max width: 600px (preserving original aspect ratio)
 * - Format: image/webp (fallback to image/jpeg if WebP encoding is unsupported)
 * - Quality: 0.72 (~30–60 KB typical output)
 */
export async function compressMealImageFile(file: File): Promise<CompressedMealImage> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler esta imagem.'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (!naturalW || !naturalH) {
      throw new Error('Dimensões inválidas na imagem selecionada.');
    }

    const scale = naturalW > MAX_MEAL_IMAGE_WIDTH ? MAX_MEAL_IMAGE_WIDTH / naturalW : 1;
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas indisponível neste navegador.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let dataUrl = canvas.toDataURL('image/webp', MEAL_IMAGE_QUALITY);
    let mimeType = 'image/webp';

    // Fallback to JPEG if browser does not support WebP encoding
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', MEAL_IMAGE_QUALITY);
      mimeType = 'image/jpeg';
    }

    const base64Length = dataUrl.split(',')[1]?.length ?? 0;
    const approxBytes = Math.round((base64Length * 3) / 4);
    const sizeKb = Math.max(1, Math.round(approxBytes / 1024));

    return {
      dataUrl,
      sizeKb,
      width: targetW,
      height: targetH,
      mimeType,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function validateMealImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(webp|jpeg|jpg|png|gif|avif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return formatSafeUrl(trimmed);
}

export function estimateDataUrlKb(src?: string): number | null {
  if (!src || !src.startsWith('data:image/')) return null;
  const base64Part = src.split(',')[1] ?? '';
  if (!base64Part) return null;
  return Math.max(1, Math.round(((base64Part.length * 3) / 4) / 1024));
}
