import {
  fetchAppsScriptGetFromBase,
  fetchMainLibrarySettings,
  getActiveToken,
  getMainLibraryApiUrl,
  postAppsScriptToBase,
  seedMainLibrarySettingsCache,
} from './appsScriptExam';
import {
  HOME_SCRIPT_LIMITS,
  HOME_SCRIPT_SUB_LOGO_PREFIX,
  HomeScriptFolderKind,
  HomeScriptFolderRecord,
  buildHomeScriptFoldersSettingsPatch,
  createHomeScriptFolderId,
  getExpectedServiceForKind,
  getHomeScriptFolderLogoKey,
  getHomeScriptSubFolderLogoKey,
  getScriptFileLabelForKind,
  isSafeExternalUrl,
  normalizeHomeScriptKind,
  parseHomeScriptFoldersFromSettings,
} from './utils/homeScriptFolderHelper';
import { getCacheKeyForRemoteUrl, isValidAppsScriptUrl } from './utils/homeSimFolderHelper';
import { isValidSimLogoUrl } from './utils/logoHelper';

export interface RemoteFileSubFolder {
  id: string;
  name: string;
  parentId: string;
  description: string;
  logo?: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs?: number;
}

export interface RemoteFileItem {
  id: string;
  title: string;
  type: 'pdf' | 'image' | 'video' | 'audio' | 'link' | 'file';
  folderId: string;
  description: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  driveFileId: string;
  viewUrl: string;
  downloadUrl: string;
  url: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const HOME_SCRIPT_IDB_NAME = 'rds_home_script_folders_idb_v1';
const HOME_SCRIPT_IDB_STORE = 'kv';
const REGISTRY_CACHE_KEY = 'home_script_folders_list_v1';
const SUB_LOGOS_CACHE_KEY = 'home_script_sub_logos_v1';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(HOME_SCRIPT_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(HOME_SCRIPT_IDB_STORE)) {
          db.createObjectStore(HOME_SCRIPT_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function idbRead<T>(key: string, fallback: T): Promise<T> {
  const db = await openDb();
  if (db) {
    const val = await new Promise<T | undefined>((resolve) => {
      try {
        const tx = db.transaction(HOME_SCRIPT_IDB_STORE, 'readonly');
        const req = tx.objectStore(HOME_SCRIPT_IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });
    if (val !== undefined) return val;
  }
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function idbWrite(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (db) {
    const ok = await new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(HOME_SCRIPT_IDB_STORE, 'readwrite');
        tx.objectStore(HOME_SCRIPT_IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
    if (ok) return;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function broadcastHomeScriptFolders(
  folders: HomeScriptFolderRecord[],
  fromFallback = false
): void {
  try {
    window.dispatchEvent(
      new CustomEvent('lib:home-script-folders-change', {
        detail: { folders, fromFallback },
      })
    );
  } catch {
    // Ignore outside browser
  }
}

function extractSubLogos(settings: Record<string, unknown> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!settings || typeof settings !== 'object') return out;
  for (const [k, v] of Object.entries(settings)) {
    if (k.startsWith(HOME_SCRIPT_SUB_LOGO_PREFIX) && isValidSimLogoUrl(v)) {
      out[k.slice(HOME_SCRIPT_SUB_LOGO_PREFIX.length)] = v.trim();
    }
  }
  return out;
}

export async function fetchHomeScriptFolders(): Promise<HomeScriptFolderRecord[]> {
  try {
    const settings = await fetchMainLibrarySettings();
    const folders = parseHomeScriptFoldersFromSettings(settings);
    const subLogos = extractSubLogos(settings);
    await Promise.all([
      idbWrite(REGISTRY_CACHE_KEY, folders),
      idbWrite(SUB_LOGOS_CACHE_KEY, subLogos),
    ]);
    broadcastHomeScriptFolders(folders, false);
    return folders;
  } catch {
    const cached = await idbRead<HomeScriptFolderRecord[]>(REGISTRY_CACHE_KEY, []);
    if (cached.length > 0) {
      broadcastHomeScriptFolders(cached, true);
    }
    return cached;
  }
}

export interface SaveHomeScriptFolderInput {
  folderId?: string;
  name: string;
  kind: HomeScriptFolderKind;
  parentId?: string;
  description?: string;
  appsScriptUrl: string;
  logo?: string;
}

export async function saveHomeScriptFolder(
  input: SaveHomeScriptFolderInput
): Promise<HomeScriptFolderRecord> {
  if (!getActiveToken()) {
    throw new Error('Admin login required.');
  }
  const cleanName = input.name.trim().slice(0, HOME_SCRIPT_LIMITS.NAME_MAX);
  const cleanUrl = input.appsScriptUrl.trim();
  const cleanKind = normalizeHomeScriptKind(input.kind);
  if (!cleanName) {
    throw new Error('Folder name is required.');
  }
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error(
      'Please enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).'
    );
  }

  const mainBase = getMainLibraryApiUrl();
  const currentSettings = await fetchMainLibrarySettings({ forceRefresh: true });
  const existing = parseHomeScriptFoldersFromSettings(currentSettings);
  const folderId = (input.folderId || '').trim() || createHomeScriptFolderId(cleanKind);
  const idx = existing.findIndex((f) => f.id === folderId);
  const now = Date.now();
  const cleanLogo =
    input.logo !== undefined
      ? isValidSimLogoUrl(input.logo)
        ? input.logo.trim()
        : ''
      : idx >= 0
        ? existing[idx].logo || ''
        : '';

  const record: HomeScriptFolderRecord = {
    id: folderId,
    name: cleanName,
    kind: cleanKind,
    parentId: (input.parentId || '').trim().slice(0, 80),
    description: (input.description || '').trim().slice(0, HOME_SCRIPT_LIMITS.DESC_MAX),
    appsScriptUrl: cleanUrl,
    logo: cleanLogo,
    createdBy: idx >= 0 ? existing[idx].createdBy : 'Admin',
    createdAtMs: idx >= 0 ? existing[idx].createdAtMs : now,
    updatedAtMs: now,
  };

  const next = idx >= 0 ? existing.map((f, i) => (i === idx ? record : f)) : [...existing, record];
  const patched = buildHomeScriptFoldersSettingsPatch(currentSettings, next);
  if (input.logo !== undefined) {
    patched[getHomeScriptFolderLogoKey(folderId)] = cleanLogo;
  }

  await postAppsScriptToBase(mainBase, 'saveSettings', { settings: patched }, true);
  seedMainLibrarySettingsCache(patched);
  await idbWrite(REGISTRY_CACHE_KEY, next);
  broadcastHomeScriptFolders(next, false);
  return record;
}

export async function deleteHomeScriptFolder(folderId: string): Promise<void> {
  if (!getActiveToken()) {
    throw new Error('Admin login required.');
  }
  const mainBase = getMainLibraryApiUrl();
  const currentSettings = await fetchMainLibrarySettings({ forceRefresh: true });
  const existing = parseHomeScriptFoldersFromSettings(currentSettings);
  const next = existing.filter((f) => f.id !== folderId);
  const patched = buildHomeScriptFoldersSettingsPatch(currentSettings, next);
  patched[getHomeScriptFolderLogoKey(folderId)] = '';

  await postAppsScriptToBase(mainBase, 'saveSettings', { settings: patched }, true);
  seedMainLibrarySettingsCache(patched);
  await idbWrite(REGISTRY_CACHE_KEY, next);
  broadcastHomeScriptFolders(next, false);
}

export async function testHomeScriptBackendConnection(
  rawUrl: string,
  kind: HomeScriptFolderKind
): Promise<{ service: string; sheetName: string; driveFolderName?: string }> {
  const clean = rawUrl.trim();
  if (!isValidAppsScriptUrl(clean)) {
    throw new Error(
      'Invalid Apps Script URL. Use https://script.google.com/macros/s/.../exec'
    );
  }
  const expected = getExpectedServiceForKind(kind);
  const scriptName = getScriptFileLabelForKind(kind);
  const res = await fetchAppsScriptGetFromBase<{
    ok: true;
    service?: string;
    sheetName?: string;
    driveFolderName?: string;
  }>(clean, 'ping', {}, 15000);

  if (res.service && res.service !== expected) {
    throw new Error(
      `This URL is running "${res.service}". For this folder type, please deploy ${scriptName}.`
    );
  }
  return {
    service: res.service || expected,
    sheetName: res.sheetName || 'Google Sheet',
    driveFolderName: res.driveFolderName || undefined,
  };
}

export async function fetchHomeScriptSubLogos(): Promise<Record<string, string>> {
  try {
    const settings = await fetchMainLibrarySettings();
    const map = extractSubLogos(settings);
    await idbWrite(SUB_LOGOS_CACHE_KEY, map);
    return map;
  } catch {
    return idbRead<Record<string, string>>(SUB_LOGOS_CACHE_KEY, {});
  }
}

export async function saveHomeScriptSubLogo(folderId: string, logo: string): Promise<void> {
  if (!getActiveToken()) throw new Error('Admin login required.');
  const cleanId = String(folderId || '').trim();
  if (!cleanId) return;
  const cleanLogo = isValidSimLogoUrl(logo) ? logo.trim() : '';
  const mainBase = getMainLibraryApiUrl();
  const currentSettings = await fetchMainLibrarySettings({ forceRefresh: true });
  const nextSettings = {
    ...currentSettings,
    [getHomeScriptSubFolderLogoKey(cleanId)]: cleanLogo,
  };
  await postAppsScriptToBase(mainBase, 'saveSettings', { settings: nextSettings }, true);
  seedMainLibrarySettingsCache(nextSettings);
  const cached = await idbRead<Record<string, string>>(SUB_LOGOS_CACHE_KEY, {});
  if (cleanLogo) cached[cleanId] = cleanLogo;
  else delete cached[cleanId];
  await idbWrite(SUB_LOGOS_CACHE_KEY, cached);
}

/* ============================================================================
 * Dedicated File / PDF / Image / Video Apps Script Client (FileCode.gs)
 * ============================================================================ */

interface RemoteFileCache {
  folders: RemoteFileSubFolder[];
  items: RemoteFileItem[];
  savedAtMs: number;
}

export async function fetchRemoteFileFolderData(appsScriptUrl: string): Promise<{
  folders: RemoteFileSubFolder[];
  items: RemoteFileItem[];
  fromCache: boolean;
}> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  const cacheKey = `${getCacheKeyForRemoteUrl(cleanUrl)}_files`;
  try {
    const [res, logoMap] = await Promise.all([
      fetchAppsScriptGetFromBase<{
        ok: true;
        folders?: RemoteFileSubFolder[];
        items?: RemoteFileItem[];
      }>(cleanUrl, 'listAll', {}, 20000),
      idbRead<Record<string, string>>(SUB_LOGOS_CACHE_KEY, {}),
    ]);
    const folders: RemoteFileSubFolder[] = Array.isArray(res.folders)
      ? res.folders.map((f) => {
          const id = String(f.id || '');
          return {
            id,
            name: String(f.name || ''),
            parentId: String(f.parentId || ''),
            description: String(f.description || ''),
            logo: logoMap[id] || '',
            createdBy: String(f.createdBy || 'Admin'),
            createdAtMs: Number(f.createdAtMs || Date.now()),
            updatedAtMs: Number(f.updatedAtMs || f.createdAtMs || Date.now()),
          };
        })
      : [];
    const items: RemoteFileItem[] = Array.isArray(res.items)
      ? res.items.map((it) => ({
          id: String(it.id || ''),
          title: String(it.title || ''),
          type: (it.type || 'file') as RemoteFileItem['type'],
          folderId: String(it.folderId || ''),
          description: String(it.description || ''),
          mimeType: String(it.mimeType || ''),
          fileName: String(it.fileName || ''),
          sizeBytes: Number(it.sizeBytes || 0) || 0,
          driveFileId: String(it.driveFileId || ''),
          viewUrl: isSafeExternalUrl(it.viewUrl) ? it.viewUrl : '',
          downloadUrl: isSafeExternalUrl(it.downloadUrl) ? it.downloadUrl : '',
          url: isSafeExternalUrl(it.url) ? it.url : '',
          createdBy: String(it.createdBy || 'Admin'),
          createdAtMs: Number(it.createdAtMs || Date.now()),
          updatedAtMs: Number(it.updatedAtMs || it.createdAtMs || Date.now()),
        }))
      : [];

    await idbWrite(cacheKey, { folders, items, savedAtMs: Date.now() } satisfies RemoteFileCache);
    return { folders, items, fromCache: false };
  } catch (err) {
    const cached = await idbRead<RemoteFileCache | null>(cacheKey, null);
    if (cached) {
      return {
        folders: cached.folders || [],
        items: cached.items || [],
        fromCache: true,
      };
    }
    throw err;
  }
}

export async function saveRemoteFileFolder(
  appsScriptUrl: string,
  input: { folderId?: string; name: string; parentId?: string; description?: string; logo?: string }
): Promise<string> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  const res = await postAppsScriptToBase<{ ok: true; id: string }>(
    cleanUrl,
    'saveFolder',
    {
      id: input.folderId,
      name: input.name.trim().slice(0, 120),
      parentId: (input.parentId || '').trim(),
      description: (input.description || '').trim().slice(0, 300),
    },
    true
  );
  if (input.logo !== undefined && res.id) {
    await saveHomeScriptSubLogo(res.id, input.logo);
  }
  return res.id;
}

export async function deleteRemoteFileFolder(
  appsScriptUrl: string,
  folderId: string
): Promise<void> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  await postAppsScriptToBase(cleanUrl, 'deleteFolder', { id: folderId }, true);
  try {
    await saveHomeScriptSubLogo(folderId, '');
  } catch {
    // Non-fatal cleanup
  }
}

export async function uploadRemoteFileItem(
  appsScriptUrl: string,
  input: {
    file: File;
    title: string;
    type?: RemoteFileItem['type'];
    folderId?: string;
    description?: string;
  }
): Promise<RemoteFileItem> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  if (input.file.size > 19 * 1024 * 1024) {
    throw new Error('Max direct upload size is ~19 MB. For larger files, upload to Google Drive and use "Add Link".');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(input.file);
  });
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  const res = await postAppsScriptToBase<{ ok: true; item: RemoteFileItem }>(
    cleanUrl,
    'uploadFile',
    {
      title: input.title.trim().slice(0, 200) || input.file.name,
      fileName: input.file.name,
      mimeType: input.file.type || 'application/octet-stream',
      type: input.type,
      folderId: (input.folderId || '').trim(),
      description: (input.description || '').trim().slice(0, 600),
      base64,
    },
    true
  );
  return res.item;
}

export async function saveRemoteLinkItem(
  appsScriptUrl: string,
  input: {
    title: string;
    url: string;
    type?: RemoteFileItem['type'];
    folderId?: string;
    description?: string;
  }
): Promise<RemoteFileItem> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  if (!isSafeExternalUrl(input.url)) {
    throw new Error('Please enter a valid https:// or http:// URL.');
  }
  const res = await postAppsScriptToBase<{ ok: true; item: RemoteFileItem }>(
    cleanUrl,
    'saveLink',
    {
      title: input.title.trim().slice(0, 200),
      url: input.url.trim(),
      type: input.type || 'link',
      folderId: (input.folderId || '').trim(),
      description: (input.description || '').trim().slice(0, 600),
    },
    true
  );
  return res.item;
}

export async function deleteRemoteFileItem(
  appsScriptUrl: string,
  itemId: string
): Promise<void> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  await postAppsScriptToBase(cleanUrl, 'deleteItem', { id: itemId }, true);
}

export async function fetchRemoteFileBase64(
  appsScriptUrl: string,
  itemId: string
): Promise<{ base64?: string; mimeType?: string; fileName?: string; tooLargeForInline?: boolean }> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  const res = await fetchAppsScriptGetFromBase<{
    ok: true;
    base64?: string;
    mimeType?: string;
    fileName?: string;
    tooLargeForInline?: boolean;
  }>(cleanUrl, 'getFile', { id: itemId }, 30000);
  return res;
}
