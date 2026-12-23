import { sanitizeQuestionImageUrl } from './questionImage';

export interface ExamQuestionPublic {
  id: string;
  text: string;
  options: string[];
  imageUrl?: string;
}

export interface ExamQuestionWithAnswer extends ExamQuestionPublic {
  correctIndex: number;
  explanation?: string;
}

export type ExamResultMode = 'immediate' | 'delayed';
export type ExamStatus = 'draft' | 'published' | 'closed';
export type DifficultyMode = 'random' | 'easy' | 'medium' | 'hard' | 'balanced';

export interface ExamFolderRecord {
  id: string;
  name: string;
  parentId: string;
  description?: string;
  status: 'active' | 'hidden';
  createdBy: string;
  createdAtMs?: number;
  isDemo?: boolean;
}

export interface PooledQuestionItem {
  poolIndex: number;
  examId: string;
  examTitle: string;
  subject: string;
  text: string;
  options: string[];
  imageUrl?: string;
  correctIndex: number;
  explanation: string;
}

export interface ExamRecord {
  id: string;
  title: string;
  subject: string;
  folderId?: string;
  isSpecial?: boolean;
  sourceExamIds?: string[];
  description?: string;
  durationMinutes: number;
  marksPerQuestion: number;
  totalMarks: number;
  questionCount: number;
  resultMode: ExamResultMode;
  resultPublished: boolean;
  status: ExamStatus;
  questions: ExamQuestionPublic[];
  createdBy: string;
  createdAtMs?: number;
  isDemo?: boolean;
  isCustomPractice?: boolean;
  demoAnswerKey?: number[];
  demoExplanations?: string[];
}

export interface AnswerKeyRecord {
  examId: string;
  createdBy: string;
  answers: number[];
  explanations: string[];
}

export interface ExamSubmissionRecord {
  id: string;
  examId: string;
  studentUid: string;
  studentName: string;
  studentClass: string;
  studentRoll: string;
  answers: number[];
  durationUsedSeconds: number;
  maxMarks: number;
  status: 'submitted' | 'graded';
  score?: number;
  correctCount?: number;
  createdAtMs?: number;
}

export interface QuestionBreakdown {
  index: number;
  chosenIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface GradedBreakdown {
  score: number;
  maxMarks: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  percentage: number;
  perQuestion: QuestionBreakdown[];
}

export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]{1,128}$/,
  TITLE_MAX: 200,
  SUBJECT_MAX: 120,
  DESC_MAX: 1000,
  MIN_DURATION: 1,
  MAX_DURATION: 600,
  MAX_QUESTIONS: 200,
  QUESTION_TEXT_MAX: 2000,
  OPTION_TEXT_MAX: 500,
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 6,
  EXPLANATION_MAX: 500,
  IMAGE_URL_MAX: 45000,
  STUDENT_NAME_MAX: 120,
  STUDENT_CLASS_MAX: 60,
  STUDENT_ROLL_MAX: 40,
} as const;

export function createValidId(prefix = 'exam'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'id';
  const rand = Math.random().toString(36).slice(2, 8);
  const id = `${safePrefix}_${Date.now()}_${rand}`;
  return id.slice(0, 128);
}

export function createHighEntropyId(prefix = 'sub'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  let hex = '';
  try {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(12);
      globalThis.crypto.getRandomValues(bytes);
      hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    hex = '';
  }
  if (!hex) {
    hex = `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`.slice(0, 24);
  }
  const id = `${safePrefix}_${Date.now().toString(36)}_${hex}`;
  return id.slice(0, 128);
}

export function calculateTotalMarks(questionCount: number, marksPerQuestion: number): number {
  const count = Math.max(0, Math.floor(Number(questionCount) || 0));
  const perQ = Number(marksPerQuestion);
  if (!Number.isFinite(perQ) || perQ <= 0) return 0;
  return Math.round(count * perQ * 100) / 100;
}

