import {
  getHomeSimFolderLogoKey,
  isValidSimLogoUrl,
  resolveLogoFromSettings,
} from './logoHelper';

export interface HomeSimFolderRecord {
  id: string;
  name: string;
  parentId: string;
  description: string;
  appsScriptUrl: string;
  logo?: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const HOME_SIM_SETTINGS_KEY = 'home_sim_folders_v1';

export const HOME_SIM_LIMITS = {
  NAME_MAX: 120,
  DESC_MAX: 300,
  URL_MAX: 500,
} as const;

export function createHomeSimFolderId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `hsfld_${Date.now()}_${rand}`;
}

export function isValidAppsScriptUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > HOME_SIM_LIMITS.URL_MAX) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'script.google.com' ||
      host === 'script.googleusercontent.com'
    );
  } catch {
    return false;
  }
}

export function parseHomeSimFoldersFromSettings(
  settings: Record<string, unknown> | null | undefined
): HomeSimFolderRecord[] {
  if (!settings || typeof settings !== 'object') return [];
  const raw = settings[HOME_SIM_SETTINGS_KEY];
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: HomeSimFolderRecord[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const id = String(obj.id || '').trim().slice(0, 80);
      const name = String(obj.name || '').trim().slice(0, HOME_SIM_LIMITS.NAME_MAX);
      const appsScriptUrl = String(obj.appsScriptUrl || '').trim();
      if (!id || !name || seen.has(id) || !isValidAppsScriptUrl(appsScriptUrl)) continue;
      seen.add(id);
      const logoKey = getHomeSimFolderLogoKey(id);
      const logo = Object.prototype.hasOwnProperty.call(settings, logoKey)
        ? resolveLogoFromSettings(settings, logoKey)
        : isValidSimLogoUrl(obj.logo)
          ? obj.logo.trim()
          : '';
      out.push({
        id,
        name,
        parentId: String(obj.parentId || '').trim().slice(0, 80),
        description: String(obj.description || '').trim().slice(0, HOME_SIM_LIMITS.DESC_MAX),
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

export function buildHomeSimFoldersSettingsPatch(
  currentSettings: Record<string, unknown>,
  folders: HomeSimFolderRecord[]
): Record<string, unknown> {
  // Keep base64 logos out of home_sim_folders_v1 JSON so the index cell never hits Sheet limits.
  const clean = folders
    .filter((f) => f && f.id && f.name.trim() && isValidAppsScriptUrl(f.appsScriptUrl))
    .map((f) => ({
      id: f.id.slice(0, 80),
      name: f.name.trim().slice(0, HOME_SIM_LIMITS.NAME_MAX),
      parentId: (f.parentId || '').trim().slice(0, 80),
      description: (f.description || '').trim().slice(0, HOME_SIM_LIMITS.DESC_MAX),
      appsScriptUrl: f.appsScriptUrl.trim(),
      createdBy: (f.createdBy || 'Admin').slice(0, 120),
      createdAtMs: Number(f.createdAtMs || Date.now()),
      updatedAtMs: Number(f.updatedAtMs || Date.now()),
    }));
  return {
    ...currentSettings,
    [HOME_SIM_SETTINGS_KEY]: JSON.stringify(clean),
  };
}

export function getShortAppsScriptLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const match = parsed.pathname.match(/\/s\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      const token = match[1];
      return `Sheet · …${token.slice(-6)}`;
    }
    return parsed.hostname;
  } catch {
    return 'Custom Sheet';
  }
}

export function getCacheKeyForRemoteUrl(rawUrl: string): string {
  let hash = 2166136261;
  const s = String(rawUrl || '').trim();
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `hsim_cache_${(hash >>> 0).toString(36)}`;
}
