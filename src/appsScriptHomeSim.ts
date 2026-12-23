import {
  fetchAppsScriptGetFromBase,
  fetchMainLibrarySettings,
  getActiveToken,
  getMainLibraryApiUrl,
  postAppsScriptToBase,
  seedMainLibrarySettingsCache,
} from './appsScriptExam';
import {
  HOME_SIM_LIMITS,
  HomeSimFolderRecord,
  buildHomeSimFoldersSettingsPatch,
  createHomeSimFolderId,
  getCacheKeyForRemoteUrl,
  isValidAppsScriptUrl,
  parseHomeSimFoldersFromSettings,
} from './utils/homeSimFolderHelper';
import {
  SIM_LIMITS,
  SimulationFolderRecord,
  SimulationRecord,
  chunkSimulationHtml,
  createSimulationId,
} from './utils/simulationHelper';
import {
  SIM_LOGO_SETTINGS_PREFIX,
  getHomeSimFolderLogoKey,
  getSimSubFolderLogoKey,
  isValidSimLogoUrl,
} from './utils/logoHelper';

export interface RemoteSimulationMeta extends SimulationRecord {
  chunkCount?: number;
  htmlLength?: number;
  htmlLoaded?: boolean;
}

const HOME_SIM_IDB_NAME = 'rds_home_sim_folders_idb_v1';
const HOME_SIM_IDB_STORE = 'kv';
const HOME_SIM_FOLDERS_CACHE_KEY = 'home_sim_folders_list_v1';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(HOME_SIM_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(HOME_SIM_IDB_STORE)) {
          db.createObjectStore(HOME_SIM_IDB_STORE);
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
        const tx = db.transaction(HOME_SIM_IDB_STORE, 'readonly');
        const req = tx.objectStore(HOME_SIM_IDB_STORE).get(key);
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
        const tx = db.transaction(HOME_SIM_IDB_STORE, 'readwrite');
        tx.objectStore(HOME_SIM_IDB_STORE).put(value, key);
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
    // Ignore quota errors if IndexedDB is unavailable
  }
}

const SIM_SUB_FOLDER_LOGOS_CACHE_KEY = 'sim_sub_folder_logos_v1';

function broadcastHomeSimFolders(folders: HomeSimFolderRecord[], fromFallback = false): void {
  try {
    window.dispatchEvent(
      new CustomEvent('lib:home-sim-folders-change', { detail: { folders, fromFallback } })
    );
  } catch {
    // Ignore event dispatch errors outside browser
  }
}

export function broadcastSimDataChanged(targetUrl = ''): void {
  try {
    window.dispatchEvent(
      new CustomEvent('lib:sim-data-changed', { detail: { targetUrl } })
    );
  } catch {
    // Ignore event dispatch errors outside browser
  }
}

function extractSubFolderLogosFromSettings(
  settings: Record<string, unknown> | null | undefined
): Record<string, string> {
  const map: Record<string, string> = {};
  if (!settings || typeof settings !== 'object') return map;
  const prefix = SIM_LOGO_SETTINGS_PREFIX.SIM_SUB_FOLDER;
  for (const [k, v] of Object.entries(settings)) {
    if (k.startsWith(prefix) && isValidSimLogoUrl(v)) {
      map[k.slice(prefix.length)] = v.trim();
    }
  }
  return map;
}

export async function getCachedHomeSimFolders(): Promise<HomeSimFolderRecord[]> {
  return idbRead<HomeSimFolderRecord[]>(HOME_SIM_FOLDERS_CACHE_KEY, []);
}

export async function fetchSimSubFolderLogos(): Promise<Record<string, string>> {
  try {
    const settings = await fetchMainLibrarySettings();
    const map = extractSubFolderLogosFromSettings(settings);
    await idbWrite(SIM_SUB_FOLDER_LOGOS_CACHE_KEY, map);
    return map;
  } catch {
    return idbRead<Record<string, string>>(SIM_SUB_FOLDER_LOGOS_CACHE_KEY, {});
  }
}

