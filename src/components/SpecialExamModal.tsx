import React, { useMemo, useState } from 'react';
import {
  AnswerKeyRecord,
  DifficultyMode,
  ExamFolderRecord,
  ExamQuestionWithAnswer,
  ExamRecord,
  ExamResultMode,
  ExamStatus,
  applyAiSelectedPoolIndices,
  buildQuestionPool,
  calculateTotalMarks,
  selectRandomQuestionsFromPool,
  selectSpecialQuestionsLocally,
} from '../utils/examHelper';
import { fetchAnswerKey, formatAppsScriptError, saveExamAndAnswerKey } from '../appsScriptExam';
import { QuestionEditorList } from './QuestionEditorList';
import {
  Folder,
  Layers,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';

interface SpecialExamModalProps {
  lang: 'bn' | 'en';
  exams: ExamRecord[];
  folders: ExamFolderRecord[];
  defaultFolderId?: string;
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onClose: () => void;
  onSaved: (examId: string) => void;
}

const DIFFICULTY_OPTIONS: Array<{
  mode: DifficultyMode;
  bnLabel: string;
  enLabel: string;
  bnDesc: string;
  enDesc: string;
}> = [
  {
    mode: 'balanced',
    bnLabel: 'AI স্মার্ট মিক্স',
    enLabel: 'AI Balanced',
    bnDesc: 'সহজ, মধ্যম ও কঠিন প্রশ্নের আদর্শ মডেল টেস্ট মিশ্রণ',
    enDesc: 'Balanced mix of easy, medium & hard questions',
  },
  {
    mode: 'easy',
    bnLabel: 'সহজ (Easy)',
    enLabel: 'Easy',
    bnDesc: 'মৌলিক ও সরাসরি উত্তরযোগ্য প্রশ্নগুলো বাছাই করবে',
    enDesc: 'Foundational, direct-recall questions',
  },
  {
    mode: 'medium',
    bnLabel: 'মধ্যম (Medium)',
    enLabel: 'Medium',
    bnDesc: 'ধারণা ও প্রয়োগভিত্তিক মধ্যম মানের প্রশ্ন',
    enDesc: 'Conceptual & moderate-difficulty questions',
  },
  {
    mode: 'hard',
    bnLabel: 'কঠিন (Hard)',
    enLabel: 'Hard',
    bnDesc: 'চ্যালেঞ্জিং, বিশ্লেষণধর্মী ও যাচাইমূলক প্রশ্ন',
    enDesc: 'Analytical & challenging questions',
  },
  {
    mode: 'random',
    bnLabel: 'র‍্যান্ডম (Random)',
    enLabel: 'Random Shuffle',
    bnDesc: 'তাৎক্ষণিক লটারির মতো র‍্যান্ডম প্রশ্ন সংগ্রহ (AI ছাড়াও কাজ করে)',
    enDesc: 'Instant Fisher-Yates shuffle across selected exams',
  },
];

export const SpecialExamModal: React.FC<SpecialExamModalProps> = ({
  lang,
  exams,
  folders,
  defaultFolderId = '',
  isAdminSignedIn,
  onRequestAdminSignIn,
  onClose,
  onSaved,
}) => {
  const isBn = lang === 'bn';
  const cloudFolders = useMemo(() => folders.filter((f) => !f.isDemo), [folders]);
  const initialCloudFolder = cloudFolders.some((f) => f.id === defaultFolderId) ? defaultFolderId : '';

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [folderId, setFolderId] = useState(initialCloudFolder);
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('20');
  const [marksPerQuestion, setMarksPerQuestion] = useState('1');
  const [resultMode, setResultMode] = useState<ExamResultMode>('immediate');
  const [status, setStatus] = useState<ExamStatus>('published');

  const [sourceFolderFilter, setSourceFolderFilter] = useState<string>('ALL');
  const [selectedExamIds, setSelectedExamIds] = useState<string[]>([]);
  const [targetCount, setTargetCount] = useState('5');
  const [difficultyMode, setDifficultyMode] = useState<DifficultyMode>('balanced');

  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [questions, setQuestions] = useState<ExamQuestionWithAnswer[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f) => map.set(f.id, f.name));
    return map;
  }, [folders]);

  const filteredSourceExams = useMemo(() => {
    if (sourceFolderFilter === 'ALL') return exams;
    if (sourceFolderFilter === 'ROOT') return exams.filter((e) => !e.folderId);
    return exams.filter((e) => e.folderId === sourceFolderFilter);
  }, [exams, sourceFolderFilter]);

  const selectedExams = useMemo(() => {
    const set = new Set(selectedExamIds);
    return exams.filter((e) => set.has(e.id));
  }, [exams, selectedExamIds]);

  const totalRawQuestionsSelected = useMemo(
    () => selectedExams.reduce((sum, ex) => sum + ex.questions.length, 0),
    [selectedExams]
  );

  const parsedMarksPerQ = Math.max(0.25, Number(marksPerQuestion) || 1);
  const totalMarks = calculateTotalMarks(questions.length, parsedMarksPerQ);

  function toggleExamSelection(examId: string) {
    setSelectedExamIds((prev) =>
      prev.includes(examId) ? prev.filter((id) => id !== examId) : [...prev, examId]
    );
  }

  function handleSelectAllVisible() {
    const visibleIds = filteredSourceExams.map((e) => e.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedExamIds.includes(id));
    if (allSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedExamIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedExamIds, ...visibleIds]);
      setSelectedExamIds(Array.from(merged));
    }
  }

  async function handleGenerateSpecial() {
    setGenerateError('');
    if (selectedExams.length === 0) {
      setGenerateError(
        isBn
          ? 'অন্তত ১টি পূর্বের পরীক্ষা সিলেক্ট করুন যেখান থেকে প্রশ্ন সংগ্রহ করা হবে।'
          : 'Please select at least 1 previous exam to pull questions from.'
      );
      return;
    }

    const hasCloudExams = selectedExams.some((ex) => !ex.isDemo && !ex.resultPublished);
    if (hasCloudExams && !isAdminSignedIn) {
      setGenerateError(
        isBn
          ? 'অপ্রকাশিত পরীক্ষার উত্তরমালা সংগ্রহ করতে অ্যাডমিন লগইন প্রয়োজন (অথবা নিচের নমুনা পরীক্ষাগুলো সিলেক্ট করে পরীক্ষা করতে পারেন)।'
          : 'Admin login is required to read unpublished answer keys (or select published/sample exams).'
      );
      return;
    }

    setGenerating(true);
    try {
      const keysByExamId: Record<string, AnswerKeyRecord> = {};
      const cloudSelected = selectedExams.filter((ex) => !ex.isDemo);
      if (cloudSelected.length > 0) {
        const fetched = await Promise.all(
          cloudSelected.map(async (ex) => {
            const key = await fetchAnswerKey(ex.id);
            return [ex.id, key] as const;
          })
        );
        for (const [id, key] of fetched) {
          if (key) keysByExamId[id] = key;
        }
      }

      const pool = buildQuestionPool(selectedExams, keysByExamId);
      if (pool.length === 0) {
        throw new Error(
          isBn
            ? 'সিলেক্ট করা পরীক্ষাগুলো থেকে বৈধ প্রশ্ন ও উত্তরমালা পাওয়া যায়নি।'
            : 'No valid questions with answer keys were found in the selected exams.'
        );
      }

      const requestedCount = Math.min(
        pool.length,
        200,
        Math.max(1, Math.floor(Number(targetCount) || 5))
      );

      if (!title.trim()) {
        const firstSubject = selectedExams[0]?.subject || '';
        setTitle(
          isBn
            ? `স্পেশাল মডেল টেস্ট (${firstSubject || selectedExams.length + 'টি পরীক্ষা থেকে'})`
            : `Special Model Exam (${firstSubject || selectedExams.length + ' sources'})`
        );
      }
      if (!subject.trim()) {
        const uniqueSubjects = Array.from(new Set(selectedExams.map((e) => e.subject).filter(Boolean)));
        setSubject(uniqueSubjects.slice(0, 2).join(' ও ') || 'Model Test');
      }

      if (difficultyMode === 'random') {
        const picked = selectRandomQuestionsFromPool(pool, requestedCount);
        setQuestions(picked);
        return;
      }

      const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
      const isNativeApk = Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
      const selectUrl = isNativeApk
        ? 'https://ais-pre-fp326khdjhelt725cf4nhz-375648212668.asia-southeast1.run.app/api/mcq/select-special'
        : '/api/mcq/select-special';

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller
        ? window.setTimeout(() => controller.abort(), isNativeApk ? 6000 : 45000)
        : null;

      try {
        const res = await fetch(selectUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            subject: subject.trim(),
            difficultyMode,
            targetCount: requestedCount,
            pool: pool.slice(0, 300).map((p) => ({
              poolIndex: p.poolIndex,
              examTitle: p.examTitle,
              question: p.text,
              options: p.options,
            })),
          }),
          signal: controller ? controller.signal : undefined,
        });
        const text = await res.text();
        const data = JSON.parse(text) as {
          ok?: boolean;
          error?: string;
          selections?: Array<{ poolIndex: number; difficulty?: string; reason?: string }>;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'AI question selection failed');
        }

        const mapped = applyAiSelectedPoolIndices(pool, data.selections || []);
        if (mapped.length > 0) {
          setQuestions(mapped);
          return;
        }
      } catch {
        // Fall through to deterministic local selection below
      } finally {
        if (timer !== null) window.clearTimeout(timer);
      }

      const fallbackPicked = selectSpecialQuestionsLocally(pool, requestedCount, difficultyMode);
      if (fallbackPicked.length === 0) {
        throw new Error(
          isBn
            ? 'পুল থেকে প্রশ্ন বাছাই করা যায়নি। আবার চেষ্টা করুন।'
            : 'Unable to select questions from the pool. Please try again.'
        );
      }
      setQuestions(fallbackPicked);
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'Question collection failed');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaveError('');

    const cleanTitle = title.trim();
    const cleanSubject = subject.trim();
    if (!cleanTitle || !cleanSubject) {
      setSaveError(isBn ? 'পরীক্ষার নাম এবং বিষয় লিখুন।' : 'Title and Subject are required.');
      return;
    }

    const validQuestions = questions
      .map((q) => {
        const trimmedPairs = q.options
          .map((o, oIdx) => ({ text: o.trim(), wasCorrect: oIdx === q.correctIndex }))
          .filter((item) => Boolean(item.text));
        const nextCorrectIdx = Math.max(
          0,
          trimmedPairs.findIndex((item) => item.wasCorrect)
        );
        const rawText = q.text.trim();
        const fallbackText =
          !rawText && q.imageUrl && trimmedPairs.length >= 2
            ? isBn
              ? 'নিচের চিত্রটি দেখুন:'
              : 'See the image below:'
            : rawText;
        return {
          ...q,
          text: fallbackText,
          options: trimmedPairs.map((item) => item.text),
          correctIndex: nextCorrectIdx,
        };
      })
      .filter((q) => q.text && q.options.length >= 2)
      .map((q, idx) => ({
        ...q,
        id: `q_${idx + 1}`,
      }));

    if (validQuestions.length === 0) {
      setSaveError(
        isBn
          ? 'প্রথমে "প্রশ্ন বাছাই করুন" বাটনে ক্লিক করে অন্তত ১টি প্রশ্ন সংগ্রহ করুন।'
          : 'Click "Collect Questions" first to select at least 1 MCQ question.'
      );
      return;
    }

    if (!isAdminSignedIn) {
      const signed = await onRequestAdminSignIn();
      if (!signed) return;
    }

    setSaving(true);
    try {
      const safeCloudFolderId = cloudFolders.some((f) => f.id === folderId) ? folderId : '';
      const id = await saveExamAndAnswerKey({
        title: cleanTitle,
        subject: cleanSubject,
        folderId: safeCloudFolderId,
        isSpecial: true,
        sourceExamIds: selectedExams.map((ex) => ex.id),
        description,
        durationMinutes: Number(durationMinutes) || 20,
        marksPerQuestion: parsedMarksPerQ,
        resultMode,
        status,
        questions: validQuestions,
      });
      onSaved(id);
    } catch (err) {
      setSaveError(formatAppsScriptError(err, lang));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="exam-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="special-exam-modal-title">
      <div className="exam-modal-shell" id="special-exam-modal">
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={20} style={{ color: 'var(--accent)' }} />
            <h2 id="special-exam-modal-title" className="sheet-title">
              {isBn ? 'স্পেশাল / মডেল এক্সাম তৈরি (AI প্রশ্ন সংগ্রহ)' : 'Special / Model Exam Generator'}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={isBn ? 'বন্ধ করুন' : 'Close'}>
            <X size={20} />
          </button>
        </div>

        <form className="exam-modal-body" onSubmit={handleSubmit}>
          {/* 1. Exam Details */}
          <div className="exam-form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="sp-title">
                {isBn ? 'স্পেশাল পরীক্ষার নাম *' : 'Model Exam Title *'}
              </label>
              <input
                id="sp-title"
                type="text"
                className="text-input"
                placeholder={isBn ? 'যেমন: বাংলা ফাইনাল মডেল টেস্ট ১' : 'e.g., Bangla Final Model Test'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sp-subject">
                {isBn ? 'বিষয় (Subject) *' : 'Subject *'}
              </label>
              <input
                id="sp-subject"
                type="text"
                className="text-input"
                placeholder={isBn ? 'যেমন: বাংলা' : 'e.g., Bangla / Science'}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sp-folder">
                {isBn ? 'কোন ফোল্ডারে সেভ হবে' : 'Save in Folder'}
              </label>
              <select
                id="sp-folder"
                className="text-input"
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
              >
                <option value="">{isBn ? 'মূল / ফোল্ডার ছাড়া' : 'Root (No Folder)'}</option>
                {cloudFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="exam-pair-row">
              <div className="field-group">
                <label className="field-label" htmlFor="sp-marks">
                  {isBn ? 'মার্ক/প্রশ্ন' : 'Marks/Q'}
                </label>
                <input
                  id="sp-marks"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="100"
                  className="text-input"
                  value={marksPerQuestion}
                  onChange={(e) => setMarksPerQuestion(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="sp-time">
                  {isBn ? 'সময় (মিনিট)' : 'Time (Min)'}
                </label>
                <input
                  id="sp-time"
                  type="number"
                  min="1"
                  max="600"
                  className="text-input"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="sp-desc">
              {isBn ? 'নির্দেশনা (ঐচ্ছিক)' : 'Instructions (Optional)'}
            </label>
            <input
              id="sp-desc"
              type="text"
              className="text-input"
              placeholder={isBn ? 'পূর্ববর্তী পরীক্ষাগুলো থেকে বাছাইকৃত বিশেষ মডেল টেস্ট...' : 'Special model test curated from previous exams...'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* 2. Source Exams Selector */}
          <div className="doc-editor-card">
            <div className="doc-editor-header">
              <div className="doc-editor-title">
                <Layers size={18} />
                <span>
                  {isBn
                    ? '১. পূর্বের কোন পরীক্ষাগুলো থেকে প্রশ্ন নিবেন?'
                    : '1. Select Source Exams'}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleSelectAllVisible}
              >
                {filteredSourceExams.length > 0 && filteredSourceExams.every((e) => selectedExamIds.includes(e.id))
                  ? isBn
                    ? 'সিলেকশন বাতিল'
                    : 'Unselect All'
                  : isBn
                    ? 'সবগুলো সিলেক্ট'
                    : 'Select All'}
              </button>
            </div>

            {folders.length > 0 && (
              <div className="filter-chips-row" role="tablist" aria-label={isBn ? 'ফোল্ডার ফিল্টার' : 'Folder filter'}>
                <button
                  type="button"
                  className={`filter-chip ${sourceFolderFilter === 'ALL' ? 'active' : ''}`}
                  onClick={() => setSourceFolderFilter('ALL')}
                >
                  {isBn ? `সব (${exams.length})` : `All (${exams.length})`}
                </button>
                {folders.map((f) => {
                  const count = exams.filter((e) => e.folderId === f.id).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`filter-chip ${sourceFolderFilter === f.id ? 'active' : ''}`}
                      onClick={() => setSourceFolderFilter(f.id)}
                    >
                      <Folder size={13} />
                      <span>{f.name} ({count})</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="special-exam-source-list">
              {filteredSourceExams.length === 0 ? (
                <div className="empty-questions-box">
                  {isBn ? 'এই ফোল্ডারে কোনো উৎস পরীক্ষা পাওয়া যায়নি।' : 'No source exams in this filter.'}
                </div>
              ) : (
                filteredSourceExams.map((ex) => {
                  const checked = selectedExamIds.includes(ex.id);
                  const fName = ex.folderId ? folderNameById.get(ex.folderId) : '';
                  return (
                    <label
                      key={ex.id}
                      className={`special-exam-source-item ${checked ? 'selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleExamSelection(ex.id)}
                      />
                      <div className="special-source-info">
                        <div className="special-source-title">
                          {ex.title}
                          {ex.isDemo && (
                            <span className="exam-badge-demo">{isBn ? 'নমুনা' : 'Sample'}</span>
                          )}
                        </div>
                        <div className="special-source-meta tabular-text">
                          <span>{ex.subject}</span>
                          <span>· {ex.questions.length} {isBn ? 'প্রশ্ন' : 'Qs'}</span>
                          {fName && <span>· {fName}</span>}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="special-pool-summary tabular-text">
              {isBn
                ? `সিলেক্ট করা হয়েছে: ${selectedExams.length}টি পরীক্ষা · মোট ${totalRawQuestionsSelected}টি প্রশ্ন`
                : `Selected: ${selectedExams.length} exams · ${totalRawQuestionsSelected} questions available`}
            </div>
          </div>

          {/* 3. Question Count & Difficulty Selection */}
          <div className="doc-editor-card">
            <div className="doc-editor-header">
              <div className="doc-editor-title">
                <Sparkles size={18} />
                <span>
                  {isBn
                    ? '২. কতটি প্রশ্ন নিবেন এবং কোন মানের (Difficulty)?'
                    : '2. Target Count & Difficulty Mode'}
                </span>
              </div>
            </div>

            <div className="special-count-row">
              <div className="field-group" style={{ minWidth: 140 }}>
                <label className="field-label" htmlFor="sp-count">
                  {isBn ? 'প্রশ্নের সংখ্যা *' : 'Number of Questions *'}
                </label>
                <input
                  id="sp-count"
                  type="number"
                  min="1"
                  max={Math.max(1, Math.min(200, totalRawQuestionsSelected || 200))}
                  className="text-input tabular-text"
                  value={targetCount}
                  onChange={(e) => setTargetCount(e.target.value)}
                />
              </div>
              <div className="quick-count-chips">
                {[4, 10, 20, 30].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`filter-chip ${Number(targetCount) === num ? 'active' : ''}`}
                    onClick={() => setTargetCount(String(Math.min(num, Math.max(num, totalRawQuestionsSelected))))}
                  >
                    {num} {isBn ? 'টি' : 'Qs'}
                  </button>
                ))}
                {totalRawQuestionsSelected > 0 && (
                  <button
                    type="button"
                    className={`filter-chip ${Number(targetCount) === totalRawQuestionsSelected ? 'active' : ''}`}
                    onClick={() => setTargetCount(String(Math.min(200, totalRawQuestionsSelected)))}
                  >
                    {isBn ? `সবগুলো (${Math.min(200, totalRawQuestionsSelected)})` : `All (${Math.min(200, totalRawQuestionsSelected)})`}
                  </button>
                )}
              </div>
            </div>

            <div className="difficulty-pills-grid">
              {DIFFICULTY_OPTIONS.map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  className={`exam-mode-card ${difficultyMode === opt.mode ? 'active' : ''}`}
                  data-difficulty-mode={opt.mode}
                  onClick={() => setDifficultyMode(opt.mode)}
                >
                  <div className="exam-mode-title">
                    {isBn ? opt.bnLabel : opt.enLabel}
                  </div>
                  <div className="exam-mode-sub">
                    {isBn ? opt.bnDesc : opt.enDesc}
                  </div>
                </button>
              ))}
            </div>

            {generateError && <div className="field-error" style={{ marginTop: 10 }}>{generateError}</div>}

            <div className="doc-editor-footer">
              <span className="muted-text" style={{ fontSize: 12 }}>
                {difficultyMode === 'random'
                  ? isBn
                    ? 'পূর্বের সঠিক উত্তরমালা অক্ষুণ্ণ রেখে দ্রুত র‍্যান্ডম বাছাই করবে।'
                    : 'Instantly shuffles questions while preserving verified answer keys.'
                  : isBn
                    ? 'AI প্রশ্নের মান যাচাই করে সেরা প্রশ্ন বেছে দিবে এবং মূল উত্তর ঠিক রাখবে।'
                    : 'AI picks questions matching your difficulty level while keeping verified answer keys.'}
              </span>
              <button
                type="button"
                id="btn-generate-special-questions"
                className="btn btn-primary"
                disabled={generating}
                onClick={handleGenerateSpecial}
              >
                {difficultyMode === 'random' ? <Shuffle size={16} /> : <Sparkles size={16} />}
                <span>
                  {generating
                    ? isBn
                      ? 'প্রশ্ন বাছাই হচ্ছে...'
                      : 'Selecting Questions...'
                    : isBn
                      ? 'প্রশ্ন বাছাই করুন'
                      : 'Collect Questions'}
                </span>
              </button>
            </div>
          </div>

          {/* 4. Result Publishing Mode */}
          <div className="field-group">
            <span className="field-label">
              {isBn ? 'ফলাফল প্রকাশের ধরন' : 'Result Publishing Mode'}
            </span>
            <div className="exam-mode-grid">
              <button
                type="button"
                className={`exam-mode-card ${resultMode === 'immediate' ? 'active' : ''}`}
                onClick={() => setResultMode('immediate')}
              >
                <div className="exam-mode-title">
                  {isBn ? 'সাথে সাথেই ফলাফল দেখাবে' : 'Publish Immediately'}
                </div>
                <div className="exam-mode-sub">
                  {isBn ? 'জমা দেওয়ার পরপরই শিক্ষার্থী নম্বর দেখবে।' : 'Immediate score & answer review.'}
                </div>
              </button>
              <button
                type="button"
                className={`exam-mode-card ${resultMode === 'delayed' ? 'active' : ''}`}
                onClick={() => setResultMode('delayed')}
              >
                <div className="exam-mode-title">
                  {isBn ? 'পরে একসাথে পাবলিশ করবো' : 'Publish Later'}
                </div>
                <div className="exam-mode-sub">
                  {isBn ? 'অ্যাডমিন পরে এক ক্লিকে রেজাল্ট প্রকাশ করবেন।' : 'Hold results until admin publishes.'}
                </div>
              </button>
            </div>
          </div>

          {/* 5. Collected Questions Preview & Edit */}
          <QuestionEditorList
            lang={lang}
            questions={questions}
            onChange={setQuestions}
            sectionTitle={
              isBn
                ? `সংগৃহীত প্রশ্ন তালিকা (${questions.length}টি)`
                : `Collected Questions (${questions.length})`
            }
            subtitleText={
              isBn
                ? `মোট মার্কস: ${totalMarks} · সময়: ${durationMinutes || 0} মিনিট`
                : `Total Marks: ${totalMarks} · Duration: ${durationMinutes || 0} min`
            }
            addButtonLabel={isBn ? 'প্রশ্ন যোগ করুন' : 'Add Manual'}
            emptyText={
              isBn
                ? 'উপরে পূর্বের পরীক্ষা সিলেক্ট করে "প্রশ্ন বাছাই করুন" বাটনে ক্লিক করুন — বাছাই করা প্রশ্ন এখানে দেখা যাবে।'
                : 'Select previous exams above and click "Collect Questions" to preview your Model Exam.'
            }
          />

          <div className="exam-status-row">
            <label className="field-label" htmlFor="sp-status">
              {isBn ? 'পরীক্ষার স্ট্যাটাস:' : 'Exam Status:'}
            </label>
            <select
              id="sp-status"
              className="sort-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as ExamStatus)}
            >
              <option value="published">{isBn ? 'প্রকাশিত (শিক্ষার্থীরা দিতে পারবে)' : 'Published (Live)'}</option>
              <option value="draft">{isBn ? 'ড্রাফট (লুকানো থাকবে)' : 'Draft (Hidden)'}</option>
              <option value="closed">{isBn ? 'বন্ধ' : 'Closed'}</option>
            </select>
          </div>

          {saveError && <div className="field-error">{saveError}</div>}

          <div className="btn-row" style={{ marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button type="submit" id="btn-save-special-exam" className="btn btn-primary" disabled={saving}>
              {saving
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : !isAdminSignedIn
                  ? isBn
                    ? 'অ্যাডমিন লগইন ও সেভ করুন'
                    : 'Sign in Admin & Save'
                  : isBn
                    ? 'স্পেশাল পরীক্ষা সেভ করুন'
                    : 'Save Special Exam'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
