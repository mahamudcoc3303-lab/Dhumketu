export const SIM_LOGO_SETTINGS_PREFIX = {
  HOME_SIM_FOLDER: 'logo_hsf_',
  SIM_SUB_FOLDER: 'logo_sfld_',
} as const;

export const MAX_LOGO_DATA_URL_CHARS = 24000;

export function getHomeSimFolderLogoKey(folderId: string): string {
  return `${SIM_LOGO_SETTINGS_PREFIX.HOME_SIM_FOLDER}${String(folderId || '').trim()}`;
}

export function getSimSubFolderLogoKey(folderId: string): string {
  return `${SIM_LOGO_SETTINGS_PREFIX.SIM_SUB_FOLDER}${String(folderId || '').trim()}`;
}

export function isValidSimLogoUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.length > 45000) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveLogoFromSettings(
  settings: Record<string, unknown> | null | undefined,
  key: string
): string {
  if (!settings || typeof settings !== 'object') return '';
  const val = settings[key];
  return isValidSimLogoUrl(val) ? val.trim() : '';
}

export function compressImageFileToLogo(
  file: File,
  maxSize = 144
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid PNG, JPG, or WebP image.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const preserveAlpha = /png|webp|svg/i.test(file.type || '');
        const attempts = preserveAlpha
          ? [
              { size: maxSize, mime: 'image/webp', q: 0.86 },
              { size: 120, mime: 'image/webp', q: 0.8 },
              { size: 96, mime: 'image/png', q: 0.86 },
              { size: 96, mime: 'image/webp', q: 0.72 },
              { size: 72, mime: 'image/jpeg', q: 0.74 },
            ]
          : [
              { size: maxSize, mime: 'image/jpeg', q: 0.84 },
              { size: 120, mime: 'image/jpeg', q: 0.78 },
              { size: 96, mime: 'image/jpeg', q: 0.72 },
              { size: 72, mime: 'image/jpeg', q: 0.65 },
            ];
        let best = '';
        for (const opt of attempts) {
          const scale = Math.min(1, opt.size / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          best = canvas.toDataURL(opt.mime, opt.q);
          if (best.length <= MAX_LOGO_DATA_URL_CHARS) {
            break;
          }
        }
        if (!isValidSimLogoUrl(best)) {
          reject(new Error('Could not process this image logo.'));
          return;
        }
        resolve(best);
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}