export async function saveSimSubFolderLogo(
  folderId: string,
  logo: string
): Promise<void> {
  const token = getActiveToken();
  if (!token) {
    throw new Error('Admin login required.');
  }
  const cleanId = String(folderId || '').trim();
  if (!cleanId) return;
  const cleanLogo = isValidSimLogoUrl(logo) ? logo.trim() : '';

  const mainBase = getMainLibraryApiUrl();
  const currentSettings = await fetchMainLibrarySettings({ forceRefresh: true });
  const nextSettings: Record<string, unknown> = {
    ...currentSettings,
    [getSimSubFolderLogoKey(cleanId)]: cleanLogo,
  };
  await postAppsScriptToBase(mainBase, 'saveSettings', { settings: nextSettings }, true);
  seedMainLibrarySettingsCache(nextSettings);

  const cachedMap = await idbRead<Record<string, string>>(SIM_SUB_FOLDER_LOGOS_CACHE_KEY, {});
  if (cleanLogo) {
    cachedMap[cleanId] = cleanLogo;
  } else {
    delete cachedMap[cleanId];
  }
  await idbWrite(SIM_SUB_FOLDER_LOGOS_CACHE_KEY, cachedMap);
}

/* ============================================================================
 * Main Library Settings: Home Simulation Folder Registry
 * ============================================================================ */

export async function fetchHomeSimFolders(): Promise<HomeSimFolderRecord[]> {
  try {
    const settings = await fetchMainLibrarySettings();
    const folders = parseHomeSimFoldersFromSettings(settings);
    const subLogos = extractSubFolderLogosFromSettings(settings);
    await Promise.all([
      idbWrite(HOME_SIM_FOLDERS_CACHE_KEY, folders),
      idbWrite(SIM_SUB_FOLDER_LOGOS_CACHE_KEY, subLogos),
    ]);
    broadcastHomeSimFolders(folders, false);
    return folders;
  } catch {
    const cached = await idbRead<HomeSimFolderRecord[]>(HOME_SIM_FOLDERS_CACHE_KEY, []);
    if (cached.length > 0) {
      broadcastHomeSimFolders(cached, true);
    }
    return cached;
  }
}

export interface SaveHomeSimFolderInput {
  folderId?: string;
  name: string;
  parentId?: string;
  description?: string;
  appsScriptUrl: string;
  logo?: string;
}

export async function saveHomeSimFolder(
  input: SaveHomeSimFolderInput
): Promise<HomeSimFolderRecord> {
  const token = getActiveToken();
  if (!token) {
    throw new Error('Admin login required.');
  }
  const cleanName = input.name.trim().slice(0, HOME_SIM_LIMITS.NAME_MAX);
  const cleanUrl = input.appsScriptUrl.trim();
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
  const existing = parseHomeSimFoldersFromSettings(currentSettings);
  const folderId = (input.folderId || '').trim() || createHomeSimFolderId();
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

  const record: HomeSimFolderRecord = {
    id: folderId,
    name: cleanName,
    parentId: (input.parentId || '').trim().slice(0, 80),
    description: (input.description || '').trim().slice(0, HOME_SIM_LIMITS.DESC_MAX),
    appsScriptUrl: cleanUrl,
    logo: cleanLogo,
    createdBy: idx >= 0 ? existing[idx].createdBy : 'Admin',
    createdAtMs: idx >= 0 ? existing[idx].createdAtMs : now,
    updatedAtMs: now,
  };

  const next = idx >= 0 ? existing.map((f, i) => (i === idx ? record : f)) : [...existing, record];
  const patched = buildHomeSimFoldersSettingsPatch(currentSettings, next);
  if (input.logo !== undefined) {
    patched[getHomeSimFolderLogoKey(folderId)] = cleanLogo;
  }

  await postAppsScriptToBase(mainBase, 'saveSettings', { settings: patched }, true);
  seedMainLibrarySettingsCache(patched);
  await idbWrite(HOME_SIM_FOLDERS_CACHE_KEY, next);
  broadcastHomeSimFolders(next, false);
  return record;
}

