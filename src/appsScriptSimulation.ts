import {
  fetchMainLibrarySettings,
  getActiveToken,
  getMainLibraryApiUrl,
  postAppsScriptToBase,
  seedMainLibrarySettingsCache,
} from './appsScriptExam';
import {
  SIM_LIMITS,
  SimulationFolderRecord,
  SimulationRecord,
  buildSimulationSettingsPatch,
  collectSimDescendantFolderIds,
  createSimulationId,
  parseSimulationsFromSettings,
} from './utils/simulationHelper';
import {
  getSimSubFolderLogoKey,
  isValidSimLogoUrl,
} from './utils/logoHelper';

const SIM_STORE_KEYS = {
  CLOUD_CACHE_FOLDERS: 'rds_sim_cloud_folders_v1',
  CLOUD_CACHE_ITEMS: 'rds_sim_cloud_items_v1',
  LOCAL_ONLY_FOLDERS: 'rds_sim_local_folders_v1',
  LOCAL_ONLY_ITEMS: 'rds_sim_local_items_v1',
} as const;

const IDB_NAME = 'rds_simulations_idb_v1';
const IDB_STORE = 'kv';
const IDB_VERSION = 1;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openSimDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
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

function idbGet<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

function idbPut(db: IDBDatabase, key: string, value: unknown): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function loadJsonFromLS<T>(key: string, fallback: T): { found: boolean; value: T } {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { found: false, value: fallback };
    return { found: true, value: JSON.parse(raw) as T };
  } catch {
    return { found: false, value: fallback };
  }
}

async function readSimStore<T>(key: string, fallback: T): Promise<T> {
  const db = await openSimDb();
  if (db) {
    const existing = await idbGet<T>(db, key);
    if (existing !== undefined) {
      return existing;
    }
    const legacy = loadJsonFromLS<T>(key, fallback);
    if (legacy.found) {
      const migrated = await idbPut(db, key, legacy.value);
      if (migrated) {
        try {
          localStorage.removeItem(key);
        } catch {
          // Ignore storage cleanup error
        }
      }
      return legacy.value;
    }
    return fallback;
  }

  return loadJsonFromLS<T>(key, fallback).value;
}

async function writeSimStore(key: string, value: unknown): Promise<void> {
  const db = await openSimDb();
  if (db) {
    const ok = await idbPut(db, key, value);
    if (ok) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage cleanup error
      }
      return;
    }
  }

  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors if IndexedDB was unavailable
  }
}

export async function fetchSimulationsData(): Promise<{
  cloudFolders: SimulationFolderRecord[];
  cloudSimulations: SimulationRecord[];
  localFolders: SimulationFolderRecord[];
  localSimulations: SimulationRecord[];
}> {
  const [localFolders, rawLocalSims] = await Promise.all([
    readSimStore<SimulationFolderRecord[]>(SIM_STORE_KEYS.LOCAL_ONLY_FOLDERS, []),
    readSimStore<SimulationRecord[]>(SIM_STORE_KEYS.LOCAL_ONLY_ITEMS, []),
  ]);
  const localSimulations = rawLocalSims.map((s) => ({ ...s, isLocalOnly: true }));

  try {
    const settings = await fetchMainLibrarySettings();

    const parsed = parseSimulationsFromSettings(settings);
    await Promise.all([
      writeSimStore(SIM_STORE_KEYS.CLOUD_CACHE_FOLDERS, parsed.folders),
      writeSimStore(SIM_STORE_KEYS.CLOUD_CACHE_ITEMS, parsed.simulations),
    ]);

    return {
      cloudFolders: parsed.folders,
      cloudSimulations: parsed.simulations,
      localFolders,
      localSimulations,
    };
  } catch {
    const [cachedFolders, cachedItems] = await Promise.all([
      readSimStore<SimulationFolderRecord[]>(SIM_STORE_KEYS.CLOUD_CACHE_FOLDERS, []),
      readSimStore<SimulationRecord[]>(SIM_STORE_KEYS.CLOUD_CACHE_ITEMS, []),
    ]);
    return {
      cloudFolders: cachedFolders,
      cloudSimulations: cachedItems,
      localFolders,
      localSimulations,
    };
  }
}