export function normalizeParsedQuestions(rawQuestions: unknown[]): ExamQuestionWithAnswer[] {
  if (!Array.isArray(rawQuestions)) return [];
  const normalized: ExamQuestionWithAnswer[] = [];
  for (let i = 0; i < rawQuestions.length && normalized.length < BLUEPRINT_LIMITS.MAX_QUESTIONS; i++) {
    const item = rawQuestions[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const rawText = typeof item.text === 'string' ? item.text : typeof item.question === 'string' ? item.question : '';
    const text = rawText.trim().slice(0, BLUEPRINT_LIMITS.QUESTION_TEXT_MAX);
    const rawOpts = Array.isArray(item.options) ? item.options : [];
    const options = rawOpts
      .map((opt) => (typeof opt === 'string' ? opt.trim().slice(0, BLUEPRINT_LIMITS.OPTION_TEXT_MAX) : ''))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.MAX_OPTIONS);
    if (!text || options.length < BLUEPRINT_LIMITS.MIN_OPTIONS) continue;

    let correctIndex = Number(item.correctIndex);
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      correctIndex = 0;
    }
    const explanation =
      typeof item.explanation === 'string'
        ? item.explanation.trim().slice(0, BLUEPRINT_LIMITS.EXPLANATION_MAX)
        : '';
    const imageUrl = sanitizeQuestionImageUrl(item.imageUrl);

    normalized.push({
      id: `q_${normalized.length + 1}`,
      text,
      options,
      ...(imageUrl ? { imageUrl } : {}),
      correctIndex,
      explanation,
    });
  }
  return normalized;
}

export function gradeExamSubmission(
  questions: ExamQuestionPublic[],
  chosenAnswers: number[],
  answerKey: number[],
  marksPerQuestion: number,
  explanations: string[] = []
): GradedBreakdown {
  const safeMarksPerQ = Number.isFinite(marksPerQuestion) && marksPerQuestion > 0 ? marksPerQuestion : 1;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  const perQuestion: QuestionBreakdown[] = questions.map((_, idx) => {
    const chosenIndex = Number.isInteger(chosenAnswers[idx]) ? chosenAnswers[idx] : -1;
    const correctIndex = Number.isInteger(answerKey[idx]) ? answerKey[idx] : 0;
    const isCorrect = chosenIndex >= 0 && chosenIndex === correctIndex;

    if (chosenIndex < 0) {
      unansweredCount++;
    } else if (isCorrect) {
      correctCount++;
    } else {
      wrongCount++;
    }

    return {
      index: idx,
      chosenIndex,
      correctIndex,
      isCorrect,
      explanation: typeof explanations[idx] === 'string' ? explanations[idx] : '',
    };
  });

  const maxMarks = calculateTotalMarks(questions.length, safeMarksPerQ);
  const score = Math.round(correctCount * safeMarksPerQ * 100) / 100;
  const percentage = maxMarks > 0 ? Math.round((score / maxMarks) * 100) : 0;

  return {
    score,
    maxMarks,
    correctCount,
    wrongCount,
    unansweredCount,
    percentage,
    perQuestion,
  };
}

export function canStudentViewResult(exam: Pick<ExamRecord, 'resultMode' | 'resultPublished'>): boolean {
  return exam.resultPublished === true;
}

export function validateStudentInfo(info: {
  name: string;
  studentClass: string;
  roll: string;
}): { valid: boolean; errorKey?: string } {
  const name = (info.name || '').trim();
  const studentClass = (info.studentClass || '').trim();
  const roll = (info.roll || '').trim();

  if (!name || name.length > BLUEPRINT_LIMITS.STUDENT_NAME_MAX) {
    return { valid: false, errorKey: 'invalidStudentName' };
  }
  if (!studentClass || studentClass.length > BLUEPRINT_LIMITS.STUDENT_CLASS_MAX) {
    return { valid: false, errorKey: 'invalidStudentClass' };
  }
  if (!roll || roll.length > BLUEPRINT_LIMITS.STUDENT_ROLL_MAX) {
    return { valid: false, errorKey: 'invalidStudentRoll' };
  }
  return { valid: true };
}

export function formatCountdown(secondsRemaining: number): string {
  const safe = Math.max(0, Math.floor(secondsRemaining));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function getOptionLabel(index: number, lang: 'bn' | 'en'): string {
  const bnLabels = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];
  const enLabels = ['A', 'B', 'C', 'D', 'E', 'F'];
  const list = lang === 'bn' ? bnLabels : enLabels;
  return list[index] || String(index + 1);
}

export function buildFolderBreadcrumbs(
  folders: ExamFolderRecord[],
  currentFolderId: string
): ExamFolderRecord[] {
  if (!currentFolderId) return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: ExamFolderRecord[] = [];
  const visited = new Set<string>();
  let cursor = byId.get(currentFolderId);
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    chain.unshift(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  return chain;
}

export function collectDescendantFolderIds(
  rootFolderId: string,
  folders: ExamFolderRecord[]
): Set<string> {
  const result = new Set<string>();
  if (!rootFolderId) return result;
  result.add(rootFolderId);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      if (f.parentId && result.has(f.parentId) && !result.has(f.id)) {
        result.add(f.id);
        added = true;
      }
    }
  }
  return result;
}

