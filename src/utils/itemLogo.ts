export interface LibraryItemLike {
  id: string | number;
  title?: string;
  folderId?: string | number;
  logo?: string;
  icon?: string;
  createdAt?: string | number;
}

export function isValidLogoUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  return /^https:\/\//i.test(trimmed);
}

export function resolveItemLogo(
  item: LibraryItemLike | null | undefined,
  localMap: Record<string, string> = {},
  settingsMap: Record<string, unknown> = {}
): string {
  if (!item) return '';
  if (isValidLogoUrl(item.logo)) return item.logo.trim();
  if (isValidLogoUrl(item.icon)) return item.icon.trim();
  const idStr = String(item.id ?? '');
  if (idStr) {
    const serverKey = `logo_item_${idStr}`;
    if (Object.prototype.hasOwnProperty.call(settingsMap, serverKey)) {
      const serverVal = settingsMap[serverKey];
      return isValidLogoUrl(serverVal) ? serverVal.trim() : '';
    }
    if (isValidLogoUrl(localMap[idStr])) {
      return localMap[idStr].trim();
    }
  }
  return '';
}

export function findNewlyCreatedItemId(
  previousItems: LibraryItemLike[],
  nextItems: LibraryItemLike[],
  title: string,
  folderId: string | number = ''
): string {
  const prevIds = new Set(previousItems.map((it) => String(it.id)));
  const added = nextItems.filter((it) => !prevIds.has(String(it.id)));
  const targetTitle = String(title || '').trim();
  const targetFolder = String(folderId || '');

  const exact = added.find(
    (it) =>
      String(it.title || '').trim() === targetTitle &&
      String(it.folderId || '') === targetFolder
  );
  if (exact) return String(exact.id);

  const byTitle = added.find((it) => String(it.title || '').trim() === targetTitle);
  if (byTitle) return String(byTitle.id);

  if (added.length > 0) {
    return String(added[added.length - 1].id);
  }

  const fallback = nextItems.find(
    (it) =>
      String(it.title || '').trim() === targetTitle &&
      String(it.folderId || '') === targetFolder
  );
  return fallback ? String(fallback.id) : '';
}

export interface LibraryFolderLike {
  id: string | number;
  name?: string;
  parentId?: string | number;
  logo?: string;
  icon?: string;
}

export function resolveFolderLogo(
  folder: LibraryFolderLike | null | undefined,
  localMap: Record<string, string> = {},
  settingsMap: Record<string, unknown> = {}
): string {
  if (!folder) return '';
  if (isValidLogoUrl(folder.logo)) return folder.logo.trim();
  if (isValidLogoUrl(folder.icon)) return folder.icon.trim();
  const idStr = String(folder.id ?? '');
  if (idStr) {
    const serverKey = `logo_folder_${idStr}`;
    if (Object.prototype.hasOwnProperty.call(settingsMap, serverKey)) {
      const serverVal = settingsMap[serverKey];
      return isValidLogoUrl(serverVal) ? serverVal.trim() : '';
    }
    if (isValidLogoUrl(localMap[idStr])) {
      return localMap[idStr].trim();
    }
  }
  return '';
}

export function findNewlyCreatedFolderId(
  previousFolders: LibraryFolderLike[],
  nextFolders: LibraryFolderLike[],
  name: string,
  parentId: string | number = ''
): string {
  const prevIds = new Set(previousFolders.map((f) => String(f.id)));
  const added = nextFolders.filter((f) => !prevIds.has(String(f.id)));
  const targetName = String(name || '').trim();
  const targetParent = String(parentId || '');

  const exact = added.find(
    (f) =>
      String(f.name || '').trim() === targetName &&
      String(f.parentId || '') === targetParent
  );
  if (exact) return String(exact.id);

  const byName = added.find((f) => String(f.name || '').trim() === targetName);
  if (byName) return String(byName.id);

  if (added.length > 0) {
    return String(added[added.length - 1].id);
  }

  const fallback = nextFolders.find(
    (f) =>
      String(f.name || '').trim() === targetName &&
      String(f.parentId || '') === targetParent
  );
  return fallback ? String(fallback.id) : '';
}

export const MAX_SHEET_CELL_CHARS = 45000;

export function buildMissingLogoSettingsPatch(
  itemLogos: Record<string, string> = {},
  folderLogos: Record<string, string> = {},
  serverSettings: Record<string, unknown> = {}
): Record<string, string> {
  const patch: Record<string, string> = {};
  for (const [id, val] of Object.entries(itemLogos)) {
    const key = `logo_item_${id}`;
    if (
      isValidLogoUrl(val) &&
      val.trim().length <= MAX_SHEET_CELL_CHARS &&
      !isValidLogoUrl(serverSettings[key])
    ) {
      patch[key] = val.trim();
    }
  }
  for (const [id, val] of Object.entries(folderLogos)) {
    const key = `logo_folder_${id}`;
    if (
      isValidLogoUrl(val) &&
      val.trim().length <= MAX_SHEET_CELL_CHARS &&
      !isValidLogoUrl(serverSettings[key])
    ) {
      patch[key] = val.trim();
    }
  }
  return patch;
}