async function persistCloudSimulationsState(
  nextFolders: SimulationFolderRecord[],
  nextSimulations: SimulationRecord[],
  logoPatch?: Record<string, string>
): Promise<void> {
  const token = getActiveToken();
  if (!token) {
    throw new Error('Admin login required.');
  }
  const mainBase = getMainLibraryApiUrl();
  const currentSettings = await fetchMainLibrarySettings({ forceRefresh: true });

  const patchedSettings = buildSimulationSettingsPatch(
    currentSettings,
    nextFolders,
    nextSimulations
  );
  if (logoPatch) {
    for (const [k, v] of Object.entries(logoPatch)) {
      patchedSettings[k] = v;
    }
  }

  await postAppsScriptToBase(mainBase, 'saveSettings', { settings: patchedSettings }, true);
  seedMainLibrarySettingsCache(patchedSettings);
  await Promise.all([
    writeSimStore(SIM_STORE_KEYS.CLOUD_CACHE_FOLDERS, nextFolders),
    writeSimStore(SIM_STORE_KEYS.CLOUD_CACHE_ITEMS, nextSimulations),
  ]);
}

export interface SaveSimulationFolderInput {
  folderId?: string;
  name: string;
  parentId?: string;
  description?: string;
  logo?: string;
  storageScope: 'cloud' | 'local';
}

export async function saveSimulationFolder(input: SaveSimulationFolderInput): Promise<string> {
  const cleanName = input.name.trim().slice(0, SIM_LIMITS.FOLDER_NAME_MAX);
  if (!cleanName) {
    throw new Error('Folder name is required.');
  }
  const folderId = input.folderId || createSimulationId('sfld');
  const cleanDesc = (input.description || '').trim().slice(0, 300);
  const cleanParentId = (input.parentId || '').trim();

  if (input.storageScope === 'local') {
    const existing = await readSimStore<SimulationFolderRecord[]>(
      SIM_STORE_KEYS.LOCAL_ONLY_FOLDERS,
      []
    );
    const idx = existing.findIndex((f) => f.id === folderId);
    const cleanLogo =
      input.logo !== undefined
        ? isValidSimLogoUrl(input.logo)
          ? input.logo.trim()
          : ''
        : idx >= 0
          ? existing[idx].logo || ''
          : '';
    const record: SimulationFolderRecord = {
      id: folderId,
      name: cleanName,
      parentId: cleanParentId,
      description: cleanDesc,
      logo: cleanLogo,
      createdBy: idx >= 0 ? existing[idx].createdBy : 'This Device',
      createdAtMs: idx >= 0 ? existing[idx].createdAtMs : Date.now(),
    };
    const next = idx >= 0 ? existing.map((f, i) => (i === idx ? record : f)) : [...existing, record];
    await writeSimStore(SIM_STORE_KEYS.LOCAL_ONLY_FOLDERS, next);
    return folderId;
  }

  const settings = await fetchMainLibrarySettings({ forceRefresh: true });
  const parsed = parseSimulationsFromSettings(settings);
  const idx = parsed.folders.findIndex((f) => f.id === folderId);
  const cleanLogo =
    input.logo !== undefined
      ? isValidSimLogoUrl(input.logo)
        ? input.logo.trim()
        : ''
      : idx >= 0
        ? parsed.folders[idx].logo || ''
        : '';
  const record: SimulationFolderRecord = {
    id: folderId,
    name: cleanName,
    parentId: cleanParentId,
    description: cleanDesc,
    logo: cleanLogo,
    createdBy: idx >= 0 ? parsed.folders[idx].createdBy : 'Admin',
    createdAtMs: idx >= 0 ? parsed.folders[idx].createdAtMs : Date.now(),
  };
  const nextFolders =
    idx >= 0
      ? parsed.folders.map((f, i) => (i === idx ? record : f))
      : [...parsed.folders, record];

  const logoPatch =
    input.logo !== undefined
      ? { [getSimSubFolderLogoKey(folderId)]: cleanLogo }
      : undefined;

  await persistCloudSimulationsState(nextFolders, parsed.simulations, logoPatch);
  return folderId;
}