export function countExamsInFolderTree(
  folderId: string,
  folders: ExamFolderRecord[],
  exams: ExamRecord[]
): number {
  const ids = collectDescendantFolderIds(folderId, folders);
  return exams.filter((ex) => ex.folderId && ids.has(ex.folderId)).length;
}

export function filterExamsForView(
  exams: ExamRecord[],
  currentFolderId: string,
  searchQuery = ''
): ExamRecord[] {
  const q = searchQuery.trim().toLowerCase();
  return exams.filter((ex) => {
    if (q) {
      const qTexts = Array.isArray(ex.questions) ? ex.questions.map((item) => item.text).join(' ') : '';
      const hay = `${ex.title} ${ex.subject} ${ex.description || ''} ${qTexts}`.toLowerCase();
      return hay.includes(q);
    }
    const fId = ex.folderId || '';
    return fId === currentFolderId;
  });
}

export function buildQuestionPool(
  exams: ExamRecord[],
  keysByExamId: Record<string, AnswerKeyRecord>
): PooledQuestionItem[] {
  const pool: PooledQuestionItem[] = [];
  const seenTexts = new Set<string>();

  for (const exam of exams) {
    const key = exam.isDemo && exam.demoAnswerKey
      ? {
          examId: exam.id,
          createdBy: 'demo',
          answers: exam.demoAnswerKey,
          explanations: exam.demoExplanations || [],
        }
      : keysByExamId[exam.id];

    if (!key) continue;

    exam.questions.forEach((q, idx) => {
      const cleanText = (q.text || '').trim();
      const normKey = cleanText.toLowerCase().replace(/\s+/g, ' ');
      if (!cleanText || !Array.isArray(q.options) || q.options.length < 2) return;
      if (seenTexts.has(normKey)) return;
      seenTexts.add(normKey);

      const rawAns = Number(key.answers[idx]);
      const correctIndex =
        Number.isInteger(rawAns) && rawAns >= 0 && rawAns < q.options.length ? rawAns : 0;

      const imageUrl = sanitizeQuestionImageUrl(q.imageUrl);
      pool.push({
        poolIndex: pool.length,
        examId: exam.id,
        examTitle: exam.title,
        subject: exam.subject,
        text: cleanText,
        options: [...q.options],
        ...(imageUrl ? { imageUrl } : {}),
        correctIndex,
        explanation: typeof key.explanations?.[idx] === 'string' ? key.explanations[idx] : '',
      });
    });
  }

  return pool;
}

export function selectRandomQuestionsFromPool(
  pool: PooledQuestionItem[],
  count: number,
  rng: () => number = Math.random
): ExamQuestionWithAnswer[] {
  if (!Array.isArray(pool) || pool.length === 0) return [];
  const safeCount = Math.min(pool.length, BLUEPRINT_LIMITS.MAX_QUESTIONS, Math.max(1, Math.floor(count || 1)));
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, safeCount).map((item, idx) => ({
    id: `q_${idx + 1}`,
    text: item.text,
    options: [...item.options],
    ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
    correctIndex: item.correctIndex,
    explanation: item.explanation
      ? `${item.explanation} (${item.examTitle})`
      : item.examTitle,
  }));
}

export function applyAiSelectedPoolIndices(
  pool: PooledQuestionItem[],
  selections: Array<{ poolIndex: number; difficulty?: string; reason?: string }>
): ExamQuestionWithAnswer[] {
  const byIdx = new Map(pool.map((item) => [item.poolIndex, item]));
  const seen = new Set<number>();
  const out: ExamQuestionWithAnswer[] = [];

  for (const sel of selections) {
    const idx = Number(sel.poolIndex);
    if (!Number.isInteger(idx) || seen.has(idx)) continue;
    const item = byIdx.get(idx);
    if (!item) continue;
    seen.add(idx);

    const diffLabel = sel.difficulty ? `[${sel.difficulty.toUpperCase()}] ` : '';
    const extra = sel.reason || item.explanation || '';
    const sourceNote = item.examTitle ? ` (${item.examTitle})` : '';
    const combinedExplanation = `${diffLabel}${extra}${sourceNote}`.trim().slice(0, BLUEPRINT_LIMITS.EXPLANATION_MAX);

    out.push({
      id: `q_${out.length + 1}`,
      text: item.text,
      options: [...item.options],
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
      correctIndex: item.correctIndex,
      explanation: combinedExplanation,
    });
    if (out.length >= BLUEPRINT_LIMITS.MAX_QUESTIONS) break;
  }

  return out;
}

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BN_DIGIT_MAP[ch] ?? ch);
}

