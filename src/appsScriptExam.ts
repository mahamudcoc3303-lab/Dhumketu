import {
  AnswerKeyRecord,
  BLUEPRINT_LIMITS,
  ExamFolderRecord,
  ExamQuestionWithAnswer,
  ExamRecord,
  ExamResultMode,
  ExamStatus,
  ExamSubmissionRecord,
  calculateTotalMarks,
  createHighEntropyId,
  createValidId,
} from './utils/examHelper';
import {
  extractQuestionImageMap,
  mergeQuestionImagesIntoQuestions,
  sanitizeQuestionImageUrl,
} from './utils/questionImage';

export const DEFAULT_MAIN_LIBRARY_API_URL =
  'https://script.google.com/macros/s/AKfycbyaWBJZY-_NtvxdAug_UrB3OhJmyddTFJhPMBMOKZdn5SGZc_F5mpI7bmQt2BC9xk1o/exec';

// Set your separate Exam Apps Script Web App URL here once deployed:
export const DEFAULT_EXAM_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbyAs8UQ48iit-TaTOH6gXEu0gAAnll_asoYU_Ze4ZzxMaUUBwW2rSrwwZObfzPDaPaFVA/exec';

const LS_KEYS = {
  TOKEN: 'libToken',
  LIBRARY_API_URL: 'libApiUrl',
  EXAM_API_URL: 'rds_exam_api_url',
  GUEST_UID: 'rds_guest_student_uid_v1',
  LOCAL_SUBMISSIONS: 'rds_guest_submissions_v1',
  LOCAL_QUESTION_IMAGES: 'rds_exam_qimg_map_v1',
} as const;

export interface AppsScriptAdminUser {
  id: string;
  name: string;
  phone?: string;
  role?: string;
  photo?: string;
}

export interface AppsScriptAuthState {
  isAdmin: boolean;
  user: AppsScriptAdminUser | null;
  token: string;
}

let inMemoryAuthState: AppsScriptAuthState = {
  isAdmin: false,
  user: null,
  token: '',
};

let scopedExamApiUrlOverride = '';

export function setScopedExamApiUrlOverride(rawUrl: string): void {
  const clean = String(rawUrl || '').trim();
  if (clean && !clean.startsWith('https://')) {
    throw new Error('Exam Apps Script URL must start with https://');
  }
  scopedExamApiUrlOverride = clean;
}