export async function deleteHomeSimFolder(folderId: string): Promise<void> {
  const token = getActiveToken();
  if (!token) {
    throw new Error('Admin login required.');
  }
  const mainBase = getMainLibraryApiUrl();
  const currentSettings = await fetchMainLibrarySettings({ forceRefresh: true });
  const existing = parseHomeSimFoldersFromSettings(currentSettings);
  const next = existing.filter((f) => f.id !== folderId);
  const patched = buildHomeSimFoldersSettingsPatch(currentSettings, next);
  patched[getHomeSimFolderLogoKey(folderId)] = '';

  await postAppsScriptToBase(mainBase, 'saveSettings', { settings: patched }, true);
  seedMainLibrarySettingsCache(patched);
  await idbWrite(HOME_SIM_FOLDERS_CACHE_KEY, next);
  broadcastHomeSimFolders(next, false);
}

/* ============================================================================
 * Dedicated Simulation Folder Backend (Per-Folder Apps Script URL)
 * ============================================================================ */

export async function testSimulationBackendConnection(rawUrl: string): Promise<{
  service: string;
  sheetName: string;
}> {
  const clean = rawUrl.trim();
  if (!isValidAppsScriptUrl(clean)) {
    throw new Error(
      'Invalid Apps Script URL. Use https://script.google.com/macros/s/.../exec'
    );
  }
  const res = await fetchAppsScriptGetFromBase<{
    ok: true;
    service?: string;
    sheetName?: string;
  }>(clean, 'ping', {}, 15000);
  if (res.service && res.service !== 'rds-simulation-backend') {
    throw new Error(
      'This URL does not appear to be running SimulationCode.gs. Please deploy the simulation script.'
    );
  }
  return {
    service: res.service || 'rds-simulation-backend',
    sheetName: res.sheetName || 'Google Sheet',
  };
}

interface RemoteCachePayload {
  folders: SimulationFolderRecord[];
  simulations: RemoteSimulationMeta[];
  savedAtMs: number;
}

export async function fetchRemoteSimFolderData(appsScriptUrl: string): Promise<{
  folders: SimulationFolderRecord[];
  simulations: RemoteSimulationMeta[];
  fromCache: boolean;
}> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  const cacheKey = getCacheKeyForRemoteUrl(cleanUrl);
  try {
    const res = await fetchAppsScriptGetFromBase<{
      ok: true;
      folders?: SimulationFolderRecord[];
      simulations?: Array<
        Partial<RemoteSimulationMeta> & { id: string; title: string }
      >;
    }>(cleanUrl, 'listAll', { includeHtml: '0' }, 20000);

    const cachedLogos = await idbRead<Record<string, string>>(SIM_SUB_FOLDER_LOGOS_CACHE_KEY, {});
    const folders: SimulationFolderRecord[] = Array.isArray(res.folders)
      ? res.folders.map((f) => {
          const id = String(f.id || '');
          return {
            id,
            name: String(f.name || ''),
            parentId: String(f.parentId || ''),
            description: String(f.description || ''),
            logo: isValidSimLogoUrl(f.logo) ? f.logo.trim() : cachedLogos[id] || '',
            createdBy: String(f.createdBy || 'Admin'),
            createdAtMs: Number(f.createdAtMs || Date.now()),
          };
        })
      : [];

    const prevCache = await idbRead<RemoteCachePayload | null>(cacheKey, null);
    const prevHtmlById = new Map<string, string>();
    if (prevCache?.simulations) {
      for (const s of prevCache.simulations) {
        if (s.htmlContent && s.updatedAtMs) {
          prevHtmlById.set(`${s.id}_${s.updatedAtMs}`, s.htmlContent);
        }
      }
    }

    const simulations: RemoteSimulationMeta[] = Array.isArray(res.simulations)
      ? res.simulations.map((s) => {
          const updatedAtMs = Number(s.updatedAtMs || s.createdAtMs || Date.now());
          const cachedHtml =
            s.htmlContent || prevHtmlById.get(`${s.id}_${updatedAtMs}`) || '';
          return {
            id: String(s.id || ''),
            title: String(s.title || ''),
            subject: String(s.subject || 'Science'),
            folderId: String(s.folderId || ''),
            description: String(s.description || ''),
            htmlContent: cachedHtml,
            htmlLoaded: Boolean(cachedHtml),
            chunkCount: Math.max(1, Number(s.chunkCount || 1)),
            htmlLength: Math.max(0, Number(s.htmlLength || cachedHtml.length || 0)),
            createdBy: String(s.createdBy || 'Admin'),
            createdAtMs: Number(s.createdAtMs || Date.now()),
            updatedAtMs,
          };
        })
      : [];

    await idbWrite(cacheKey, {
      folders,
      simulations,
      savedAtMs: Date.now(),
    } satisfies RemoteCachePayload);

    return { folders, simulations, fromCache: false };
  } catch (err) {
    const cached = await idbRead<RemoteCachePayload | null>(cacheKey, null);
    if (cached) {
      return {
        folders: cached.folders || [],
        simulations: cached.simulations || [],
        fromCache: true,
      };
    }
    throw err;
  }
}