function optionMarkerToIndex(marker: string): number {
  const ch = marker.trim().toLowerCase();
  const map: Record<string, number> = {
    'ক': 0, a: 0, '1': 0, '১': 0,
    'খ': 1, b: 1, '2': 1, '২': 1,
    'গ': 2, c: 2, '3': 2, '৩': 2,
    'ঘ': 3, d: 3, '4': 3, '৪': 3,
    'ঙ': 4, e: 4, '5': 4, '৫': 4,
    'চ': 5, f: 5, '6': 5, '৬': 5,
  };
  return map[ch] ?? -1;
}

function extractTrailingAnswerKey(rawText: string): {
  questionsPart: string;
  answerMap: Map<number, number>;
} {
  const answerMap = new Map<number, number>();
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');

  let splitLineIndex = -1;
  const headerRegex = /^\s*(?:উত্তরমালা|উত্তর\s*পত্র|সঠিক\s*উত্তর|উত্তর|Answers?|Answer\s*Key|Key)\s*(?:\([^)]*\))?\s*[:：\-–]?/i;
  const pairRegex = /([০-৯0-9]{1,3})\s*[.):\-–]\s*[([]?([কখগঘঙচa-fA-F])[)\]]?/g;
  const optionPairCheck = /(?:^|\s)(?:\(?[কখ]\)|\(a\)|A[.)])\s*\S[\s\S]*(?:^|\s)(?:\(?[খগ]\)|\(b\)|B[.)])\s*\S/;

  for (let i = lines.length - 1; i >= 0; i--) {
    const tailText = lines.slice(i).join(' ');
    if (optionPairCheck.test(tailText)) {
      break;
    }
    if (headerRegex.test(lines[i])) {
      const pairs = Array.from(tailText.matchAll(pairRegex));
      if (pairs.length >= 2) {
        splitLineIndex = i;
        break;
      }
    }
  }

  // Also detect headerless trailing answer list (e.g. "1. B, 2. C, 3. A")
  if (splitLineIndex === -1) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;
      if (optionPairCheck.test(trimmed)) break;
      const tailText = lines.slice(i).join(' ');
      const pairs = Array.from(tailText.matchAll(pairRegex));
      if (pairs.length >= 2 && pairs.length >= lines.slice(i).filter((l) => l.trim()).length) {
        splitLineIndex = i;
      } else {
        break;
      }
    }
  }

  if (splitLineIndex === -1) {
    return { questionsPart: rawText.replace(/\r\n?/g, '\n'), answerMap };
  }

  const keyBlock = lines.slice(splitLineIndex).join(' ');
  for (const match of keyBlock.matchAll(pairRegex)) {
    const qNum = Number(toAsciiDigits(match[1]));
    const optIdx = optionMarkerToIndex(match[2]);
    if (Number.isInteger(qNum) && qNum > 0 && optIdx >= 0) {
      answerMap.set(qNum, optIdx);
    }
  }

  return {
    questionsPart: lines.slice(0, splitLineIndex).join('\n'),
    answerMap,
  };
}

function splitInlineOptionsInLine(line: string): string[] {
  // Split lines that place multiple options side-by-side, e.g.:
  // "ক) অপশন ১ খ) অপশন ২ গ) অপশন ৩ ঘ) অপশন ৪" or "A) ... B) ... C) ... D) ..."
  const markerSplit = /(?<=^|\s)(?=(?:(?:\([কখগঘঙচA-Fa-f]\)|[কখগঘঙচ]\)|[A-Fa-f]\))\s*\S|(?:[কখগঘঙচ]\.|[A-F]\.)\s+\S))/g;
  const parts = line.split(markerSplit).map((p) => p.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [line];
}

