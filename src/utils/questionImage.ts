export const MAX_INLINE_QUESTION_IMAGE_CHARS = 28000;
export const MAX_QUESTION_IMAGE_URL_CHARS = 45000;

export function normalizeQuestionImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  // Convert Google Drive share/view links into direct thumbnail image URLs
  const driveFileMatch = trimmed.match(
    /^https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i
  );
  if (driveFileMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1200`;
  }

  const driveOpenMatch = trimmed.match(
    /^https:\/\/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i
  );
  if (driveOpenMatch?.[1] && !trimmed.includes('/thumbnail?')) {
    return `https://drive.google.com/thumbnail?id=${driveOpenMatch[1]}&sz=w1200`;
  }

  return trimmed;
}

export function isValidQuestionImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = normalizeQuestionImageUrl(value);
  if (!trimmed || trimmed.length > MAX_QUESTION_IMAGE_URL_CHARS) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  if (/^https:\/\/[^\s<>"']+$/i.test(trimmed)) {
    return trimmed.length <= 2000;
  }
  return false;
}

export function sanitizeQuestionImageUrl(value: unknown): string {
  const normalized = normalizeQuestionImageUrl(value);
  return isValidQuestionImageUrl(normalized) ? normalized : '';
}

export function extractQuestionImageMap(
  questions: Array<{ id?: string; imageUrl?: string }>
): Record<string, string> {
  const out: Record<string, string> = {};
  questions.forEach((q, idx) => {
    const clean = sanitizeQuestionImageUrl(q.imageUrl);
    if (clean) {
      const key = (q.id || `q_${idx + 1}`).trim();
      out[key] = clean;
    }
  });
  return out;
}

export function mergeQuestionImagesIntoQuestions<
  T extends { id: string; imageUrl?: string }
>(questions: T[], imageMap: Record<string, string> = {}): T[] {
  return questions.map((q, idx) => {
    const nativeUrl = sanitizeQuestionImageUrl(q.imageUrl);
    if (nativeUrl) {
      return { ...q, imageUrl: nativeUrl };
    }
    const byId = sanitizeQuestionImageUrl(imageMap[q.id]);
    if (byId) {
      return { ...q, imageUrl: byId };
    }
    const byFallbackKey = sanitizeQuestionImageUrl(imageMap[`q_${idx + 1}`]);
    if (byFallbackKey) {
      return { ...q, imageUrl: byFallbackKey };
    }
    return { ...q, imageUrl: undefined };
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export async function resizeQuestionImageFileToDataUrl(
  file: File,
  targetMaxChars = MAX_INLINE_QUESTION_IMAGE_CHARS
): Promise<string> {
  if (!file) {
    throw new Error('No image file selected.');
  }

  const mime = String(file.type || '').toLowerCase();
  const hasKnownImageExt = /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
  if (mime && !mime.startsWith('image/') && mime !== 'application/octet-stream' && !hasKnownImageExt) {
    throw new Error('Invalid image file selected.');
  }

  let img: HTMLImageElement;
  let objectUrl: string | null = null;
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      objectUrl = URL.createObjectURL(file);
      try {
        img = await loadImageElement(objectUrl);
      } catch {
        const dataSrc = await readFileAsDataUrl(file);
        img = await loadImageElement(dataSrc);
      }
    } else {
      const dataSrc = await readFileAsDataUrl(file);
      img = await loadImageElement(dataSrc);
    }
  } finally {
    if (objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const attempts = [
    { size: 800, mime: 'image/webp', q: 0.82 },
    { size: 720, mime: 'image/jpeg', q: 0.78 },
    { size: 560, mime: 'image/jpeg', q: 0.72 },
    { size: 420, mime: 'image/jpeg', q: 0.64 },
    { size: 320, mime: 'image/jpeg', q: 0.56 },
    { size: 240, mime: 'image/jpeg', q: 0.48 },
  ];

  let best = '';
  for (const opt of attempts) {
    const scale = Math.min(1, opt.size / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round((img.width || 1) * scale));
    const h = Math.max(1, Math.round((img.height || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context unavailable.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const candidate = canvas.toDataURL(opt.mime, opt.q);
    if (!best || candidate.length < best.length || candidate.length <= targetMaxChars) {
      best = candidate;
    }
    if (candidate.length <= targetMaxChars && isValidQuestionImageUrl(candidate)) {
      break;
    }
  }

  if (!isValidQuestionImageUrl(best)) {
    throw new Error('Failed to process image.');
  }
  return best;
}