export function getMainLibraryApiUrl(): string {
  try {
    const custom = (localStorage.getItem(LS_KEYS.LIBRARY_API_URL) || '').trim();
    if (custom && custom.startsWith('https://')) return custom;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_MAIN_LIBRARY_API_URL;
}

export function getAppsScriptApiUrl(): string {
  if (scopedExamApiUrlOverride) {
    return scopedExamApiUrlOverride;
  }
  try {
    const custom = (localStorage.getItem(LS_KEYS.EXAM_API_URL) || '').trim();
    if (custom && custom.startsWith('https://')) return custom;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_EXAM_APPS_SCRIPT_URL;
}

export function isExamBackendConfigured(): boolean {
  const url = getAppsScriptApiUrl().trim();
  return Boolean(url && url.startsWith('https://'));
}

export function setExamAppsScriptApiUrl(rawUrl: string): void {
  const clean = rawUrl.trim();
  try {
    if (!clean) {
      localStorage.removeItem(LS_KEYS.EXAM_API_URL);
    } else {
      if (!clean.startsWith('https://')) {
        throw new Error('Exam Apps Script URL must start with https://');
      }
      localStorage.setItem(LS_KEYS.EXAM_API_URL, clean);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('https://')) {
      throw err;
    }
  }
  window.dispatchEvent(new CustomEvent('lib:exam-url-change', { detail: { url: clean } }));
}

export async function testExamBackendConnection(url: string): Promise<void> {
  const clean = url.trim();
  if (!clean.startsWith('https://')) {
    throw new Error('Exam Apps Script URL must start with https://');
  }
  const pingUrl = `${clean}${clean.includes('?') ? '&' : '?'}action=ping`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 12000) : null;
  try {
    const res = await fetch(pingUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    });
    const text = await res.text();
    let data: { ok?: boolean; error?: string; service?: string } | null = null;
    try {
      data = JSON.parse(text) as { ok?: boolean; error?: string; service?: string };
    } catch {
      throw new Error('Invalid JSON response from Exam Apps Script URL.');
    }
    if (!data || data.ok === false) {
      throw new Error(data?.error || 'Exam server rejected ping check.');
    }
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export function getActiveToken(): string {
  if (inMemoryAuthState.token) return inMemoryAuthState.token;
  try {
    return (localStorage.getItem(LS_KEYS.TOKEN) || '').trim();
  } catch {
    return '';
  }
}

export async function fetchAppsScriptGetFromBase<T = Record<string, unknown>>(
  base: string,
  action: string,
  params: Record<string, string | number | boolean | undefined> = {},
  timeoutMs = 15000
): Promise<T> {
  if (!base || !base.startsWith('https://')) {
    throw new Error('Exam Apps Script URL is not configured yet.');
  }
  const pairs: string[] = [`action=${encodeURIComponent(action)}`];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  }
  const url = `${base}${base.includes('?') ? '&' : '?'}${pairs.join('&')}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    });
    const text = await res.text();
    let data: (T & { ok?: boolean; error?: string }) | null = null;
    try {
      data = JSON.parse(text) as T & { ok?: boolean; error?: string };
    } catch {
      throw new Error('Invalid response from Apps Script server.');
    }
    if (!data || data.ok === false) {
      throw new Error(data?.error || 'Apps Script request failed.');
    }
    return data;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

let mainSettingsCacheData: Record<string, unknown> | null = null;
let mainSettingsCacheAtMs = 0;
let mainSettingsInFlight: Promise<Record<string, unknown>> | null = null;

export function seedMainLibrarySettingsCache(settings: Record<string, unknown> | null | undefined): void {
  if (settings && typeof settings === 'object') {
    mainSettingsCacheData = settings;
    mainSettingsCacheAtMs = Date.now();
  }
}

export function invalidateMainLibrarySettingsCache(): void {
  mainSettingsCacheData = null;
  mainSettingsCacheAtMs = 0;
}

export async function fetchMainLibrarySettings(options?: {
  forceRefresh?: boolean;
  maxAgeMs?: number;
  timeoutMs?: number;
}): Promise<Record<string, unknown>> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const maxAgeMs = options?.maxAgeMs ?? 12000;
  const timeoutMs = options?.timeoutMs ?? 35000;

  if (!forceRefresh && mainSettingsCacheData && Date.now() - mainSettingsCacheAtMs < maxAgeMs) {
    return mainSettingsCacheData;
  }
  if (mainSettingsInFlight) {
    return mainSettingsInFlight;
  }

  const req = fetchAppsScriptGetFromBase<{
    ok: true;
    settings?: Record<string, unknown>;
  }>(getMainLibraryApiUrl(), 'getSettings', {}, timeoutMs)
    .then((res) => {
      const settings = res?.settings && typeof res.settings === 'object' ? res.settings : {};
      mainSettingsCacheData = settings;
      mainSettingsCacheAtMs = Date.now();
      return settings;
    })
    .finally(() => {
      if (mainSettingsInFlight === req) {
        mainSettingsInFlight = null;
      }
    });

  mainSettingsInFlight = req;
  return req;
}

async function appsScriptGet<T = Record<string, unknown>>(
  action: string,
  params: Record<string, string | number | boolean | undefined> = {},
  timeoutMs = 15000
): Promise<T> {
  return fetchAppsScriptGetFromBase<T>(getAppsScriptApiUrl(), action, params, timeoutMs);
}

async function appsScriptPost<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {},
  requireAuth = false
): Promise<T> {
  const base = getAppsScriptApiUrl();
  if (!base || !base.startsWith('https://')) {
    throw new Error('Exam Apps Script URL is not configured yet.');
  }
  const token = getActiveToken();
  if (requireAuth && !token) {
    throw new Error('Admin login required.');
  }

  const bodyObj: Record<string, unknown> = { action, ...payload };
  if (token && !bodyObj.token) {
    bodyObj.token = token;
  }

  const res = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(bodyObj),
    redirect: 'follow',
  });
  const text = await res.text();
  let data: (T & { ok?: boolean; error?: string }) | null = null;
  try {
    data = JSON.parse(text) as T & { ok?: boolean; error?: string };
  } catch {
    throw new Error('Invalid response from Apps Script server.');
  }
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Apps Script request failed.');
  }
  return data;
}

export async function postAppsScriptToBase<T = Record<string, unknown>>(
  base: string,
  action: string,
  payload: Record<string, unknown> = {},
  requireAuth = true
): Promise<T> {
  if (!base || !base.startsWith('https://')) {
    throw new Error('Apps Script URL is not configured yet.');
  }
  const token = getActiveToken();
  if (requireAuth && !token) {
    throw new Error('Admin login required.');
  }
  const bodyObj: Record<string, unknown> = { action, ...payload };
  if (token && !bodyObj.token) {
    bodyObj.token = token;
  }
  const res = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(bodyObj),
    redirect: 'follow',
  });
  const text = await res.text();
  let data: (T & { ok?: boolean; error?: string }) | null = null;
  try {
    data = JSON.parse(text) as T & { ok?: boolean; error?: string };
  } catch {
    throw new Error('Invalid response from Apps Script server.');
  }
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Apps Script request failed.');
  }
  return data;
}

export function formatAppsScriptError(err: unknown, lang: 'bn' | 'en'): string {
  const isBn = lang === 'bn';
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();

  if (lower.includes('not configured')) {
    return isBn
      ? 'পরীক্ষার আলাদা Google Apps Script URL এখনো যুক্ত করা হয়নি।'
      : 'Separate Exam Google Apps Script URL is not configured yet.';
  }
  if (
    lower.includes('unknown action') ||
    lower.includes('invalid action') ||
    lower.includes('action not found')
  ) {
    return isBn
      ? 'এই Google Apps Script URL-এ ExamCode.gs কোড Deploy করা নেই। অনুগ্রহ করে নতুন Apps Script-এ ExamCode.gs Deploy করে সঠিক Web App URL দিন।'
      : 'This Google Apps Script URL does not have ExamCode.gs deployed. Please deploy ExamCode.gs as a Web App and enter its URL.';
  }
  if (lower.includes('abort') || lower.includes('network') || lower.includes('failed to fetch')) {
    return isBn
      ? 'পরীক্ষার সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট সংযোগ বা Exam Apps Script URL পরীক্ষা করুন।'
      : 'Unable to reach Exam Apps Script server. Please check your internet connection or Exam Apps Script URL.';
  }
  if (lower.includes('session') || lower.includes('login') || lower.includes('unauthorized')) {
    return isBn
      ? 'অ্যাডমিন সেশন শেষ হয়েছে বা অনুমতি নেই। অনুগ্রহ করে আবার অ্যাডমিন লগইন করুন।'
      : 'Admin session expired or unauthorized. Please sign in as Admin again.';
  }
  return msg || (isBn ? 'একটি ত্রুটি হয়েছে।' : 'An error occurred.');
}

export function subscribeAppsScriptAuth(
  callback: (state: AppsScriptAuthState) => void
): () => void {
  let active = true;

  const onAuthChange = (evt: Event) => {
    const detail = (evt as CustomEvent<{ isAdmin?: boolean; user?: AppsScriptAdminUser | null; token?: string }>).detail;
    const next: AppsScriptAuthState = {
      isAdmin: Boolean(detail?.isAdmin && detail?.token),
      user: detail?.user || null,
      token: String(detail?.token || ''),
    };
    inMemoryAuthState = next;
    if (active) callback(next);
  };

  window.addEventListener('lib:authchange', onAuthChange);

  const initialToken = getActiveToken();
  if (initialToken) {
    fetchAppsScriptGetFromBase<{ ok: true; user?: AppsScriptAdminUser }>(
      getMainLibraryApiUrl(),
      'me',
      { token: initialToken },
      8000
    )
      .then((res) => {
        if (!active) return;
        if (res?.user) {
          inMemoryAuthState = {
            isAdmin: true,
            user: res.user,
            token: initialToken,
          };
          callback(inMemoryAuthState);
        } else {
          inMemoryAuthState = { isAdmin: false, user: null, token: '' };
          callback(inMemoryAuthState);
        }
      })
      .catch(() => {
        if (!active) return;
        // Keep current in-memory state if offline; app.js will also broadcast lib:authchange
        callback(inMemoryAuthState);
      });
  } else {
    inMemoryAuthState = { isAdmin: false, user: null, token: '' };
    callback(inMemoryAuthState);
  }

  return () => {
    active = false;
    window.removeEventListener('lib:authchange', onAuthChange);
  };
}

export function requestAdminLoginSheet(): Promise<boolean> {
  if (inMemoryAuthState.isAdmin && inMemoryAuthState.token) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    let settled = false;
    let timeoutId: number | null = null;

    const cleanup = () => {
      window.removeEventListener('lib:authchange', onAuth);
      window.removeEventListener('lib:sheet-closed', onClosed);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };

    const onAuth = (evt: Event) => {
      const detail = (evt as CustomEvent<{ isAdmin?: boolean; token?: string }>).detail;
      if (detail?.isAdmin && detail?.token && !settled) {
        settled = true;
        cleanup();
        resolve(true);
      }
    };

    const onClosed = () => {
      // Wait a tick in case lib:authchange fires right after closeSheet() on successful login
      window.setTimeout(() => {
        if (!settled) {
          settled = true;
          cleanup();
          resolve(Boolean(inMemoryAuthState.isAdmin && inMemoryAuthState.token));
        }
      }, 60);
    };

    window.addEventListener('lib:authchange', onAuth);
    window.addEventListener('lib:sheet-closed', onClosed);
    timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve(false);
      }
    }, 180000);

    window.dispatchEvent(new CustomEvent('lib:open-admin-login'));
  });
}

export function signOutAppsScriptAdmin(): void {
  inMemoryAuthState = { isAdmin: false, user: null, token: '' };
  window.dispatchEvent(new CustomEvent('lib:admin-logout'));
}

function loadLocalQuestionImagesRoot(): Record<string, Record<string, string>> {
  try {
    const raw = localStorage.getItem(LS_KEYS.LOCAL_QUESTION_IMAGES);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, string>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalQuestionImagesForExam(examId: string, qMap: Record<string, string>): void {
  try {
    const root = loadLocalQuestionImagesRoot();
    if (Object.keys(qMap).length > 0) {
      root[examId] = qMap;
    } else {
      delete root[examId];
    }
    localStorage.setItem(LS_KEYS.LOCAL_QUESTION_IMAGES, JSON.stringify(root));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseSyncedQuestionImagesFromSettings(
  settings: Record<string, unknown> | null | undefined
): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  if (!settings || typeof settings !== 'object') return out;
  for (const [k, v] of Object.entries(settings)) {
    if (!k.startsWith('exam_qimg_') || typeof v !== 'string' || !v.trim()) continue;
    const suffix = k.slice('exam_qimg_'.length);
    if (!suffix) continue;

    // Per-question key format: exam_qimg_<examId>__<questionId>
    const sepIdx = suffix.lastIndexOf('__');
    if (sepIdx > 0) {
      const examId = suffix.slice(0, sepIdx);
      const qId = suffix.slice(sepIdx + 2);
      const safeUrl = sanitizeQuestionImageUrl(v);
      if (examId && qId && safeUrl) {
        if (!out[examId]) out[examId] = {};
        out[examId][qId] = safeUrl;
      }
      continue;
    }

    // Legacy per-exam JSON map format: exam_qimg_<examId>
    try {
      const parsed = JSON.parse(v) as Record<string, string>;
      if (parsed && typeof parsed === 'object') {
        const clean: Record<string, string> = {};
        for (const [qId, url] of Object.entries(parsed)) {
          const safe = sanitizeQuestionImageUrl(url);
          if (safe) clean[qId] = safe;
        }
        if (Object.keys(clean).length > 0) {
          out[suffix] = { ...(out[suffix] || {}), ...clean };
        }
      }
    } catch {
      // Ignore malformed settings entry
    }
  }
  return out;
}

async function syncQuestionImagesToMainSettings(
  examId: string,
  qMap: Record<string, string>
): Promise<void> {
  const token = getActiveToken();
  if (!token) return;
  const mainBase = getMainLibraryApiUrl();
  if (!mainBase || !mainBase.startsWith('https://')) return;

  try {
    const settingsRes = await fetchAppsScriptGetFromBase<{
      ok: true;
      settings?: Record<string, unknown>;
    }>(mainBase, 'getSettings', {}, 15000);
    const currentSettings =
      settingsRes && settingsRes.settings && typeof settingsRes.settings === 'object'
        ? { ...settingsRes.settings }
        : {};

    const legacyKey = `exam_qimg_${examId}`;
    const perQPrefix = `exam_qimg_${examId}__`;
    let changed = false;

    // Clear legacy packed cell if present
    if (Object.prototype.hasOwnProperty.call(currentSettings, legacyKey) && currentSettings[legacyKey] !== '') {
      currentSettings[legacyKey] = '';
      changed = true;
    }

    // Clear removed question image keys for this exam
    for (const existingKey of Object.keys(currentSettings)) {
      if (!existingKey.startsWith(perQPrefix)) continue;
      const qId = existingKey.slice(perQPrefix.length);
      if (!qMap[qId] && currentSettings[existingKey] !== '') {
        currentSettings[existingKey] = '';
        changed = true;
      }
    }

    // Store each question's image in its own Sheet cell (up to 44,000 chars each)
    for (const [qId, url] of Object.entries(qMap)) {
      if (!url || url.length > 44000) continue;
      const qKey = `${perQPrefix}${qId}`;
      if (currentSettings[qKey] !== url) {
        currentSettings[qKey] = url;
        changed = true;
      }
    }

    if (!changed) return;

    const postRes = await fetch(mainBase, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'saveSettings',
        token,
        settings: currentSettings,
      }),
      redirect: 'follow',
    });
    if (postRes.ok) {
      await postRes.text().catch(() => '');
    }
  } catch {
    // Keep localStorage fallback silently when offline or unreachable
  }
}

export async function fetchExamData(isAdminRole: boolean): Promise<{
  folders: ExamFolderRecord[];
  exams: ExamRecord[];
}> {
  const token = isAdminRole ? getActiveToken() : '';
  const [res, settingsObj] = await Promise.all([
    appsScriptGet<{
      ok: true;
      folders?: ExamFolderRecord[];
      exams?: ExamRecord[];
    }>('listExamData', token ? { token } : {}),
    fetchMainLibrarySettings().catch(() => null),
  ]);

  const syncedImageMap = parseSyncedQuestionImagesFromSettings(settingsObj || undefined);
  const localImageMap = loadLocalQuestionImagesRoot();

  const folders = Array.isArray(res.folders)
    ? res.folders.map((f) => ({
        id: String(f.id || ''),
        name: String(f.name || ''),
        parentId: typeof f.parentId === 'string' ? f.parentId : '',
        description: typeof f.description === 'string' ? f.description : '',
        status: (f.status === 'hidden' ? 'hidden' : 'active') as 'active' | 'hidden',
        createdBy: String(f.createdBy || ''),
        createdAtMs: Number(f.createdAtMs || 0) || Date.now(),
      }))
    : [];

  const exams = Array.isArray(res.exams)
    ? res.exams.map((ex) => {
        const examId = String(ex.id || '');
        const rawQuestions = Array.isArray(ex.questions) ? ex.questions : [];
        const fallbackMap = {
          ...(localImageMap[examId] || {}),
          ...(syncedImageMap[examId] || {}),
        };
        const mergedQuestions = mergeQuestionImagesIntoQuestions(rawQuestions, fallbackMap);
        return {
          id: examId,
          title: String(ex.title || ''),
          subject: String(ex.subject || ''),
          folderId: typeof ex.folderId === 'string' ? ex.folderId : '',
          isSpecial: Boolean(ex.isSpecial),
          sourceExamIds: Array.isArray(ex.sourceExamIds)
            ? ex.sourceExamIds.map((x) => String(x)).slice(0, 50)
            : [],
          description: typeof ex.description === 'string' ? ex.description : '',
          durationMinutes: Number(ex.durationMinutes || 15),
          marksPerQuestion: Number(ex.marksPerQuestion || 1),
          totalMarks: Number(ex.totalMarks || 0),
          questionCount: Number(ex.questionCount || 0),
          resultMode: (ex.resultMode === 'delayed' ? 'delayed' : 'immediate') as ExamResultMode,
          resultPublished: Boolean(ex.resultPublished),
          status: (ex.status === 'draft' || ex.status === 'closed' ? ex.status : 'published') as ExamStatus,
          questions: mergedQuestions,
          createdBy: String(ex.createdBy || ''),
          createdAtMs: Number(ex.createdAtMs || 0) || Date.now(),
        };
      })
    : [];

  folders.sort((a, b) => a.name.localeCompare(b.name));
  exams.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

  return { folders, exams };
}

export interface SaveExamFolderInput {
  folderId?: string;
  name: string;
  parentId?: string;
  description?: string;
  status?: 'active' | 'hidden';
}

export async function saveExamFolder(input: SaveExamFolderInput): Promise<string> {
  const folderId = input.folderId || createValidId('efld');
  if (!BLUEPRINT_LIMITS.ID_REGEX.test(folderId)) {
    throw new Error('Invalid folder ID');
  }
  const cleanName = input.name.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Folder name is required.');
  }

  const res = await appsScriptPost<{ ok: true; folderId?: string }>(
    'saveExamFolder',
    {
      folderId: input.folderId ? folderId : '',
      newFolderId: folderId,
      name: cleanName,
      parentId: (input.parentId || '').trim(),
      description: (input.description || '').trim().slice(0, 300),
      status: input.status === 'hidden' ? 'hidden' : 'active',
    },
    true
  );

  return res.folderId || folderId;
}

export async function deleteExamFolder(folderId: string): Promise<void> {
  await appsScriptPost('deleteExamFolder', { folderId }, true);
}

export interface SaveExamInput {
  examId?: string;
  title: string;
  subject: string;
  folderId?: string;
  isSpecial?: boolean;
  sourceExamIds?: string[];
  description?: string;
  durationMinutes: number;
  marksPerQuestion: number;
  resultMode: ExamResultMode;
  status: ExamStatus;
  questions: ExamQuestionWithAnswer[];
}

export async function saveExamAndAnswerKey(input: SaveExamInput): Promise<string> {
  const examId = input.examId || createValidId('exam');
  if (!BLUEPRINT_LIMITS.ID_REGEX.test(examId)) {
    throw new Error('Invalid exam ID');
  }

  const cleanTitle = input.title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX);
  const cleanSubject = input.subject.trim().slice(0, BLUEPRINT_LIMITS.SUBJECT_MAX);
  const cleanFolderId = (input.folderId || '').trim();
  const isSpecial = Boolean(input.isSpecial);
  const sourceExamIds = Array.isArray(input.sourceExamIds)
    ? input.sourceExamIds
        .map((id) => String(id).trim())
        .filter((id) => BLUEPRINT_LIMITS.ID_REGEX.test(id))
        .slice(0, 50)
    : [];
  const cleanDesc = (input.description || '').trim().slice(0, BLUEPRINT_LIMITS.DESC_MAX);
  const durationMinutes = Math.min(
    BLUEPRINT_LIMITS.MAX_DURATION,
    Math.max(BLUEPRINT_LIMITS.MIN_DURATION, Math.round(Number(input.durationMinutes) || 15))
  );
  const marksPerQuestion = Math.min(100, Math.max(0.25, Number(input.marksPerQuestion) || 1));

  if (!cleanTitle || !cleanSubject || input.questions.length === 0) {
    throw new Error('Title, Subject, and at least one valid MCQ question are required.');
  }

  const sanitizedQuestions = await Promise.all(
    input.questions.slice(0, BLUEPRINT_LIMITS.MAX_QUESTIONS).map(async (q, idx) => {
      const qId = (q.id || `q_${idx + 1}`).slice(0, 64);
      const options = q.options
        .map((o) => o.trim().slice(0, BLUEPRINT_LIMITS.OPTION_TEXT_MAX))
        .filter(Boolean)
        .slice(0, BLUEPRINT_LIMITS.MAX_OPTIONS);
      const rawIdx = Number(q.correctIndex);
      const correctIndex = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < options.length ? rawIdx : 0;

      let imageUrl = sanitizeQuestionImageUrl(q.imageUrl);
      if (imageUrl && imageUrl.startsWith('data:image/')) {
        try {
          const uploadRes = await appsScriptPost<{ ok: true; imageUrl?: string }>(
            'uploadExamImage',
            {
              examId,
              questionId: qId,
              dataUrl: imageUrl,
            },
            true
          );
          const hostedUrl = sanitizeQuestionImageUrl(uploadRes?.imageUrl);
          if (hostedUrl) {
            imageUrl = hostedUrl;
          }
        } catch {
          // Keep compressed inline image if deployed ExamCode.gs does not support uploadExamImage yet
        }
      }

      return {
        id: qId,
        text: q.text.trim().slice(0, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX),
        options,
        ...(imageUrl ? { imageUrl } : {}),
        correctIndex,
        explanation: (q.explanation || '').trim().slice(0, BLUEPRINT_LIMITS.EXPLANATION_MAX),
      };
    })
  );

  const totalMarks = calculateTotalMarks(sanitizedQuestions.length, marksPerQuestion);

  const res = await appsScriptPost<{ ok: true; examId?: string; supportsQuestionImages?: boolean }>(
    'saveExam',
    {
      examId: input.examId ? examId : '',
      newExamId: examId,
      title: cleanTitle,
      subject: cleanSubject,
      folderId: cleanFolderId,
      isSpecial,
      sourceExamIds,
      description: cleanDesc,
      durationMinutes,
      marksPerQuestion,
      totalMarks,
      resultMode: input.resultMode,
      status: input.status,
      questions: sanitizedQuestions,
    },
    true
  );

  const savedExamId = res.examId || examId;
  const qImgMap = extractQuestionImageMap(sanitizedQuestions);
  saveLocalQuestionImagesForExam(savedExamId, qImgMap);

  if (!res.supportsQuestionImages) {
    await syncQuestionImagesToMainSettings(savedExamId, qImgMap);
  }

  return savedExamId;
}

export async function deleteExamAndKey(examId: string): Promise<void> {
  await appsScriptPost('deleteExam', { examId }, true);
  saveLocalQuestionImagesForExam(examId, {});
  await syncQuestionImagesToMainSettings(examId, {});
}

export async function fetchAnswerKey(examId: string): Promise<AnswerKeyRecord | null> {
  const token = getActiveToken();
  const res = await appsScriptGet<{ ok: true; answerKey?: AnswerKeyRecord | null }>(
    'getExamAnswerKey',
    token ? { examId, token } : { examId }
  );
  if (!res.answerKey) return null;
  return {
    examId: String(res.answerKey.examId || examId),
    createdBy: String(res.answerKey.createdBy || ''),
    answers: Array.isArray(res.answerKey.answers) ? res.answerKey.answers.map((n) => Number(n)) : [],
    explanations: Array.isArray(res.answerKey.explanations)
      ? res.answerKey.explanations.map((s) => String(s || ''))
      : [],
  };
}

export function getOrCreateGuestStudentUid(): string {
  try {
    const existing = localStorage.getItem(LS_KEYS.GUEST_UID);
    if (existing && /^guest_[a-zA-Z0-9_-]{14,100}$/.test(existing)) {
      return existing;
    }
    const fresh = createHighEntropyId('guest');
    localStorage.setItem(LS_KEYS.GUEST_UID, fresh);
    return fresh;
  } catch {
    return createHighEntropyId('guest');
  }
}

export function loadLocalSubmissionsMap(): Record<string, ExamSubmissionRecord> {
  try {
    const raw = localStorage.getItem(LS_KEYS.LOCAL_SUBMISSIONS);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ExamSubmissionRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalSubmissionReceipt(submission: ExamSubmissionRecord): void {
  try {
    const current = loadLocalSubmissionsMap();
    current[submission.examId] = submission;
    localStorage.setItem(LS_KEYS.LOCAL_SUBMISSIONS, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchGuestSubmissionById(
  examId: string,
  submissionId: string
): Promise<ExamSubmissionRecord | null> {
  if (!BLUEPRINT_LIMITS.ID_REGEX.test(examId) || !BLUEPRINT_LIMITS.ID_REGEX.test(submissionId)) {
    return null;
  }
  try {
    const res = await appsScriptGet<{ ok: true; submission?: ExamSubmissionRecord | null }>(
      'getExamSubmission',
      { examId, submissionId }
    );
    return res.submission || null;
  } catch {
    return null;
  }
}

export async function refreshLocalSubmissionsBatch(
  localMap: Record<string, ExamSubmissionRecord>
): Promise<Record<string, ExamSubmissionRecord>> {
  const entries = Object.values(localMap)
    .filter((sub) => sub && sub.examId && sub.id && BLUEPRINT_LIMITS.ID_REGEX.test(sub.id))
    .slice(0, 30)
    .map((sub) => ({ examId: sub.examId, submissionId: sub.id }));

  if (entries.length === 0) return { ...localMap };

  try {
    const res = await appsScriptPost<{ ok: true; submissions?: ExamSubmissionRecord[] }>(
      'getExamSubmissionsBatch',
      { items: entries },
      false
    );
    const updated = { ...localMap };
    if (Array.isArray(res.submissions)) {
      for (const sub of res.submissions) {
        if (sub && sub.examId) {
          updated[sub.examId] = sub;
          saveLocalSubmissionReceipt(sub);
        }
      }
    }
    return updated;
  } catch {
    return { ...localMap };
  }
}

export async function submitStudentAttempt(
  exam: ExamRecord,
  student: { name: string; studentClass: string; roll: string },
  answers: number[],
  durationUsedSeconds: number
): Promise<{ submission: ExamSubmissionRecord; answerKey: AnswerKeyRecord | null }> {
  const studentUid = getOrCreateGuestStudentUid();
  const submissionId = createHighEntropyId('sub');

  const sanitizedAnswers = exam.questions.map((_, i) => {
    const val = Number(answers[i]);
    return Number.isInteger(val) && val >= 0 && val < 6 ? val : -1;
  });

  const cleanName = student.name.trim().slice(0, BLUEPRINT_LIMITS.STUDENT_NAME_MAX);
  const cleanClass = student.studentClass.trim().slice(0, BLUEPRINT_LIMITS.STUDENT_CLASS_MAX);
  const cleanRoll = student.roll.trim().slice(0, BLUEPRINT_LIMITS.STUDENT_ROLL_MAX);
  const safeDuration = Math.max(0, Math.min(86400, Math.round(durationUsedSeconds || 0)));

  const res = await appsScriptPost<{
    ok: true;
    submission: ExamSubmissionRecord;
    answerKey?: AnswerKeyRecord | null;
  }>(
    'submitExam',
    {
      examId: exam.id,
      submissionId,
      studentUid,
      studentName: cleanName,
      studentClass: cleanClass,
      studentRoll: cleanRoll,
      answers: sanitizedAnswers,
      durationUsedSeconds: safeDuration,
    },
    false
  );

  const submissionRecord: ExamSubmissionRecord = res.submission || {
    id: submissionId,
    examId: exam.id,
    studentUid,
    studentName: cleanName,
    studentClass: cleanClass,
    studentRoll: cleanRoll,
    answers: sanitizedAnswers,
    durationUsedSeconds: safeDuration,
    maxMarks: exam.totalMarks,
    status: 'submitted',
    createdAtMs: Date.now(),
  };

  saveLocalSubmissionReceipt(submissionRecord);

  let answerKey: AnswerKeyRecord | null = res.answerKey || null;
  if (!answerKey && exam.resultPublished) {
    answerKey = await fetchAnswerKey(exam.id).catch(() => null);
  }

  return {
    submission: submissionRecord,
    answerKey,
  };
}

export async function fetchAllExamSubmissions(examId: string): Promise<ExamSubmissionRecord[]> {
  const token = getActiveToken();
  if (!token) throw new Error('Admin login required.');
  const res = await appsScriptGet<{ ok: true; submissions?: ExamSubmissionRecord[] }>(
    'listExamSubmissions',
    { examId, token }
  );
  const list = Array.isArray(res.submissions) ? res.submissions : [];
  return list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

export async function publishDelayedResultsBatch(exam: ExamRecord): Promise<{ gradedCount: number }> {
  const res = await appsScriptPost<{ ok: true; gradedCount?: number }>(
    'publishExamResults',
    { examId: exam.id },
    true
  );
  return { gradedCount: Number(res.gradedCount || 0) };
}