export function parseMcqDocumentLocally(rawText: string): {
  suggestedTitle: string;
  suggestedSubject: string;
  questions: ExamQuestionWithAnswer[];
} {
  const cleanRaw = (rawText || '').replace(/\r\n?/g, '\n').trim();
  if (!cleanRaw) {
    return { suggestedTitle: '', suggestedSubject: '', questions: [] };
  }

  const { questionsPart, answerMap } = extractTrailingAnswerKey(cleanRaw);
  const rawLines = questionsPart.split('\n');
  const expandedLines: string[] = [];
  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    expandedLines.push(...splitInlineOptionsInLine(trimmed));
  }

  const qStartRegex = /^(?:প্রশ্ন\s*|Q\.?\s*)?[([]?([০-৯0-9]{1,3})\s*(?:[.)\-:：]|\))\s*(.+)$/i;
  const optRegex = /^(?:\(([কখগঘঙচA-Fa-f])\)|([কখগঘঙচ])[).:]|([A-Fa-f])\)|([A-F])\.)\s*(.+)$/;
  const inlineAnsRegex = /^(?:উত্তর|সঠিক\s*উত্তর|Ans(?:wer)?)\s*[:：\-–]?\s*[([]?([কখগঘঙচA-Fa-f])[)\]]?\.?(?:\s|$)/i;

  interface DraftQ {
    qNum: number | null;
    text: string;
    options: Array<{ index: number; text: string; markedCorrect: boolean }>;
    inlineCorrectIndex: number | null;
  }

  const drafts: DraftQ[] = [];
  const headerLines: string[] = [];
  let current: DraftQ | null = null;

  const flushCurrent = () => {
    if (!current) return;
    if (current.text.trim() && current.options.length >= 2) {
      drafts.push(current);
    }
    current = null;
  };

  for (const line of expandedLines) {
    const inlineAnsMatch = line.match(inlineAnsRegex);
    if (inlineAnsMatch && current) {
      const idx = optionMarkerToIndex(inlineAnsMatch[1]);
      if (idx >= 0) current.inlineCorrectIndex = idx;
      continue;
    }

    const optMatch = line.match(optRegex);
    if (optMatch) {
      if (!current && headerLines.length > 0) {
        current = {
          qNum: null,
          text: headerLines.pop()!,
          options: [],
          inlineCorrectIndex: null,
        };
      }
      if (current) {
        const marker = optMatch[1] || optMatch[2] || optMatch[3] || optMatch[4] || '';
        let optText = (optMatch[5] || '').trim();
        const optIdx = optionMarkerToIndex(marker);
        const markedCorrect =
          /[✓✔✅]/.test(optText) ||
          /\(সঠিক\)|\(correct\)/i.test(optText) ||
          /^\*\s*/.test(optText) ||
          /\s*\*$/.test(optText);
        optText = optText
          .replace(/[✓✔✅]/g, '')
          .replace(/\(সঠিক\)|\(correct\)/gi, '')
          .replace(/^\*+|\*+$/g, '')
          .trim();

        if (optText) {
          current.options.push({
            index: optIdx >= 0 ? optIdx : current.options.length,
            text: optText,
            markedCorrect,
          });
        }
        continue;
      }
    }

    const qMatch = line.match(qStartRegex);
    if (qMatch) {
      const qNum = Number(toAsciiDigits(qMatch[1]));
      const qText = (qMatch[2] || '').trim();
      if (qText) {
        flushCurrent();
        current = {
          qNum: Number.isInteger(qNum) && qNum > 0 ? qNum : null,
          text: qText,
          options: [],
          inlineCorrectIndex: null,
        };
        continue;
      }
    }

    if (!current) {
      if (headerLines.length < 2) {
        headerLines.push(line);
      } else {
        current = {
          qNum: null,
          text: line,
          options: [],
          inlineCorrectIndex: null,
        };
      }
    } else if (current.options.length >= 2) {
      flushCurrent();
      current = {
        qNum: null,
        text: line,
        options: [],
        inlineCorrectIndex: null,
      };
    } else {
      current.text = `${current.text} ${line}`.trim();
    }
  }
  flushCurrent();

  if (drafts.length === 0) {
    return { suggestedTitle: '', suggestedSubject: '', questions: [] };
  }

  const parsedQuestions: ExamQuestionWithAnswer[] = drafts.map((d, idx) => {
    const markedOpt = d.options.findIndex((o) => o.markedCorrect);
    let correctIndex = 0;

    if (d.inlineCorrectIndex !== null && d.inlineCorrectIndex >= 0 && d.inlineCorrectIndex < d.options.length) {
      correctIndex = d.inlineCorrectIndex;
    } else if (markedOpt >= 0) {
      correctIndex = markedOpt;
    } else if (d.qNum !== null && answerMap.has(d.qNum)) {
      const mapped = answerMap.get(d.qNum)!;
      if (mapped >= 0 && mapped < d.options.length) {
        correctIndex = mapped;
      }
    } else if (answerMap.has(idx + 1)) {
      const mapped = answerMap.get(idx + 1)!;
      if (mapped >= 0 && mapped < d.options.length) {
        correctIndex = mapped;
      }
    }

    return {
      id: `q_${idx + 1}`,
      text: d.text,
      options: d.options.map((o) => o.text),
      correctIndex,
      explanation: '',
    };
  });

  const normalized = normalizeParsedQuestions(parsedQuestions);
  const suggestedTitle =
    headerLines.length > 0 && headerLines[0].length <= 120 ? headerLines[0] : '';

  return {
    suggestedTitle,
    suggestedSubject: '',
    questions: normalized,
  };
}

