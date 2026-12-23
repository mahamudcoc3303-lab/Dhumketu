import React, { useMemo, useState } from 'react';
import {
  AnswerKeyRecord,
  ExamFolderRecord,
  ExamRecord,
  buildQuestionPool,
  buildStudentCustomExam,
  calculateAutoQuizMinutes,
  collectTopicChapterGroups,
  getStudentOrganizableExams,
} from '../utils/examHelper';
import { fetchAnswerKey, formatAppsScriptError } from '../appsScriptExam';
import { Clock, Folder, Layers, Play, Search, Shuffle, X } from 'lucide-react';

interface StudentQuizOrganizerModalProps {
  lang: 'bn' | 'en';
  exams: ExamRecord[];
  folders: ExamFolderRecord[];
  defaultFolderId?: string;
  isAdminSignedIn: boolean;
  onClose: () => void;
  onStartQuiz: (customExam: ExamRecord, poolSources: ExamRecord[], requestedCount: number) => void;
}

const PRESET_COUNTS = [10, 20, 30] as const;

export const StudentQuizOrganizerModal: React.FC<StudentQuizOrganizerModalProps> = ({
  lang,
  exams,
  folders,
  defaultFolderId = '',
  isAdminSignedIn,
  onClose,
  onStartQuiz,
}) => {
  const isBn = lang === 'bn';

  const playableExams = useMemo(
    () => getStudentOrganizableExams(exams, isAdminSignedIn),
    [exams, isAdminSignedIn]
  );

  const topicGroups = useMemo(
    () => collectTopicChapterGroups(folders, playableExams, lang),
    [folders, playableExams, lang]
  );

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    folders.forEach((f) => map.set(f.id, f.name));
    return map;
  }, [folders]);

  const initialSelectedIds = useMemo(() => {
    if (defaultFolderId) {
      const grp = topicGroups.find((g) => g.id === defaultFolderId);
      if (grp && grp.examIds.length > 0) return grp.examIds;
    }
    const cloudFirst = playableExams.filter((e) => !e.isDemo);
    if (cloudFirst.length > 0) return [cloudFirst[0].id];
    return playableExams.slice(0, 2).map((e) => e.id);
  }, [defaultFolderId, topicGroups, playableExams]);

  const [selectedExamIds, setSelectedExamIds] = useState<string[]>(initialSelectedIds);
  const [activeChapterFilter, setActiveChapterFilter] = useState<string>('ALL');
  const [sourceSearch, setSourceSearch] = useState('');
  const [quizAmountInput, setQuizAmountInput] = useState('10');
  const [customTitle, setCustomTitle] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredExams = useMemo(() => {
    let base = playableExams;
    if (activeChapterFilter !== 'ALL') {
      const grp = topicGroups.find((g) => g.id === activeChapterFilter);
      const idSet = new Set(grp ? grp.examIds : []);
      base = base.filter((ex) => idSet.has(ex.id));
    }
    const q = sourceSearch.trim().toLowerCase();
    if (q) {
      base = base.filter((ex) => {
        const fName = ex.folderId ? folderNameById.get(ex.folderId) || '' : '';
        return `${ex.title} ${ex.subject} ${fName}`.toLowerCase().includes(q);
      });
    }
    return [...base].sort((a, b) => Number(Boolean(a.isDemo)) - Number(Boolean(b.isDemo)));
  }, [playableExams, activeChapterFilter, topicGroups, sourceSearch, folderNameById]);

  const selectedExams = useMemo(() => {
    const set = new Set(selectedExamIds);
    return playableExams.filter((ex) => set.has(ex.id));
  }, [playableExams, selectedExamIds]);

  const totalAvailableInSelection = useMemo(
    () => selectedExams.reduce((sum, ex) => sum + ex.questions.length, 0),
    [selectedExams]
  );

  const parsedRequested = Math.max(1, Math.min(200, Math.floor(Number(quizAmountInput) || 10)));
  const effectiveQuizCount =
    totalAvailableInSelection > 0 ? Math.min(totalAvailableInSelection, parsedRequested) : parsedRequested;
  const autoDurationMinutes = calculateAutoQuizMinutes(effectiveQuizCount);

  function toggleExam(examId: string) {
    setErrorMsg('');
    setSelectedExamIds((prev) =>
      prev.includes(examId) ? prev.filter((id) => id !== examId) : [...prev, examId]
    );
  }

  function toggleTopicChapter(examIds: string[]) {
    setErrorMsg('');
    const allSelected = examIds.length > 0 && examIds.every((id) => selectedExamIds.includes(id));
    if (allSelected) {
      const rmSet = new Set(examIds);
      setSelectedExamIds((prev) => prev.filter((id) => !rmSet.has(id)));
    } else {
      setSelectedExamIds((prev) => Array.from(new Set([...prev, ...examIds])));
    }
  }

  function handleSelectAllVisible() {
    setErrorMsg('');
    const visibleIds = filteredExams.map((e) => e.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedExamIds.includes(id));
    if (allSelected) {
      const rmSet = new Set(visibleIds);
      setSelectedExamIds((prev) => prev.filter((id) => !rmSet.has(id)));
    } else {
      setSelectedExamIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  async function handleBuildAndStart(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (selectedExams.length === 0) {
      setErrorMsg(
        isBn
          ? 'অন্তত ১টি অধ্যায়/টপিক বা আপলোড করা প্রশ্ন সেট নির্বাচন করুন।'
          : 'Please select at least 1 topic/chapter or uploaded question set.'
      );
      return;
    }

    const rawCount = Math.floor(Number(quizAmountInput) || 0);
    if (!Number.isFinite(rawCount) || rawCount < 1) {
      setErrorMsg(
        isBn ? 'কুইজের প্রশ্নের সংখ্যা কমপক্ষে ১ দিন।' : 'Please enter at least 1 question.'
      );
      return;
    }

    setGenerating(true);
    try {
      const keysByExamId: Record<string, AnswerKeyRecord> = {};
      const cloudSources = selectedExams.filter((ex) => !ex.isDemo);
      if (cloudSources.length > 0) {
        const settled = await Promise.allSettled(
          cloudSources.map(async (ex) => {
            const key = await fetchAnswerKey(ex.id);
            return [ex.id, key] as const;
          })
        );
        for (const item of settled) {
          if (item.status === 'fulfilled' && item.value[1]) {
            keysByExamId[item.value[0]] = item.value[1];
          }
        }
      }

      const pool = buildQuestionPool(selectedExams, keysByExamId);
      if (pool.length === 0) {
        throw new Error(
          isBn
            ? 'নির্বাচিত পরীক্ষাগুলোর উত্তরমালা পাওয়া যায়নি। ফলাফল প্রকাশিত আছে এমন পরীক্ষা নির্বাচন করুন।'
            : 'No playable questions with published answer keys were found in the selected exams.'
        );
      }

      const customExam = buildStudentCustomExam({
        pool,
        requestedCount: rawCount,
        selectedSources: selectedExams,
        lang,
        customTitle,
      });

      if (!customExam) {
        throw new Error(
          isBn ? 'কুইজ তৈরি করা যায়নি। আবার চেষ্টা করুন।' : 'Unable to generate custom quiz.'
        );
      }

      onStartQuiz(customExam, selectedExams, rawCount);
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div
      className="exam-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-quiz-organizer-title"
    >
      <div className="exam-modal-shell" id="student-quiz-organizer-modal">
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Shuffle size={20} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <h2 id="student-quiz-organizer-title" className="sheet-title">
              {isBn ? 'নিজের মতো কুইজ সাজান (Random Quiz)' : 'Organize Custom Random Quiz'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
          >
            <X size={20} />
          </button>
        </div>

        <form className="exam-modal-body" onSubmit={handleBuildAndStart}>
          {/* 1. Pick Topics / Chapters to Mix */}
          <div className="doc-editor-card">
            <div className="doc-editor-header">
              <div className="doc-editor-title">
                <Folder size={17} />
                <span>
                  {isBn
                    ? '১. টপিক / অধ্যায় বাছাই করুন (একাধিক মিক্স করা যাবে)'
                    : '1. Select Topics / Chapters (Mix Multiple)'}
                </span>
              </div>
              {topicGroups.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const allIds = playableExams.map((e) => e.id);
                    const allChecked =
                      allIds.length > 0 && allIds.every((id) => selectedExamIds.includes(id));
                    setSelectedExamIds(allChecked ? [] : allIds);
                  }}
                >
                  {playableExams.length > 0 &&
                  playableExams.every((e) => selectedExamIds.includes(e.id))
                    ? isBn
                      ? 'সব বাতিল'
                      : 'Clear All'
                    : isBn
                      ? 'সব অধ্যায় নিন'
                      : 'Select All'}
                </button>
              )}
            </div>

            {topicGroups.length === 0 ? (
              <div className="empty-questions-box">
                {isBn
                  ? 'এখনো কোনো প্রকাশিত প্রশ্ন ব্যাংক পাওয়া যায়নি।'
                  : 'No published question sets are available yet.'}
              </div>
            ) : (
              <div className="student-topic-grid">
                {topicGroups.map((grp) => {
                  const selectedInGrp = grp.examIds.filter((id) =>
                    selectedExamIds.includes(id)
                  ).length;
                  const allIn = selectedInGrp > 0 && selectedInGrp === grp.examIds.length;
                  const partial = selectedInGrp > 0 && selectedInGrp < grp.examIds.length;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      className={`exam-mode-card ${allIn ? 'active' : ''}`}
                      onClick={() => toggleTopicChapter(grp.examIds)}
                    >
                      <div className="exam-mode-title" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span>{grp.name}</span>
                        {partial && (
                          <span className="tabular-text" style={{ color: 'var(--accent)', fontSize: 11 }}>
                            {selectedInGrp}/{grp.examIds.length}
                          </span>
                        )}
                      </div>
                      <div className="exam-mode-sub tabular-text">
                        {grp.examIds.length} {isBn ? 'টি সেট' : 'sets'} · {grp.questionCount}{' '}
                        {isBn ? 'প্রশ্ন' : 'Qs'}
                        {grp.isDemo ? ` · ${isBn ? 'নমুনা' : 'Sample'}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Mix Specific Uploaded Question Sets */}
          <div className="doc-editor-card">
            <div className="doc-editor-header">
              <div className="doc-editor-title">
                <Layers size={17} />
                <span>
                  {isBn
                    ? '২. আপলোড করা প্রশ্ন সেট মিক্স করুন'
                    : '2. Mix Uploaded Question Sets'}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleSelectAllVisible}
              >
                {filteredExams.length > 0 &&
                filteredExams.every((e) => selectedExamIds.includes(e.id))
                  ? isBn
                    ? 'তালিকা বাতিল'
                    : 'Unselect List'
                  : isBn
                    ? 'তালিকার সব নিন'
                    : 'Select List'}
              </button>
            </div>

            {topicGroups.length > 1 && (
              <div className="filter-chips-row" role="tablist" aria-label={isBn ? 'ফিল্টার' : 'Filter'}>
                <button
                  type="button"
                  className={`filter-chip ${activeChapterFilter === 'ALL' ? 'active' : ''}`}
                  onClick={() => setActiveChapterFilter('ALL')}
                >
                  {isBn ? `সব (${playableExams.length})` : `All (${playableExams.length})`}
                </button>
                {topicGroups.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    className={`filter-chip ${activeChapterFilter === grp.id ? 'active' : ''}`}
                    onClick={() => setActiveChapterFilter(grp.id)}
                  >
                    {grp.name}
                  </button>
                ))}
              </div>
            )}

            <div className="exam-search-row" style={{ marginBottom: 10 }}>
              <Search size={15} className="exam-search-icon" />
              <input
                type="search"
                className="exam-search-input"
                placeholder={
                  isBn ? 'টপিক বা প্রশ্ন সেটের নাম দিয়ে খুঁজুন...' : 'Filter by topic or exam title...'
                }
                value={sourceSearch}
                onChange={(e) => setSourceSearch(e.target.value)}
              />
            </div>

            <div className="special-exam-source-list">
              {filteredExams.length === 0 ? (
                <div className="empty-questions-box">
                  {isBn ? 'কোনো প্রশ্ন সেট মেলেনি।' : 'No matching question sets found.'}
                </div>
              ) : (
                filteredExams.map((ex) => {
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
                        onChange={() => toggleExam(ex.id)}
                      />
                      <div className="special-source-info">
                        <div className="special-source-title">
                          <span>{ex.title}</span>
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
                ? `নির্বাচিত: ${selectedExams.length}টি সেট · মোট ${totalAvailableInSelection}টি প্রশ্ন পুলে আছে`
                : `Selected: ${selectedExams.length} sets · ${totalAvailableInSelection} total questions in pool`}
            </div>
          </div>

          {/* 3. Quiz Amount (10 / 20 / 30 or write any number) & Auto Timer */}
          <div className="doc-editor-card">
            <div className="doc-editor-header">
              <div className="doc-editor-title">
                <Clock size={17} />
                <span>
                  {isBn
                    ? '৩. প্রশ্নের সংখ্যা নির্ধারণ করুন (অটো ১ প্রশ্ন = ১ মিনিট)'
                    : '3. Set Quiz Amount (Auto: 1 Question = 1 Minute)'}
                </span>
              </div>
            </div>

            <div className="special-count-row">
              <div className="field-group" style={{ minWidth: 150, flex: '0 1 180px' }}>
                <label className="field-label" htmlFor="sqo-count">
                  {isBn ? 'প্রশ্নের সংখ্যা লিখুন *' : 'Write Quiz Amount *'}
                </label>
                <input
                  id="sqo-count"
                  type="number"
                  min="1"
                  max="200"
                  className="text-input tabular-text"
                  value={quizAmountInput}
                  onChange={(e) => setQuizAmountInput(e.target.value)}
                />
              </div>

              <div className="quick-count-chips">
                {PRESET_COUNTS.map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`filter-chip ${Number(quizAmountInput) === num ? 'active' : ''}`}
                    style={{ minHeight: 42, padding: '6px 14px' }}
                    onClick={() => setQuizAmountInput(String(num))}
                  >
                    {num} {isBn ? 'টি' : 'Qs'}
                  </button>
                ))}
                {totalAvailableInSelection > 0 && (
                  <button
                    type="button"
                    className={`filter-chip ${
                      Number(quizAmountInput) === Math.min(200, totalAvailableInSelection) ? 'active' : ''
                    }`}
                    style={{ minHeight: 42, padding: '6px 14px' }}
                    onClick={() => setQuizAmountInput(String(Math.min(200, totalAvailableInSelection)))}
                  >
                    {isBn
                      ? `সব (${Math.min(200, totalAvailableInSelection)})`
                      : `All (${Math.min(200, totalAvailableInSelection)})`}
                  </button>
                )}
              </div>
            </div>

            {totalAvailableInSelection > 0 && parsedRequested > totalAvailableInSelection && (
              <div className="muted-text tabular-text" style={{ fontSize: 12, marginBottom: 8 }}>
                {isBn
                  ? `নির্বাচিত সেটগুলোতে মোট ${totalAvailableInSelection}টি প্রশ্ন আছে, তাই ${totalAvailableInSelection}টি র‍্যান্ডম প্রশ্ন নেওয়া হবে।`
                  : `Selected sets contain ${totalAvailableInSelection} questions total, so all ${totalAvailableInSelection} will be randomized.`}
              </div>
            )}

            <div className="field-group" style={{ marginBottom: 10 }}>
              <label className="field-label" htmlFor="sqo-title">
                {isBn ? 'কুইজের নাম (ঐচ্ছিক)' : 'Quiz Title (Optional)'}
              </label>
              <input
                id="sqo-title"
                type="text"
                className="text-input"
                placeholder={
                  isBn
                    ? `যেমন: আমার রিভিশন টেস্ট (${effectiveQuizCount}টি প্রশ্ন)`
                    : `e.g., My Revision Test (${effectiveQuizCount} Qs)`
                }
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
              />
            </div>

            <div className="exam-summary-banner" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div className="exam-summary-item">
                <span className="muted-text">{isBn ? 'র‍্যান্ডম প্রশ্ন' : 'Random Qs'}</span>
                <strong className="tabular-text">{effectiveQuizCount}</strong>
              </div>
              <div className="exam-summary-item">
                <span className="muted-text">{isBn ? 'স্বয়ংক্রিয় সময়' : 'Auto Timer'}</span>
                <strong className="tabular-text" style={{ color: 'var(--accent)' }}>
                  {autoDurationMinutes} {isBn ? 'মিনিট' : 'min'}
                </strong>
              </div>
              <div className="exam-summary-item">
                <span className="muted-text">{isBn ? 'মোট মার্কস' : 'Total Marks'}</span>
                <strong className="tabular-text">{effectiveQuizCount}</strong>
              </div>
            </div>
          </div>

          {errorMsg && <div className="field-error">{errorMsg}</div>}

          <div className="btn-row" style={{ marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              id="btn-start-custom-quiz"
              className="btn btn-primary"
              disabled={generating || selectedExams.length === 0}
            >
              <Play size={16} />
              <span>
                {generating
                  ? isBn
                    ? 'প্রশ্ন মিক্স হচ্ছে...'
                    : 'Mixing Questions...'
                  : isBn
                    ? `র‍্যান্ডম কুইজ শুরু করুন (${effectiveQuizCount} মি.)`
                    : `Start Random Quiz (${effectiveQuizCount} min)`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