export async function deleteSimulationFolder(
  folderId: string,
  storageScope: 'cloud' | 'local'
): Promise<void> {
  if (storageScope === 'local') {
    const [folders, sims] = await Promise.all([
      readSimStore<SimulationFolderRecord[]>(SIM_STORE_KEYS.LOCAL_ONLY_FOLDERS, []),
      readSimStore<SimulationRecord[]>(SIM_STORE_KEYS.LOCAL_ONLY_ITEMS, []),
    ]);
    const target = folders.find((f) => f.id === folderId);
    const fallbackParent = target?.parentId || '';
    const nextFolders = folders
      .filter((f) => f.id !== folderId)
      .map((f) => (f.parentId === folderId ? { ...f, parentId: fallbackParent } : f));
    const nextSims = sims.map((s) =>
      s.folderId === folderId ? { ...s, folderId: fallbackParent } : s
    );
    await Promise.all([
      writeSimStore(SIM_STORE_KEYS.LOCAL_ONLY_FOLDERS, nextFolders),
      writeSimStore(SIM_STORE_KEYS.LOCAL_ONLY_ITEMS, nextSims),
    ]);
    return;
  }

  const settings = await fetchMainLibrarySettings({ forceRefresh: true });
  const parsed = parseSimulationsFromSettings(settings);
  const target = parsed.folders.find((f) => f.id === folderId);
  const fallbackParent = target?.parentId || '';
  const descendantIds = collectSimDescendantFolderIds(folderId, parsed.folders);
  void descendantIds;
  const nextFolders = parsed.folders
    .filter((f) => f.id !== folderId)
    .map((f) => (f.parentId === folderId ? { ...f, parentId: fallbackParent } : f));
  const nextSims = parsed.simulations.map((s) =>
    s.folderId === folderId ? { ...s, folderId: fallbackParent } : s
  );

  await persistCloudSimulationsState(nextFolders, nextSims, {
    [getSimSubFolderLogoKey(folderId)]: '',
  });
}

export interface SaveSimulationInput {
  simId?: string;
  title: string;
  subject: string;
  folderId?: string;
  description?: string;
  htmlContent: string;
  storageScope: 'cloud' | 'local';
}

export async function saveSimulation(input: SaveSimulationInput): Promise<string> {
  const cleanTitle = input.title.trim().slice(0, SIM_LIMITS.TITLE_MAX);
  const cleanSubject = input.subject.trim().slice(0, SIM_LIMITS.SUBJECT_MAX) || 'Science';
  const cleanDesc = (input.description || '').trim().slice(0, SIM_LIMITS.DESC_MAX);
  const cleanHtml = String(input.htmlContent || '').trim();
  const cleanFolderId = (input.folderId || '').trim();

  if (!cleanTitle || !cleanHtml) {
    throw new Error('Simulation title and HTML code are required.');
  }

  const simId = input.simId || createSimulationId('sim');
  const now = Date.now();

  if (input.storageScope === 'local') {
    const existing = await readSimStore<SimulationRecord[]>(SIM_STORE_KEYS.LOCAL_ONLY_ITEMS, []);
    const idx = existing.findIndex((s) => s.id === simId);
    const record: SimulationRecord = {
      id: simId,
      title: cleanTitle,
      subject: cleanSubject,
      folderId: cleanFolderId,
      description: cleanDesc,
      htmlContent: cleanHtml,
      createdBy: idx >= 0 ? existing[idx].createdBy : 'This Device',
      createdAtMs: idx >= 0 ? existing[idx].createdAtMs : now,
      updatedAtMs: now,
      isLocalOnly: true,
    };
    const next = idx >= 0 ? existing.map((s, i) => (i === idx ? record : s)) : [record, ...existing];
    await writeSimStore(SIM_STORE_KEYS.LOCAL_ONLY_ITEMS, next);
    return simId;
  }

  const settings = await fetchMainLibrarySettings({ forceRefresh: true });
  const parsed = parseSimulationsFromSettings(settings);
  const idx = parsed.simulations.findIndex((s) => s.id === simId);
  const record: SimulationRecord = {
    id: simId,
    title: cleanTitle,
    subject: cleanSubject,
    folderId: cleanFolderId,
    description: cleanDesc,
    htmlContent: cleanHtml,
    createdBy: idx >= 0 ? parsed.simulations[idx].createdBy : 'Admin',
    createdAtMs: idx >= 0 ? parsed.simulations[idx].createdAtMs : now,
    updatedAtMs: now,
  };
  const nextSims =
    idx >= 0
      ? parsed.simulations.map((s, i) => (i === idx ? record : s))
      : [record, ...parsed.simulations];

  await persistCloudSimulationsState(parsed.folders, nextSims);
  return simId;
}

export async function deleteSimulation(
  simId: string,
  storageScope: 'cloud' | 'local'
): Promise<void> {
  if (storageScope === 'local') {
    const existing = await readSimStore<SimulationRecord[]>(SIM_STORE_KEYS.LOCAL_ONLY_ITEMS, []);
    await writeSimStore(
      SIM_STORE_KEYS.LOCAL_ONLY_ITEMS,
      existing.filter((s) => s.id !== simId)
    );
    return;
  }

  const settings = await fetchMainLibrarySettings({ forceRefresh: true });
  const parsed = parseSimulationsFromSettings(settings);
  const nextSims = parsed.simulations.filter((s) => s.id !== simId);
  await persistCloudSimulationsState(parsed.folders, nextSims);
}