export function selectSpecialQuestionsLocally(
  pool: PooledQuestionItem[],
  count: number,
  difficultyMode: DifficultyMode
): ExamQuestionWithAnswer[] {
  if (!Array.isArray(pool) || pool.length === 0) return [];
  if (difficultyMode === 'random') {
    return selectRandomQuestionsFromPool(pool, count);
  }
  const safeCount = Math.min(pool.length, BLUEPRINT_LIMITS.MAX_QUESTIONS, Math.max(1, Math.floor(count || 1)));
  // Sort by stem+options length as a lightweight proxy when AI endpoint is unavailable offline
  const sorted = [...pool].sort((a, b) => {
    const lenA = a.text.length + a.options.join('').length;
    const lenB = b.text.length + b.options.join('').length;
    return lenA - lenB;
  });

  let picked: PooledQuestionItem[] = [];
  if (difficultyMode === 'easy') {
    picked = sorted.slice(0, safeCount);
  } else if (difficultyMode === 'hard') {
    picked = sorted.slice(-safeCount).reverse();
  } else if (difficultyMode === 'medium') {
    const start = Math.max(0, Math.floor((sorted.length - safeCount) / 2));
    picked = sorted.slice(start, start + safeCount);
  } else {
    // balanced: stride evenly across easy, medium, hard buckets
    const step = sorted.length / safeCount;
    for (let i = 0; i < safeCount; i++) {
      picked.push(sorted[Math.min(sorted.length - 1, Math.floor(i * step))]);
    }
  }

  return picked.map((item, idx) => ({
    id: `q_${idx + 1}`,
    text: item.text,
    options: [...item.options],
    ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
    correctIndex: item.correctIndex,
    explanation: item.explanation ? `${item.explanation} (${item.examTitle})` : item.examTitle,
  }));
}

export const SAMPLE_DEMO_FOLDERS: ExamFolderRecord[] = [
  {
    id: 'demo_folder_bangla',
    name: 'বাংলা প্রশ্নব্যাংক (নমুনা)',
    parentId: '',
    description: 'বাংলা ১ম ও ২য় পত্রের মডেল MCQ পরীক্ষাগুলো এখানে সাজানো আছে',
    status: 'active',
    createdBy: 'demo',
    isDemo: true,
  },
  {
    id: 'demo_folder_science',
    name: 'বিজ্ঞান ও সাধারণ জ্ঞান (নমুনা)',
    parentId: '',
    description: 'পদার্থবিজ্ঞান, রসায়ন ও সাধারণ জ্ঞানের অনুশীলন ফোল্ডার',
    status: 'active',
    createdBy: 'demo',
    isDemo: true,
  },
];

export const SAMPLE_DEMO_EXAM: ExamRecord = {
  id: 'demo_science_mcq_1',
  title: 'নমুনা বিজ্ঞান ও সাধারণ জ্ঞান পরীক্ষা',
  subject: 'General Science / বিজ্ঞান',
  folderId: 'demo_folder_science',
  description: 'ডেমো MCQ পরীক্ষা — নাম, ক্লাস ও রোল লিখে শুরু করে উত্তর ও মার্কস যাচাই করুন।',
  durationMinutes: 5,
  marksPerQuestion: 2,
  totalMarks: 6,
  questionCount: 3,
  resultMode: 'immediate',
  resultPublished: true,
  status: 'published',
  createdBy: 'demo',
  isDemo: true,
  questions: [
    {
      id: 'q_1',
      text: 'পানির রাসায়নিক সংকেত কী?',
      options: ['CO₂', 'H₂O', 'NaCl', 'O₂'],
    },
    {
      id: 'q_2',
      text: 'সৌরজগতের সবচেয়ে বড় গ্রহ কোনটি?',
      options: ['মঙ্গল', 'শনি', 'বৃহস্পতি', 'পৃথিবী'],
    },
    {
      id: 'q_3',
      text: 'আলো প্রতি সেকেন্ডে শূন্যস্থানে কত বেগে চলে?',
      options: ['৩ × ১০⁸ মিটার/সেকেন্ড', '৩ × ১০⁵ মিটার/সেকেন্ড', '৩৪০ মিটার/সেকেন্ড', '১৫০০ মিটার/সেকেন্ড'],
    },
  ],
  demoAnswerKey: [1, 2, 0],
  demoExplanations: [
    'পানি দুটি হাইড্রোজেন এবং একটি অক্সিজেন পরমাণু দিয়ে গঠিত (H₂O)।',
    'বৃহস্পতি (Jupiter) সৌরজগতের বৃহত্তম গ্রহ।',
    'শূন্যস্থানে আলোর বেগ প্রায় ৩ × ১০⁸ মিটার/সেকেন্ড।',
  ],
};