export async function fetchRemoteSimulationHtml(
  appsScriptUrl: string,
  simId: string
): Promise<string> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  const cacheKey = getCacheKeyForRemoteUrl(cleanUrl);
  const res = await fetchAppsScriptGetFromBase<{
    ok: true;
    simulation?: RemoteSimulationMeta;
  }>(cleanUrl, 'getSimulation', { id: simId }, 25000);

  const html = String(res.simulation?.htmlContent || '');
  if (!html) {
    throw new Error('No HTML content found for this simulation.');
  }

  // Update cached copy so subsequent opens are instant & offline-ready
  const cached = await idbRead<RemoteCachePayload | null>(cacheKey, null);
  if (cached && Array.isArray(cached.simulations)) {
    const updated = cached.simulations.map((s) =>
      s.id === simId
        ? {
            ...s,
            htmlContent: html,
            htmlLoaded: true,
            htmlLength: html.length,
            updatedAtMs: Number(res.simulation?.updatedAtMs || s.updatedAtMs || Date.now()),
          }
        : s
    );
    await idbWrite(cacheKey, { ...cached, simulations: updated, savedAtMs: Date.now() });
  }
  return html;
}

export async function saveRemoteSimFolder(
  appsScriptUrl: string,
  input: {
    folderId?: string;
    name: string;
    parentId?: string;
    description?: string;
    logo?: string;
  }
): Promise<string> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  const res = await postAppsScriptToBase<{ ok: true; id: string }>(
    cleanUrl,
    'saveSimFolder',
    {
      id: input.folderId,
      name: input.name.trim().slice(0, SIM_LIMITS.FOLDER_NAME_MAX),
      parentId: (input.parentId || '').trim(),
      description: (input.description || '').trim().slice(0, 300),
    },
    true
  );
  if (input.logo !== undefined && res.id) {
    await saveSimSubFolderLogo(res.id, input.logo);
  }
  return res.id;
}

export async function deleteRemoteSimFolder(
  appsScriptUrl: string,
  folderId: string
): Promise<void> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  await postAppsScriptToBase(cleanUrl, 'deleteSimFolder', { id: folderId }, true);
  try {
    await saveSimSubFolderLogo(folderId, '');
  } catch {
    // Non-fatal logo cleanup
  }
}

