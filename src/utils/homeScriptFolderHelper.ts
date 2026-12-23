import { isValidAppsScriptUrl } from './homeSimFolderHelper';
import { isValidSimLogoUrl, resolveLogoFromSettings } from './logoHelper';

export type HomeScriptFolderKind = 'exam' | 'pdf' | 'image' | 'video' | 'file';

export interface HomeScriptFolderRecord {
  id: string;
  name: string;
  kind: HomeScriptFolderKind;
  parentId: string;
  description: string;
  appsScriptUrl: string;
  logo?: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const HOME_SCRIPT_SETTINGS_KEY = 'home_script_folders_v1';
export const HOME_SCRIPT_LOGO_PREFIX = 'logo_hscf_';
export const HOME_SCRIPT_SUB_LOGO_PREFIX = 'logo_hsub_';

export const HOME_SCRIPT_LIMITS = {
  NAME_MAX: 120,
  DESC_MAX: 300,
} as const;

export function getHomeScriptFolderLogoKey(folderId: string): string {
  return `${HOME_SCRIPT_LOGO_PREFIX}${String(folderId || '').trim()}`;
}

export function getHomeScriptSubFolderLogoKey(folderId: string): string {
  return `${HOME_SCRIPT_SUB_LOGO_PREFIX}${String(folderId || '').trim()}`;
}

export function normalizeHomeScriptKind(raw: unknown): HomeScriptFolderKind {
  const k = String(raw || '').trim().toLowerCase();
  if (k === 'exam' || k === 'pdf' || k === 'image' || k === 'video' || k === 'file') {
    return k;
  }
  return 'file';
}

export function getExpectedServiceForKind(
  kind: HomeScriptFolderKind
): 'rds-exam-backend' | 'rds-file-backend' {
  return kind === 'exam' ? 'rds-exam-backend' : 'rds-file-backend';
}

export function getScriptFileLabelForKind(kind: HomeScriptFolderKind): string {
  return kind === 'exam' ? 'ExamCode.gs' : 'FileCode.gs';
}

export function createHomeScriptFolderId(kind: HomeScriptFolderKind): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `hscf_${kind}_${Date.now()}_${rand}`;
}

export function getHomeScriptKindLabel(
  kind: HomeScriptFolderKind,
  lang: 'bn' | 'en'
): string {
  const isBn = lang === 'bn';
  switch (kind) {
    case 'exam':
      return isBn ? 'পরীক্ষা ফোল্ডার (আলাদা শিট)' : 'Exam Folder (Own Sheet)';
    case 'pdf':
      return isBn ? 'PDF ফোল্ডার (আলাদা শিট)' : 'PDF Folder (Own Sheet)';
    case 'image':
      return isBn ? 'ছবি ফোল্ডার (আলাদা শিট)' : 'Image Folder (Own Sheet)';
    case 'video':
      return isBn ? 'ভিডিও ফোল্ডার (আলাদা শিট)' : 'Video Folder (Own Sheet)';
    default:
      return isBn ? 'ফাইল ফোল্ডার (আলাদা শিট)' : 'File Folder (Own Sheet)';
  }
}

export function parseHomeScriptFoldersFromSettings(
  settings: Record<string, unknown> | null | undefined
): HomeScriptFolderRecord[] {
  if (!settings || typeof settings !== 'object') return [];
  const raw = settings[HOME_SCRIPT_SETTINGS_KEY];
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: HomeScriptFolderRecord[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const id = String(obj.id || '').trim().slice(0, 80);
      const name = String(obj.name || '').trim().slice(0, HOME_SCRIPT_LIMITS.NAME_MAX);
      const appsScriptUrl = String(obj.appsScriptUrl || '').trim();
      if (!id || !name || seen.has(id) || !isValidAppsScriptUrl(appsScriptUrl)) continue;
      seen.add(id);
      const logoKey = getHomeScriptFolderLogoKey(id);
      const logo = Object.prototype.hasOwnProperty.call(settings, logoKey)
        ? resolveLogoFromSettings(settings, logoKey)
        : isValidSimLogoUrl(obj.logo)
          ? obj.logo.trim()
          : '';
      out.push({
        id,
        name,
        kind: normalizeHomeScriptKind(obj.kind),
        parentId: String(obj.parentId || '').trim().slice(0, 80),
        description: String(obj.description || '').trim().slice(0, HOME_SCRIPT_LIMITS.DESC_MAX),
        appsScriptUrl,
        logo,
        createdBy: String(obj.createdBy || 'Admin').slice(0, 120),
        createdAtMs: Number(obj.createdAtMs || 0) || Date.now(),
        updatedAtMs: Number(obj.updatedAtMs || obj.createdAtMs || 0) || Date.now(),
      });
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  } catch {
    return [];
  }
}

export function buildHomeScriptFoldersSettingsPatch(
  currentSettings: Record<string, unknown>,
  folders: HomeScriptFolderRecord[]
): Record<string, unknown> {
  const clean = folders
    .filter((f) => f && f.id && f.name.trim() && isValidAppsScriptUrl(f.appsScriptUrl))
    .map((f) => ({
      id: f.id.slice(0, 80),
      name: f.name.trim().slice(0, HOME_SCRIPT_LIMITS.NAME_MAX),
      kind: normalizeHomeScriptKind(f.kind),
      parentId: (f.parentId || '').trim().slice(0, 80),
      description: (f.description || '').trim().slice(0, HOME_SCRIPT_LIMITS.DESC_MAX),
      appsScriptUrl: f.appsScriptUrl.trim(),
      createdBy: (f.createdBy || 'Admin').slice(0, 120),
      createdAtMs: Number(f.createdAtMs || Date.now()),
      updatedAtMs: Number(f.updatedAtMs || Date.now()),
    }));
  return {
    ...currentSettings,
    [HOME_SCRIPT_SETTINGS_KEY]: JSON.stringify(clean),
  };
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getGoogleDrivePreviewUrl(driveFileId: string): string {
  const clean = String(driveFileId || '').trim();
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(clean)) return '';
  return `https://drive.google.com/file/d/${clean}/preview`;
}