export const SAMPLE_DEMO_EXAM_BANK: ExamRecord[] = [
  SAMPLE_DEMO_EXAM,
  {
    id: 'demo_bangla_mcq_1',
    title: 'বাংলা সাহিত্য ও ব্যাকরণ — পর্ব ১',
    subject: 'বাংলা',
    folderId: 'demo_folder_bangla',
    description: 'রবীন্দ্রনাথ, কাজী নজরুল ও বাংলা ধ্বনিতত্ত্ব ভিত্তিক অনুশীলন।',
    durationMinutes: 5,
    marksPerQuestion: 1,
    totalMarks: 3,
    questionCount: 3,
    resultMode: 'immediate',
    resultPublished: true,
    status: 'published',
    createdBy: 'demo',
    isDemo: true,
    questions: [
      {
        id: 'q_1',
        text: 'বাংলা সাহিত্যের প্রথম সার্থক উপন্যাস কোনটি?',
        options: ['কপালকুণ্ডলা', 'দুর্গেশনন্দিনী', 'বিষাদ সিন্ধু', 'গীতাঞ্জলি'],
      },
      {
        id: 'q_2',
        text: 'বাংলা বর্ণমালায় মোট কয়টি স্বরবর্ণ আছে?',
        options: ['৯টি', '১১টি', '১২টি', '৩৯টি'],
      },
      {
        id: 'q_3',
        text: 'কাজী নজরুল ইসলামের প্রথম প্রকাশিত কবিতার নাম কী?',
        options: ['বিদ্রোহী', 'মুক্তি', 'বাঁধন-হারা', 'অগ্নিবীণা'],
      },
    ],
    demoAnswerKey: [1, 1, 1],
    demoExplanations: [
      'বঙ্কিমচন্দ্র চট্টোপাধ্যায়ের দুর্গেশনন্দিনী (১৮৬৫) বাংলা সাহিত্যের প্রথম সার্থক উপন্যাস।',
      'বাংলা বর্ণমালায় মোট ১১টি স্বরবর্ণ রয়েছে।',
      '১৯১৯ সালে বঙ্গীয় মুসলমান সাহিত্য পত্রিকায় কাজী নজরুল ইসলামের প্রথম কবিতা "মুক্তি" প্রকাশিত হয়।',
    ],
  },
  {
    id: 'demo_bangla_mcq_2',
    title: 'বাংলা ব্যাকরণ ও সমাস — পর্ব ২',
    subject: 'বাংলা',
    folderId: 'demo_folder_bangla',
    description: 'সন্ধি, সমাস ও কারক সংক্রান্ত নমুনা প্রশ্ন।',
    durationMinutes: 5,
    marksPerQuestion: 1,
    totalMarks: 3,
    questionCount: 3,
    resultMode: 'immediate',
    resultPublished: true,
    status: 'published',
    createdBy: 'demo',
    isDemo: true,
    questions: [
      {
        id: 'q_1',
        text: '"সিংহাসন" কোন সমাসের উদাহরণ?',
        options: ['দ্বন্দ্ব সমাস', 'মধ্যপদলোপী কর্মধারয়', 'বহুব্রীহি সমাস', 'অব্যয়ীভাব সমাস'],
      },
      {
        id: 'q_2',
        text: '"নাবিক" শব্দের সঠিক সন্ধি-বিচ্ছেদ কোনটি?',
        options: ['নৌ + ইক', 'না + বিক', 'নে + ইক', 'নৈ + ইক'],
      },
      {
        id: 'q_3',
        text: 'ক্রিয়াপদের সাথে নামপদের সম্পর্ককে কী বলে?',
        options: ['সমাস', 'প্রত্যয়', 'কারক', 'বিভক্তি'],
      },
    ],
    demoAnswerKey: [1, 0, 2],
    demoExplanations: [
      'সিংহ চিহ্নিত আসন = সিংহাসন (মধ্যপদলোপী কর্মধারয় সমাস)।',
      'স্বরসন্ধির নিয়মে নৌ + ইক = নাবিক।',
      'বাক্যস্থিত ক্রিয়াপদের সাথে নামপদের সম্পর্ককে কারক বলে।',
    ],
  },
];

export interface TopicChapterGroup {
  id: string;
  name: string;
  examIds: string[];
  questionCount: number;
  isDemo?: boolean;
}