export async function saveRemoteSimulation(
  appsScriptUrl: string,
  input: {
    simId?: string;
    title: string;
    subject: string;
    folderId?: string;
    description?: string;
    htmlContent: string;
  },
  onProgress?: (doneChunks: number, totalChunks: number) => void
): Promise<string> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  const cleanTitle = input.title.trim().slice(0, SIM_LIMITS.TITLE_MAX);
  const cleanSubject = input.subject.trim().slice(0, SIM_LIMITS.SUBJECT_MAX) || 'Science';
  const cleanDesc = (input.description || '').trim().slice(0, SIM_LIMITS.DESC_MAX);
  const cleanHtml = String(input.htmlContent || '').trim();
  const cleanFolderId = (input.folderId || '').trim();
  if (!cleanTitle || !cleanHtml) {
    throw new Error('Simulation title and HTML code are required.');
  }

  const simId = input.simId || createSimulationId('sim');
  const chunks = chunkSimulationHtml(cleanHtml);
  const cacheKey = getCacheKeyForRemoteUrl(cleanUrl);

  // Fast single request for typical simulations (<= ~168KB);
  // chunk-by-chunk upload for huge/unlimited HTML files!
  if (chunks.length <= 4) {
    onProgress?.(0, 1);
    await postAppsScriptToBase(
      cleanUrl,
      'saveSimulation',
      {
        id: simId,
        title: cleanTitle,
        subject: cleanSubject,
        folderId: cleanFolderId,
        description: cleanDesc,
        chunks,
      },
      true
    );
    onProgress?.(1, 1);
  } else {
    for (let i = 0; i < chunks.length; i++) {
      onProgress?.(i, chunks.length);
      await postAppsScriptToBase(
        cleanUrl,
        'saveSimulationChunk',
        {
          id: simId,
          chunkIndex: i,
          chunkData: chunks[i],
          reset: i === 0,
        },
        true
      );
    }
    await postAppsScriptToBase(
      cleanUrl,
      'finalizeSimulation',
      {
        id: simId,
        title: cleanTitle,
        subject: cleanSubject,
        folderId: cleanFolderId,
        description: cleanDesc,
        chunkCount: chunks.length,
        htmlLength: cleanHtml.length,
      },
      true
    );
    onProgress?.(chunks.length, chunks.length);
  }

  // Update local cache with the freshly saved simulation HTML
  const cached = await idbRead<RemoteCachePayload | null>(cacheKey, null);
  const now = Date.now();
  const record: RemoteSimulationMeta = {
    id: simId,
    title: cleanTitle,
    subject: cleanSubject,
    folderId: cleanFolderId,
    description: cleanDesc,
    htmlContent: cleanHtml,
    htmlLoaded: true,
    chunkCount: chunks.length,
    htmlLength: cleanHtml.length,
    createdBy: 'Admin',
    createdAtMs: now,
    updatedAtMs: now,
  };
  if (cached) {
    const idx = cached.simulations.findIndex((s) => s.id === simId);
    const nextSims =
      idx >= 0
        ? cached.simulations.map((s, i) =>
            i === idx ? { ...record, createdAtMs: s.createdAtMs, createdBy: s.createdBy } : s
          )
        : [record, ...cached.simulations];
    await idbWrite(cacheKey, { ...cached, simulations: nextSims, savedAtMs: now });
  }
  return simId;
}

export async function deleteRemoteSimulation(
  appsScriptUrl: string,
  simId: string
): Promise<void> {
  const cleanUrl = appsScriptUrl.trim();
  if (!isValidAppsScriptUrl(cleanUrl)) {
    throw new Error('Invalid Apps Script URL for this folder.');
  }
  await postAppsScriptToBase(cleanUrl, 'deleteSimulation', { id: simId }, true);

  const cacheKey = getCacheKeyForRemoteUrl(cleanUrl);
  const cached = await idbRead<RemoteCachePayload | null>(cacheKey, null);
  if (cached) {
    await idbWrite(cacheKey, {
      ...cached,
      simulations: cached.simulations.filter((s) => s.id !== simId),
      savedAtMs: Date.now(),
    });
  }
}
