import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AnswerKeyRecord,
  ExamFolderRecord,
  ExamRecord,
  ExamSubmissionRecord,
  SAMPLE_DEMO_EXAM_BANK,
  SAMPLE_DEMO_FOLDERS,
  buildFolderBreadcrumbs,
  buildQuestionPool,
  buildStudentCustomExam,
  canStudentViewResult,
  countExamsInFolderTree,
  filterExamsForView,
} from '../utils/examHelper';
import {
  AppsScriptAdminUser,
  deleteExamAndKey,
  deleteExamFolder,
  fetchAnswerKey,
  fetchExamData,
  formatAppsScriptError,
  getAppsScriptApiUrl,
  isExamBackendConfigured,
  loadLocalSubmissionsMap,
  refreshLocalSubmissionsBatch,
  requestAdminLoginSheet,
  setExamAppsScriptApiUrl,
  signOutAppsScriptAdmin,
  subscribeAppsScriptAuth,
  testExamBackendConnection,
} from '../appsScriptExam';
import { AdminResultsModal } from './AdminResultsModal';
import { ErrorBoundary } from './ErrorBoundary';
import { ExamCreatorModal } from './ExamCreatorModal';
import { ExamFolderModal } from './ExamFolderModal';
import { SpecialExamModal } from './SpecialExamModal';
import { StudentExamRunner } from './StudentExamRunner';
import { StudentQuizOrganizerModal } from './StudentQuizOrganizerModal';
import {
  BookOpen,
  ChevronRight,
  Clock,
  ClipboardCheck,
  Edit3,
  Eye,
  Folder,
  FolderPlus,
  Home,
  Link2,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';

function readInitialLang(): 'bn' | 'en' {
  try {
    return localStorage.getItem('libLang') === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export const ExamsTab: React.FC = () => {
  const [lang, setLang] = useState<'bn' | 'en'>(readInitialLang);
  const [user, setUser] = useState<AppsScriptAdminUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [folders, setFolders] = useState<ExamFolderRecord[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [examConfigured, setExamConfigured] = useState<boolean>(isExamBackendConfigured);
  const [serverConfigOpen, setServerConfigOpen] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState<string>(getAppsScriptApiUrl);
  const [savingServerUrl, setSavingServerUrl] = useState(false);
  const [serverUrlMsg, setServerUrlMsg] = useState('');

  const [myLatestSubmissions, setMyLatestSubmissions] = useState<Record<string, ExamSubmissionRecord>>({});
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamRecord | null>(null);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<ExamFolderRecord | null>(null);
  const [specialModalOpen, setSpecialModalOpen] = useState(false);
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [lastCustomConfig, setLastCustomConfig] = useState<{
    sources: ExamRecord[];
    count: number;
  } | null>(null);
  const [runningExam, setRunningExam] = useState<{
    exam: ExamRecord;
    submission?: ExamSubmissionRecord | null;
  } | null>(null);
  const [resultsModalExam, setResultsModalExam] = useState<ExamRecord | null>(null);

  const isBn = lang === 'bn';

  useEffect(() => {
    const onStateChange = (evt: Event) => {
      const detail = (evt as CustomEvent<{ lang?: 'bn' | 'en' }>).detail;
      if (detail?.lang === 'bn' || detail?.lang === 'en') {
        setLang(detail.lang);
      } else {
        setLang(readInitialLang());
      }
    };
    const onOpenCreator = () => {
      setEditingExam(null);
      setCreatorOpen(true);
    };
    const onOpenFolder = () => {
      setEditingFolder(null);
      setFolderModalOpen(true);
    };
    const onOpenSpecial = () => {
      setSpecialModalOpen(true);
    };
    const onExamUrlChange = () => {
      setExamConfigured(isExamBackendConfigured());
      setServerUrlInput(getAppsScriptApiUrl());
    };
    window.addEventListener('lib:statechange', onStateChange);
    window.addEventListener('lib:open-exam-creator', onOpenCreator);
    window.addEventListener('lib:open-exam-folder', onOpenFolder);
    window.addEventListener('lib:open-special-exam', onOpenSpecial);
    window.addEventListener('lib:exam-url-change', onExamUrlChange);
    return () => {
      window.removeEventListener('lib:statechange', onStateChange);
      window.removeEventListener('lib:open-exam-creator', onOpenCreator);
      window.removeEventListener('lib:open-exam-folder', onOpenFolder);
      window.removeEventListener('lib:open-special-exam', onOpenSpecial);
      window.removeEventListener('lib:exam-url-change', onExamUrlChange);
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeAppsScriptAuth((authState) => {
      setUser(authState.user);
      setIsAdmin(authState.isAdmin);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadAllData = useCallback(async () => {
    const configured = isExamBackendConfigured();
    setExamConfigured(configured);
    if (!configured) {
      setExams([]);
      setFolders([]);
      setLoadError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError('');
    try {
      const { folders: folderList, exams: examList } = await fetchExamData(isAdmin);
      setExams(examList);
      setFolders(folderList);

      const localMap = loadLocalSubmissionsMap();
      const refreshedMap = await refreshLocalSubmissionsBatch(localMap);
      setMyLatestSubmissions(refreshedMap);
    } catch (err) {
      setLoadError(formatAppsScriptError(err, lang));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, lang]);

  useEffect(() => {
    if (!authReady) return;
    void loadAllData();
  }, [authReady, examConfigured, loadAllData]);

  async function handleSaveExamServerUrl(e: React.FormEvent) {
    e.preventDefault();
    const clean = serverUrlInput.trim();
    if (!clean.startsWith('https://')) {
      setServerUrlMsg(
        isBn
          ? 'URL অবশ্যই https:// দিয়ে শুরু হতে হবে।'
          : 'URL must start with https://'
      );
      return;
    }
    setSavingServerUrl(true);
    setServerUrlMsg('');
    try {
      await testExamBackendConnection(clean);
      setExamAppsScriptApiUrl(clean);
      setServerConfigOpen(false);
      setServerUrlMsg('');
      await loadAllData();
    } catch (err) {
      setServerUrlMsg(formatAppsScriptError(err, lang));
    } finally {
      setSavingServerUrl(false);
    }
  }

  const combinedFolders = useMemo(
    () => [...folders, ...SAMPLE_DEMO_FOLDERS],
    [folders]
  );

  const combinedExams = useMemo(
    () => [...exams, ...SAMPLE_DEMO_EXAM_BANK],
    [exams]
  );

  const breadcrumbs = useMemo(
    () => buildFolderBreadcrumbs(combinedFolders, currentFolderId),
    [combinedFolders, currentFolderId]
  );

  const isInsideDemoFolder = useMemo(
    () => breadcrumbs.some((f) => f.isDemo),
    [breadcrumbs]
  );

  const visibleChildCloudFolders = useMemo(() => {
    if (searchQuery.trim() || isInsideDemoFolder) return [];
    return folders.filter((f) => (f.parentId || '') === currentFolderId);
  }, [folders, currentFolderId, searchQuery, isInsideDemoFolder]);

  const visibleDemoFolders = useMemo(() => {
    if (searchQuery.trim() || (currentFolderId && !isInsideDemoFolder)) return [];
    return SAMPLE_DEMO_FOLDERS.filter((f) => (f.parentId || '') === currentFolderId);
  }, [currentFolderId, searchQuery, isInsideDemoFolder]);

  const visibleCloudExams = useMemo(
    () => filterExamsForView(exams, currentFolderId, searchQuery),
    [exams, currentFolderId, searchQuery]
  );

  const visibleDemoExams = useMemo(
    () => filterExamsForView(SAMPLE_DEMO_EXAM_BANK, currentFolderId, searchQuery),
    [currentFolderId, searchQuery]
  );

  async function handleAdminSignIn(): Promise<boolean> {
    return requestAdminLoginSheet();
  }

  function handleSignOut() {
    signOutAppsScriptAdmin();
    setUser(null);
    setIsAdmin(false);
  }

  async function handleDeleteExam(exam: ExamRecord) {
    try {
      await deleteExamAndKey(exam.id);
      setExams((prev) => prev.filter((e) => e.id !== exam.id));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function handleDeleteFolder(folder: ExamFolderRecord) {
    try {
      await deleteExamFolder(folder.id);
      setFolders((prev) => prev.filter((f) => f.id !== folder.id));
      if (currentFolderId === folder.id) {
        setCurrentFolderId(folder.parentId || '');
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Delete folder failed');
    }
  }

  async function handlePracticeAgainCustomQuiz() {
    if (!lastCustomConfig) return;
    try {
      const keysByExamId: Record<string, AnswerKeyRecord> = {};
      const cloudSources = lastCustomConfig.sources.filter((ex) => !ex.isDemo);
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
      const pool = buildQuestionPool(lastCustomConfig.sources, keysByExamId);
      const nextCustom = buildStudentCustomExam({
        pool,
        requestedCount: lastCustomConfig.count,
        selectedSources: lastCustomConfig.sources,
        lang,
      });
      if (nextCustom) {
        setRunningExam({ exam: nextCustom });
        return;
      }
    } catch {
      // Fallback to organizer modal if answer key fetch fails
    }
    setRunningExam(null);
    setOrganizerOpen(true);
  }

  function renderExamCard(ex: ExamRecord, demoHighlight = false) {
    const mySub = myLatestSubmissions[ex.id];
    const canSee = canStudentViewResult(ex);
    return (
      <article key={ex.id} className="exam-card" data-exam-id={ex.id}>
        <div className="exam-card-top">
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <span className="exam-subject-label">{ex.subject}</span>
            {ex.isSpecial && (
              <span className="exam-badge-special">
                <Sparkles size={11} />
                <span>{isBn ? 'স্পেশাল' : 'Special'}</span>
              </span>
            )}
          </div>
          <span className={`status-badge ${ex.resultPublished ? 'published' : 'pending'}`}>
            {demoHighlight
              ? isBn
                ? 'নমুনা'
                : 'Sample'
              : ex.resultPublished
                ? isBn
                  ? 'সাথে সাথে রেজাল্ট'
                  : 'Results Live'
                : isBn
                  ? 'পরে রেজাল্ট'
                  : 'Delayed Result'}
          </span>
        </div>

        <h3 className="exam-card-title">{ex.title}</h3>
        {ex.description && (
          <div className="muted-text" style={{ fontSize: 12, lineHeight: 1.4 }}>
            {ex.description}
          </div>
        )}
        {ex.status !== 'published' && (
          <div className="muted-text" style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>
            [{ex.status}]
          </div>
        )}

        <div className="exam-card-meta tabular-text">
          <span>
            <BookOpen size={13} /> {ex.questionCount} {isBn ? 'প্রশ্ন' : 'Qs'}
          </span>
          <span>
            <ClipboardCheck size={13} /> {ex.totalMarks} {isBn ? 'মার্কস' : 'Marks'}
          </span>
          <span>
            <Clock size={13} /> {ex.durationMinutes} {isBn ? 'মি.' : 'min'}
          </span>
        </div>

        <div className="exam-card-footer">
          <button
            type="button"
            id={ex.id === 'demo_science_mcq_1' ? 'btn-start-demo-exam' : undefined}
            className={demoHighlight ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'}
            onClick={() => setRunningExam({ exam: ex })}
          >
            {mySub
              ? isBn
                ? 'আবার দিন'
                : 'Retake'
              : demoHighlight
                ? isBn
                  ? 'ডেমো পরীক্ষা শুরু করুন'
                  : 'Try Demo Exam'
                : isBn
                  ? 'পরীক্ষা দিন'
                  : 'Start Exam'}
          </button>

          {!demoHighlight && mySub && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setRunningExam({ exam: ex, submission: mySub })}
            >
              <Eye size={14} />
              <span>
                {canSee
                  ? isBn
                    ? 'রেজাল্ট দেখুন'
                    : 'View Result'
                  : isBn
                    ? 'জমার অবস্থা'
                    : 'Status'}
              </span>
            </button>
          )}

          {!demoHighlight && isAdmin && (
            <div className="exam-admin-btns">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                title={isBn ? 'রেজাল্ট ও পাবলিশ' : 'Results & Publish'}
                onClick={() => setResultsModalExam(ex)}
              >
                <Users size={14} />
                <span>{isBn ? 'রেজাল্ট' : 'Results'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                title={isBn ? 'প্রশ্ন ও তথ্য এডিট করুন' : 'Edit Questions & Exam'}
                aria-label={isBn ? 'সম্পাদনা' : 'Edit'}
                onClick={() => {
                  setEditingExam(ex);
                  setCreatorOpen(true);
                }}
              >
                <Edit3 size={14} />
                <span>{isBn ? 'এডিট' : 'Edit'}</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={isBn ? 'মুছুন' : 'Delete'}
                style={{ color: 'var(--danger)' }}
                onClick={() => handleDeleteExam(ex)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  }

  function renderFolderCard(folder: ExamFolderRecord) {
    const count = countExamsInFolderTree(folder.id, combinedFolders, combinedExams);
    return (
      <div
        key={folder.id}
        className="exam-folder-card"
        data-folder-id={folder.id}
      >
        <button
          type="button"
          className="exam-folder-main"
          onClick={() => setCurrentFolderId(folder.id)}
        >
          <div className="exam-folder-icon">
            <Folder size={22} />
          </div>
          <div className="exam-folder-info">
            <div className="exam-folder-title">
              <span>{folder.name}</span>
              {folder.isDemo && (
                <span className="exam-badge-demo">{isBn ? 'নমুনা' : 'Sample'}</span>
              )}
            </div>
            {folder.description && (
              <div className="exam-folder-desc">{folder.description}</div>
            )}
            <div className="exam-folder-count tabular-text">
              {count} {isBn ? 'টি পরীক্ষা' : count === 1 ? 'exam' : 'exams'}
            </div>
          </div>
        </button>

        {!folder.isDemo && isAdmin && (
          <div className="exam-folder-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label={isBn ? 'ফোল্ডার সম্পাদনা' : 'Edit folder'}
              onClick={() => {
                setEditingFolder(folder);
                setFolderModalOpen(true);
              }}
            >
              <Edit3 size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={isBn ? 'ফোল্ডার মুছুন' : 'Delete folder'}
              style={{ color: 'var(--danger)' }}
              onClick={() => handleDeleteFolder(folder)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <ErrorBoundary onReset={loadAllData}>
      <div className="exams-container">
        {/* Header */}
        <div className="section-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h1 className="section-title" id="exams-heading">
              {isBn ? 'অনলাইন MCQ পরীক্ষা' : 'MCQ Exams & Question Folders'}
            </h1>
            <p className="section-subtitle">
              {isBn
                ? 'ফোল্ডার অনুযায়ী প্রশ্ন দেখুন, পূর্বের পরীক্ষা থেকে AI স্পেশাল এক্সাম তৈরি করুন'
                : 'Organize exams into folders or generate Special Model Exams from past tests'}
            </p>
          </div>

          <div className="exam-header-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={loadAllData}
              aria-label={isBn ? 'রিফ্রেশ' : 'Refresh'}
            >
              <RefreshCw size={15} />
              <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              id="btn-new-exam-folder"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setEditingFolder(null);
                setFolderModalOpen(true);
              }}
            >
              <FolderPlus size={16} />
              <span>{isBn ? 'নতুন ফোল্ডার' : 'New Folder'}</span>
            </button>

            <button
              type="button"
              id="btn-open-student-organizer"
              className="btn btn-secondary btn-sm"
              onClick={() => setOrganizerOpen(true)}
            >
              <Shuffle size={16} />
              <span>{isBn ? 'কুইজ সাজান' : 'Custom Quiz'}</span>
            </button>

            <button
              type="button"
              id="btn-open-special-exam"
              className="btn btn-secondary btn-sm"
              onClick={() => setSpecialModalOpen(true)}
            >
              <Sparkles size={16} />
              <span>{isBn ? 'স্পেশাল এক্সাম' : 'Special Exam'}</span>
            </button>

            <button
              type="button"
              id="btn-open-exam-creator"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingExam(null);
                setCreatorOpen(true);
              }}
            >
              <Plus size={16} />
              <span>{isBn ? 'নতুন পরীক্ষা' : 'Create Exam'}</span>
            </button>
          </div>
        </div>

        {/* Admin Auth Bar (Synced with Library Apps Script Login) */}
        <div className="info-card exam-auth-bar">
          <div style={{ minWidth: 0, flex: 1 }}>
            {isAdmin && user ? (
              <div className="exam-auth-user">
                <ShieldCheck size={18} style={{ color: 'var(--success)', flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div className="exam-auth-name">
                    {user.name || 'Admin'}
                    <span className="status-badge published" style={{ marginLeft: 8 }}>
                      {isBn ? 'অ্যাডমিন' : 'Admin'}
                    </span>
                  </div>
                  {user.phone && (
                    <div className="muted-text tabular-text" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user.phone}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>
                  {isBn ? 'লগইন ছাড়াই পরীক্ষা দিন' : 'No Login Needed for Students'}
                </div>
                <div className="muted-text" style={{ fontSize: 12 }}>
                  {isBn
                    ? 'শিক্ষার্থীরা কোনো লগইন ছাড়াই সরাসরি পরীক্ষা দিতে পারবে। পরীক্ষা তৈরি ও পরিচালনার জন্য লাইব্রেরির অ্যাডমিন লগইন ব্যবহার করুন।'
                    : 'Students can take and submit any exam without signing in. Use Library Admin login to manage exams.'}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {isAdmin && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setServerUrlInput(getAppsScriptApiUrl());
                  setServerUrlMsg('');
                  setServerConfigOpen((prev) => !prev);
                }}
              >
                <Link2 size={15} />
                <span>{isBn ? 'Exam সার্ভার URL' : 'Exam Server URL'}</span>
              </button>
            )}
            {isAdmin && user ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>
                <LogOut size={15} />
                <span>{isBn ? 'লগআউট' : 'Sign Out'}</span>
              </button>
            ) : (
              <button type="button" id="btn-admin-signin-exams" className="btn btn-secondary btn-sm" onClick={handleAdminSignIn}>
                <LogIn size={15} />
                <span>{isBn ? 'অ্যাডমিন লগইন' : 'Admin Sign In'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Student Self-Organized Random Quiz Banner */}
        <div className="info-card student-practice-banner">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Shuffle size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <span>
                {isBn
                  ? 'টপিক ও অধ্যায় মিক্স করে নিজের মতো কুইজ দিন'
                  : 'Mix Topics & Chapters Into Your Own Random Quiz'}
              </span>
            </div>
            <div className="muted-text" style={{ fontSize: 12, marginTop: 2 }}>
              {isBn
                ? 'টপিক/অধ্যায় বাছাই করুন, ১০/২০/৩০ বা যেকোনো প্রশ্নের সংখ্যা দিন — প্রতি প্রশ্নে স্বয়ংক্রিয় ১ মিনিট সময় সেট হবে।'
                : 'Pick chapters or question sets, set 10/20/30 or any count — timer automatically sets 1 min per question.'}
            </div>
          </div>
          <button
            type="button"
            id="btn-student-banner-organizer"
            className="btn btn-primary btn-sm"
            onClick={() => setOrganizerOpen(true)}
          >
            <Shuffle size={15} />
            <span>{isBn ? 'র‍্যান্ডম কুইজ সাজান' : 'Organize Quiz'}</span>
          </button>
        </div>

        {/* Separate Exam Apps Script URL Panel (Admin-only, shown if not configured yet or toggled) */}
        {isAdmin && (!examConfigured || serverConfigOpen) && (
          <div className="info-card" style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
              <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Link2 size={16} style={{ color: 'var(--primary)' }} />
                <span>
                  {isBn
                    ? 'আলাদা Exam Google Apps Script সার্ভার সংযোগ'
                    : 'Connect Separate Exam Apps Script Server'}
                </span>
              </div>
              {examConfigured && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
                  onClick={() => setServerConfigOpen(false)}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <p className="muted-text" style={{ fontSize: 12.5, lineHeight: 1.5, marginBottom: 10 }}>
              {isBn
                ? 'পরীক্ষার সিস্টেম মূল লাইব্রেরি থেকে সম্পূর্ণ আলাদা রাখা হয়েছে। নতুন Google Sheet-এ ExamCode.gs কোড Deploy করে পাওয়া Web App URL টি এখানে সংযুক্ত করুন (অথবা চ্যাটে লিংকটি দিন)।'
                : 'The Exam backend is completely separate from the main Library. Deploy ExamCode.gs as a Web App on a separate Google Sheet and paste the Web App URL below.'}
            </p>
            <form onSubmit={handleSaveExamServerUrl} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="url"
                className="text-input"
                style={{ flex: '1 1 260px' }}
                placeholder="https://script.google.com/macros/s/.../exec"
                value={serverUrlInput}
                onChange={(e) => setServerUrlInput(e.target.value)}
                required
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={savingServerUrl}
              >
                {savingServerUrl
                  ? isBn ? 'যাচাই হচ্ছে...' : 'Checking...'
                  : isBn ? 'সংযুক্ত ও সেভ করুন' : 'Connect & Save'}
              </button>
            </form>
            {serverUrlMsg && (
              <div className="field-error" style={{ marginTop: 8 }}>
                {serverUrlMsg}
              </div>
            )}
          </div>
        )}

        {/* Search & Breadcrumbs Bar */}
        <div className="exam-toolbar-card">
          <div className="exam-search-row">
            <Search size={16} className="exam-search-icon" />
            <input
              id="exam-search-input"
              type="search"
              className="exam-search-input"
              placeholder={isBn ? 'সব ফোল্ডারের মধ্যে পরীক্ষা বা প্রশ্ন খুঁজুন...' : 'Search exams or questions across all folders...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="icon-btn"
                aria-label={isBn ? 'খোঁজা মুছুন' : 'Clear search'}
                onClick={() => setSearchQuery('')}
              >
                <X size={16} />
              </button>
            )}
          </div>

          {!searchQuery.trim() && breadcrumbs.length > 0 && (
            <nav className="exam-breadcrumbs" aria-label="Breadcrumb">
              <button
                type="button"
                className="exam-crumb-btn"
                onClick={() => setCurrentFolderId('')}
              >
                <Home size={14} />
                <span>{isBn ? 'মূল (হোম)' : 'Home'}</span>
              </button>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  <ChevronRight size={14} className="muted-text" />
                  <button
                    type="button"
                    className={`exam-crumb-btn ${idx === breadcrumbs.length - 1 ? 'current' : ''}`}
                    onClick={() => setCurrentFolderId(crumb.id)}
                  >
                    <span>{crumb.name}</span>
                  </button>
                </React.Fragment>
              ))}
            </nav>
          )}
        </div>

        {loadError && <div className="field-error" style={{ marginBottom: 12 }}>{loadError}</div>}

        {/* Cloud Exam Folders */}
        {visibleChildCloudFolders.length > 0 && (
          <>
            <h2 className="group-heading">
              <span>{isBn ? 'পরীক্ষার ফোল্ডারসমূহ' : 'Exam Folders'}</span>
              <span className="tabular-text">{visibleChildCloudFolders.length}</span>
            </h2>
            <div className="exam-folders-grid">
              {visibleChildCloudFolders.map((folder) => renderFolderCard(folder))}
            </div>
          </>
        )}

        {/* Cloud Exams in Current Folder / Search */}
        {!isInsideDemoFolder && (!searchQuery.trim() || visibleCloudExams.length > 0 || visibleDemoExams.length === 0) && (
          <>
            <h2 className="group-heading">
              <span>
                {searchQuery.trim()
                  ? isBn
                    ? 'অনুসন্ধানের ফলাফল (ক্লাউড)'
                    : 'Search Results (Cloud)'
                  : breadcrumbs.length > 0
                    ? breadcrumbs[breadcrumbs.length - 1].name
                    : isBn
                      ? 'চলমান পরীক্ষাসমূহ'
                      : 'Available Exams'}
              </span>
              <span className="tabular-text">{visibleCloudExams.length}</span>
            </h2>

            {loading ? (
              <div className="skeleton-grid">
                <div className="skeleton-card">
                  <div className="shimmer" style={{ height: 22, width: '68%' }} />
                  <div className="shimmer" style={{ height: 14, width: '44%' }} />
                  <div className="shimmer" style={{ height: 38, width: '100%', marginTop: 'auto' }} />
                </div>
                <div className="skeleton-card">
                  <div className="shimmer" style={{ height: 22, width: '74%' }} />
                  <div className="shimmer" style={{ height: 14, width: '52%' }} />
                  <div className="shimmer" style={{ height: 38, width: '100%', marginTop: 'auto' }} />
                </div>
              </div>
            ) : visibleCloudExams.length === 0 ? (
              visibleChildCloudFolders.length === 0 && (
                <div className="state-card" style={{ marginTop: 8 }}>
                  <div className="state-icon">
                    <ClipboardCheck size={24} />
                  </div>
                  <h3>
                    {searchQuery.trim()
                      ? isBn
                        ? 'খোঁজার সাথে কোনো পরীক্ষা মেলেনি'
                        : 'No Matching Exams Found'
                      : currentFolderId
                        ? isBn
                          ? 'এই ফোল্ডারে এখনো কোনো পরীক্ষা নেই'
                          : 'No Exams in This Folder Yet'
                        : isBn
                          ? 'এখনো কোনো ক্লাউড পরীক্ষা নেই'
                          : 'No Cloud Exams Yet'}
                  </h3>
                  <p>
                    {isBn
                      ? 'অ্যাডমিন "+ নতুন ফোল্ডার" দিয়ে বিষয়ভিত্তিক ফোল্ডার বানাতে পারেন অথবা "স্পেশাল এক্সাম" দিয়ে পূর্বের পরীক্ষা থেকে মডেল প্রশ্ন তৈরি করতে পারেন।'
                      : 'Create folders to organize question sets, or use "Special Exam" to compile model tests from previous exams.'}
                  </p>
                </div>
              )
            ) : (
              <div className="exams-grid">
                {visibleCloudExams.map((ex) => renderExamCard(ex, false))}
              </div>
            )}
          </>
        )}

        {/* Demo Folders & Practice Demo Bank */}
        {visibleDemoFolders.length > 0 && (
          <>
            <h2 className="group-heading" style={{ marginTop: 18 }}>
              <span>{isBn ? 'ডেমো বিষয়ভিত্তিক ফোল্ডার (নমুনা)' : 'Demo Subject Folders (Sample)'}</span>
              <span className="tabular-text">{visibleDemoFolders.length}</span>
            </h2>
            <div className="exam-folders-grid">
              {visibleDemoFolders.map((folder) => renderFolderCard(folder))}
            </div>
          </>
        )}

        {visibleDemoExams.length > 0 && (
          <>
            <h2 className="group-heading" style={{ marginTop: 18 }}>
              <span>
                {isInsideDemoFolder
                  ? `${breadcrumbs[breadcrumbs.length - 1]?.name || ''} — ${isBn ? 'নমুনা পরীক্ষাসমূহ' : 'Sample Exams'}`
                  : searchQuery.trim()
                    ? isBn
                      ? 'অনুসন্ধানের ফলাফল (নমুনা)'
                      : 'Search Results (Sample)'
                    : isBn
                      ? 'ডেমো প্র্যাকটিস কুইজ'
                      : 'Practice Demo Quiz'}
              </span>
              <span className="tabular-text">{visibleDemoExams.length}</span>
            </h2>
            <div className="exams-grid">
              {visibleDemoExams.map((ex) => renderExamCard(ex, true))}
            </div>
          </>
        )}

        {/* Modals */}
        {folderModalOpen && (
          <ExamFolderModal
            lang={lang}
            editingFolder={editingFolder}
            defaultParentId={isInsideDemoFolder ? '' : currentFolderId}
            folders={folders}
            isAdminSignedIn={isAdmin}
            onRequestAdminSignIn={handleAdminSignIn}
            onClose={() => {
              setFolderModalOpen(false);
              setEditingFolder(null);
            }}
            onSaved={() => {
              setFolderModalOpen(false);
              setEditingFolder(null);
              void loadAllData();
            }}
          />
        )}

        {specialModalOpen && (
          <SpecialExamModal
            lang={lang}
            exams={combinedExams}
            folders={combinedFolders}
            defaultFolderId={isInsideDemoFolder ? '' : currentFolderId}
            isAdminSignedIn={isAdmin}
            onRequestAdminSignIn={handleAdminSignIn}
            onClose={() => setSpecialModalOpen(false)}
            onSaved={() => {
              setSpecialModalOpen(false);
              void loadAllData();
            }}
          />
        )}

        {creatorOpen && (
          <ExamCreatorModal
            lang={lang}
            editingExam={editingExam}
            folders={folders}
            defaultFolderId={isInsideDemoFolder ? '' : currentFolderId}
            isAdminSignedIn={isAdmin}
            onRequestAdminSignIn={handleAdminSignIn}
            onClose={() => {
              setCreatorOpen(false);
              setEditingExam(null);
            }}
            onSaved={() => {
              setCreatorOpen(false);
              setEditingExam(null);
              void loadAllData();
            }}
          />
        )}

        {organizerOpen && (
          <StudentQuizOrganizerModal
            lang={lang}
            exams={combinedExams}
            folders={combinedFolders}
            defaultFolderId={currentFolderId}
            isAdminSignedIn={isAdmin}
            onClose={() => setOrganizerOpen(false)}
            onStartQuiz={(customExam, poolSources, requestedCount) => {
              setLastCustomConfig({ sources: poolSources, count: requestedCount });
              setOrganizerOpen(false);
              setRunningExam({ exam: customExam });
            }}
          />
        )}

        {runningExam && (
          <StudentExamRunner
            key={runningExam.exam.id}
            lang={lang}
            exam={runningExam.exam}
            existingSubmission={runningExam.submission}
            onClose={() => {
              setRunningExam(null);
              setLastCustomConfig(null);
            }}
            onPracticeAgain={
              runningExam.exam.isCustomPractice && lastCustomConfig
                ? () => {
                    void handlePracticeAgainCustomQuiz();
                  }
                : undefined
            }
            onSubmitted={(sub) => {
              if (!runningExam.exam.isDemo && !runningExam.exam.isCustomPractice) {
                setMyLatestSubmissions((prev) => ({
                  ...prev,
                  [runningExam.exam.id]: sub,
                }));
              }
            }}
          />
        )}

        {resultsModalExam && (
          <AdminResultsModal
            lang={lang}
            exam={resultsModalExam}
            onClose={() => setResultsModalExam(null)}
            onPublished={() => {
              void loadAllData();
              setResultsModalExam((prev) =>
                prev ? { ...prev, resultPublished: true } : null
              );
            }}
          />
        )}
      </div>
    </ErrorBoundary>
  );
};