export function calculateAutoQuizMinutes(questionCount: number): number {
  const safeCount = Math.floor(Number(questionCount) || 0);
  return Math.max(1, Math.min(BLUEPRINT_LIMITS.MAX_QUESTIONS, safeCount || 1));
}

export function getStudentOrganizableExams(
  exams: ExamRecord[],
  includeUnpublishedForAdmin = false
): ExamRecord[] {
  return exams.filter((ex) => {
    if (!Array.isArray(ex.questions) || ex.questions.length === 0) return false;
    if (ex.isDemo) return true;
    if (includeUnpublishedForAdmin) return true;
    return ex.status === 'published' && ex.resultPublished === true;
  });
}

export function collectTopicChapterGroups(
  folders: ExamFolderRecord[],
  playableExams: ExamRecord[],
  lang: 'bn' | 'en'
): TopicChapterGroup[] {
  const groups: TopicChapterGroup[] = [];
  const folderIdSet = new Set(folders.map((f) => f.id));

  for (const folder of folders) {
    const descendantIds = collectDescendantFolderIds(folder.id, folders);
    const matching = playableExams.filter((ex) => ex.folderId && descendantIds.has(ex.folderId));
    if (matching.length === 0) continue;
    groups.push({
      id: folder.id,
      name: folder.name,
      examIds: matching.map((e) => e.id),
      questionCount: matching.reduce((sum, e) => sum + e.questions.length, 0),
      isDemo: folder.isDemo,
    });
  }

  const rootExams = playableExams.filter((ex) => !ex.folderId || !folderIdSet.has(ex.folderId));
  if (rootExams.length > 0) {
    groups.push({
      id: '__ROOT__',
      name: lang === 'bn' ? 'অন্যান্য / মূল তালিকা' : 'Uncategorized / General',
      examIds: rootExams.map((e) => e.id),
      questionCount: rootExams.reduce((sum, e) => sum + e.questions.length, 0),
    });
  }

  return groups.sort((a, b) => Number(Boolean(a.isDemo)) - Number(Boolean(b.isDemo)));
}

export function buildStudentCustomExam(params: {
  pool: PooledQuestionItem[];
  requestedCount: number;
  selectedSources: ExamRecord[];
  lang: 'bn' | 'en';
  customTitle?: string;
  rng?: () => number;
}): ExamRecord | null {
  const { pool, requestedCount, selectedSources, lang, customTitle, rng } = params;
  const picked = selectRandomQuestionsFromPool(pool, requestedCount, rng);
  if (picked.length === 0) return null;

  const uniqueSubjects = Array.from(
    new Set(selectedSources.map((s) => (s.subject || '').trim()).filter(Boolean))
  );
  const subjectSummary =
    uniqueSubjects.length === 1
      ? uniqueSubjects[0]
      : uniqueSubjects.length > 1
        ? `${uniqueSubjects.slice(0, 2).join(' + ')}${uniqueSubjects.length > 2 ? ` (+${uniqueSubjects.length - 2})` : ''}`
        : lang === 'bn'
          ? 'মিক্সড টপিক'
          : 'Mixed Topics';

  const durationMinutes = calculateAutoQuizMinutes(picked.length);
  const defaultTitle =
    lang === 'bn'
      ? `কাস্টম র‍্যান্ডম কুইজ (${picked.length} প্রশ্ন · ${durationMinutes} মি.)`
      : `Custom Random Quiz (${picked.length} Qs · ${durationMinutes} min)`;

  return {
    id: createValidId('custom_quiz'),
    title: (customTitle || '').trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX) || defaultTitle,
    subject: subjectSummary.slice(0, BLUEPRINT_LIMITS.SUBJECT_MAX),
    description:
      lang === 'bn'
        ? `${selectedSources.length}টি সেট থেকে র‍্যান্ডমলি বাছাইকৃত ${picked.length}টি প্রশ্ন · প্রতি প্রশ্ন ১ মিনিট`
        : `${picked.length} randomized questions mixed from ${selectedSources.length} sets · 1 min per question`,
    durationMinutes,
    marksPerQuestion: 1,
    totalMarks: picked.length,
    questionCount: picked.length,
    resultMode: 'immediate',
    resultPublished: true,
    status: 'published',
    createdBy: 'student_custom',
    isCustomPractice: true,
    questions: picked.map((q) => ({
      id: q.id,
      text: q.text,
      options: [...q.options],
      ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}),
    })),
    demoAnswerKey: picked.map((q) => q.correctIndex),
    demoExplanations: picked.map((q) => q.explanation || ''),
  };
}
