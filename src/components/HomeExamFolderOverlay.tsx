import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExamFolderRecord,
  ExamRecord,
  ExamSubmissionRecord,
  buildFolderBreadcrumbs,
  canStudentViewResult,
  countExamsInFolderTree,
  filterExamsForView,
} from '../utils/examHelper';
import { HomeScriptFolderRecord } from '../utils/homeScriptFolderHelper';
import { getShortAppsScriptLabel } from '../utils/homeSimFolderHelper';
import { isValidSimLogoUrl } from '../utils/logoHelper';
import {
  deleteExamAndKey,
  deleteExamFolder,
  fetchExamData,
  formatAppsScriptError,
  loadLocalSubmissionsMap,
  refreshLocalSubmissionsBatch,
  setScopedExamApiUrlOverride,
} from '../appsScriptExam';
import { AdminResultsModal } from './AdminResultsModal';
import { ErrorBoundary } from './ErrorBoundary';
import { ExamCreatorModal } from './ExamCreatorModal';
import { ExamFolderModal } from './ExamFolderModal';
import { SpecialExamModal } from './SpecialExamModal';
import { StudentExamRunner } from './StudentExamRunner';
import {
  ArrowLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Edit3,
  Eye,
  Folder,
  FolderPlus,
  Home,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';

interface HomeExamFolderOverlayProps {
  lang: 'bn' | 'en';
  folder: HomeScriptFolderRecord;
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onEditFolderSettings: (folder: HomeScriptFolderRecord) => void;
  onClose: () => void;
}

export const HomeExamFolderOverlay: React.FC<HomeExamFolderOverlayProps> = ({
  lang,
  folder,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onEditFolderSettings,
  onClose,
}) => {
  const isBn = lang === 'bn';

  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [subFolders, setSubFolders] = useState<ExamFolderRecord[]>([]);
  const [currentSubFolderId, setCurrentSubFolderId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyId, setBusyId] = useState('');

  const [myLatestSubmissions, setMyLatestSubmissions] = useState<
    Record<string, ExamSubmissionRecord>
  >({});
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamRecord | null>(null);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingSubFolder, setEditingSubFolder] = useState<ExamFolderRecord | null>(null);
  const [specialModalOpen, setSpecialModalOpen] = useState(false);
  const [runningExam, setRunningExam] = useState<{
    exam: ExamRecord;
    submission?: ExamSubmissionRecord | null;
  } | null>(null);
  const [resultsModalExam, setResultsModalExam] = useState<ExamRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    type: 'exam' | 'folder';
    id: string;
    name: string;
  } | null>(null);

  // Scope every Apps Script Exam request to this folder's dedicated ExamCode.gs Web App URL
  useEffect(() => {
    try {
      setScopedExamApiUrlOverride(folder.appsScriptUrl);
    } catch {
      // handled in loadData error message
    }
    return () => {
      setScopedExamApiUrlOverride('');
    };
  }, [folder.appsScriptUrl]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      setScopedExamApiUrlOverride(folder.appsScriptUrl);
      const { folders: folderList, exams: examList } = await fetchExamData(isAdminSignedIn);
      setSubFolders(folderList);
      setExams(examList);

      const localMap = loadLocalSubmissionsMap();
      const refreshed = await refreshLocalSubmissionsBatch(localMap);
      setMyLatestSubmissions(refreshed);
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setLoading(false);
    }
  }, [folder.appsScriptUrl, isAdminSignedIn, lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const breadcrumbs = useMemo(
    () => buildFolderBreadcrumbs(subFolders, currentSubFolderId),
    [subFolders, currentSubFolderId]
  );

  const visibleFolders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subFolders.filter((sub) => {
      if (!isAdminSignedIn && sub.status === 'hidden') return false;
      if (q) {
        return (
          sub.name.toLowerCase().includes(q) ||
          (sub.description || '').toLowerCase().includes(q)
        );
      }
      return (sub.parentId || '') === currentSubFolderId;
    });
  }, [subFolders, currentSubFolderId, searchQuery, isAdminSignedIn]);

  const visibleExams = useMemo(
    () => filterExamsForView(exams, currentSubFolderId, searchQuery),
    [exams, currentSubFolderId, searchQuery]
  );

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    if (!isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }
    setBusyId(confirmDelete.id);
    setErrorMsg('');
    try {
      setScopedExamApiUrlOverride(folder.appsScriptUrl);
      if (confirmDelete.type === 'exam') {
        await deleteExamAndKey(confirmDelete.id);
      } else {
        await deleteExamFolder(confirmDelete.id);
        if (currentSubFolderId === confirmDelete.id) {
          setCurrentSubFolderId('');
        }
      }
      setConfirmDelete(null);
      await loadData();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setBusyId('');
    }
  }

  function handleCloseOverlay() {
    setScopedExamApiUrlOverride('');
    onClose();
  }

  const folderLogoValid = Boolean(folder.logo && isValidSimLogoUrl(folder.logo));

  return (
    <div
      className="home-sim-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={folder.name}
    >
      <header className="home-sim-topbar">
        <button
          type="button"
          className="icon-btn"
          onClick={handleCloseOverlay}
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
        >
          <ArrowLeft size={20} />
        </button>

        <div className="home-sim-heading" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {folderLogoValid ? (
            <img
              src={folder.logo}
              alt={folder.name}
              className="home-sim-header-logo"
            />
          ) : (
            <span
              className="type-exam-folder"
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ClipboardCheck size={18} />
            </span>
          )}
          <div style={{ minWidth: 0 }}>
            <div className="home-sim-title">{folder.name}</div>
            <div className="home-sim-subtitle">
              <span>{isBn ? 'আলাদা Exam শিট' : 'Dedicated Exam Sheet'}</span>
              <span> · {getShortAppsScriptLabel(folder.appsScriptUrl)}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={() => void loadData()}
          title={isBn ? 'রিফ্রেশ করুন' : 'Refresh'}
          aria-label={isBn ? 'রিফ্রেশ করুন' : 'Refresh'}
        >
          <RefreshCw size={18} />
        </button>

        {isAdminSignedIn && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => onEditFolderSettings(folder)}
            title={isBn ? 'ফোল্ডার সেটিংস ও স্ক্রিপ্ট লিংক' : 'Folder settings & script link'}
            aria-label={isBn ? 'ফোল্ডার সেটিংস' : 'Folder settings'}
          >
            <Settings size={18} />
          </button>
        )}
      </header>

      <div className="home-sim-body">
        <div className="exam-toolbar" style={{ marginTop: 0 }}>
          <div className="search-wrap" style={{ flex: 1 }}>
            <Search size={16} className="search-icon" />
            <input
              type="search"
              className="search-input"
              placeholder={isBn ? 'পরীক্ষা বা সাব-ফোল্ডার খুঁজুন...' : 'Search exams or folders...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {isAdminSignedIn && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditingSubFolder(null);
                  setFolderModalOpen(true);
                }}
              >
                <FolderPlus size={15} />
                <span>{isBn ? 'সাব-ফোল্ডার' : 'Sub-folder'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSpecialModalOpen(true)}
                disabled={exams.length === 0}
              >
                <Sparkles size={15} />
                <span>{isBn ? 'স্পেশাল' : 'Special'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditingExam(null);
                  setCreatorOpen(true);
                }}
              >
                <Plus size={15} />
                <span>{isBn ? 'নতুন পরীক্ষা' : 'New Exam'}</span>
              </button>
            </>
          )}
        </div>

        {/* Breadcrumbs */}
        {!searchQuery.trim() && (currentSubFolderId || subFolders.length > 0) && (
          <nav className="sim-breadcrumbs" aria-label="Breadcrumb">
            <button
              type="button"
              className={`sim-crumb ${!currentSubFolderId ? 'active' : ''}`}
              onClick={() => setCurrentSubFolderId('')}
            >
              <Home size={13} />
              <span>{folder.name}</span>
            </button>
            {breadcrumbs.map((crumb) => (
              <React.Fragment key={crumb.id}>
                <ChevronRight size={13} className="sim-crumb-sep" />
                <button
                  type="button"
                  className={`sim-crumb ${currentSubFolderId === crumb.id ? 'active' : ''}`}
                  onClick={() => setCurrentSubFolderId(crumb.id)}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
          </nav>
        )}

        {errorMsg && (
          <div className="field-error" style={{ marginBottom: 12 }}>
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="state-card">
            <Loader2 size={24} className="spin" />
            <p style={{ marginTop: 10 }}>
              {isBn ? 'এই ফোল্ডারের পরীক্ষা লোড হচ্ছে...' : 'Loading exams from dedicated sheet...'}
            </p>
          </div>
        ) : visibleFolders.length === 0 && visibleExams.length === 0 ? (
          <div className="state-card">
            <div className="state-icon type-exam-folder">
              <ClipboardCheck size={28} />
            </div>
            <h3>{isBn ? 'কোনো পরীক্ষা পাওয়া যায়নি' : 'No Exams Yet'}</h3>
            <p>
              {isBn
                ? 'এই আলাদা Exam ফোল্ডারে নতুন সাব-ফোল্ডার বা AI MCQ পরীক্ষা তৈরি করুন—সব ডেটা শুধু এই ফোল্ডারের শিটে জমা হবে।'
                : 'Create sub-folders or MCQ exams here — all data saves directly to this folder’s dedicated sheet.'}
            </p>
            {isAdminSignedIn && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingExam(null);
                  setCreatorOpen(true);
                }}
              >
                <Plus size={16} />
                <span>{isBn ? 'প্রথম পরীক্ষা তৈরি করুন' : 'Create First Exam'}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Sub-folders */}
            {visibleFolders.length > 0 && (
              <section className="home-sim-section">
                <div className="section-label">
                  {isBn
                    ? `সাব-ফোল্ডার (${visibleFolders.length})`
                    : `Sub-folders (${visibleFolders.length})`}
                </div>
                <div className="exam-folder-grid">
                  {visibleFolders.map((sub) => {
                    const count = countExamsInFolderTree(sub.id, subFolders, exams);
                    return (
                      <div key={sub.id} className="exam-folder-card">
                        <button
                          type="button"
                          className="exam-folder-main"
                          onClick={() => {
                            setCurrentSubFolderId(sub.id);
                            setSearchQuery('');
                          }}
                        >
                          <div className="exam-folder-icon type-exam-folder">
                            <Folder size={20} />
                          </div>
                          <div className="exam-folder-meta">
                            <div className="exam-folder-name">{sub.name}</div>
                            <div className="exam-folder-sub">
                              {count} {isBn ? 'টি পরীক্ষা' : count === 1 ? 'exam' : 'exams'}
                              {sub.status === 'hidden' ? (isBn ? ' · লুকানো' : ' · Hidden') : ''}
                            </div>
                          </div>
                        </button>
                        {isAdminSignedIn && (
                          <div className="exam-folder-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => {
                                setEditingSubFolder(sub);
                                setFolderModalOpen(true);
                              }}
                              aria-label={isBn ? 'সম্পাদনা' : 'Edit'}
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              disabled={busyId === sub.id}
                              onClick={() =>
                                setConfirmDelete({ type: 'folder', id: sub.id, name: sub.name })
                              }
                              aria-label={isBn ? 'মুছে ফেলুন' : 'Delete'}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Exams */}
            {visibleExams.length > 0 && (
              <section className="home-sim-section">
                <div className="section-label">
                  {isBn ? `পরীক্ষাসমূহ (${visibleExams.length})` : `Exams (${visibleExams.length})`}
                </div>
                <div className="exam-cards-grid">
                  {visibleExams.map((exam) => {
                    const prevSub = myLatestSubmissions[exam.id] || null;
                    const showResult = Boolean(prevSub && canStudentViewResult(exam));
                    return (
                      <article key={exam.id} className="exam-card">
                        <div className="exam-card-top">
                          <span className="exam-subject-tag">{exam.subject}</span>
                          {exam.isSpecial && (
                            <span className="status-badge published">
                              {isBn ? 'স্পেশাল' : 'Special'}
                            </span>
                          )}
                          {exam.status !== 'published' && (
                            <span className="status-badge draft">
                              {exam.status === 'draft'
                                ? isBn
                                  ? 'ড্রাফট'
                                  : 'Draft'
                                : isBn
                                  ? 'বন্ধ'
                                  : 'Closed'}
                            </span>
                          )}
                        </div>
                        <h3 className="exam-card-title">{exam.title}</h3>
                        {exam.description && (
                          <p className="exam-card-desc">{exam.description}</p>
                        )}
                        <div className="exam-meta-row tabular-text">
                          <span>
                            {exam.questionCount} {isBn ? 'প্রশ্ন' : 'Qs'}
                          </span>
                          <span>·</span>
                          <span>
                            {exam.totalMarks} {isBn ? 'মার্কস' : 'Marks'}
                          </span>
                          <span>·</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={12} />
                            {exam.durationMinutes} {isBn ? 'মি.' : 'm'}
                          </span>
                        </div>

                        <div className="exam-card-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ flex: 1 }}
                            onClick={() =>
                              setRunningExam({ exam, submission: prevSub })
                            }
                          >
                            {showResult ? (
                              <>
                                <Eye size={14} />
                                <span>{isBn ? 'ফলাফল দেখুন' : 'View Result'}</span>
                              </>
                            ) : prevSub ? (
                              <>
                                <Clock size={14} />
                                <span>{isBn ? 'জমা হয়েছে' : 'Submitted'}</span>
                              </>
                            ) : (
                              <>
                                <ClipboardCheck size={14} />
                                <span>{isBn ? 'পরীক্ষা দিন' : 'Start Exam'}</span>
                              </>
                            )}
                          </button>

                          {isAdminSignedIn && (
                            <>
                              <button
                                type="button"
                                className="icon-btn"
                                title={isBn ? 'রেজাল্ট দেখুন' : 'View submissions'}
                                onClick={() => setResultsModalExam(exam)}
                              >
                                <Users size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title={isBn ? 'সম্পাদনা করুন' : 'Edit exam'}
                                onClick={() => {
                                  setEditingExam(exam);
                                  setCreatorOpen(true);
                                }}
                              >
                                <Edit3 size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn danger"
                                title={isBn ? 'মুছে ফেলুন' : 'Delete exam'}
                                disabled={busyId === exam.id}
                                onClick={() =>
                                  setConfirmDelete({ type: 'exam', id: exam.id, name: exam.title })
                                }
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* Confirm delete sheet */}
      {confirmDelete && (
        <div
          className="exam-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="exam-modal-shell exam-modal-compact"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="exam-modal-header">
              <h2 className="sheet-title">
                {isBn ? 'মুছে ফেলার নিশ্চিতকরণ' : 'Confirm Delete'}
              </h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setConfirmDelete(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="exam-modal-body">
              <p className="muted-text" style={{ margin: 0 }}>
                {isBn
                  ? `"${confirmDelete.name}" মুছে ফেলতে চান? এটি এই ফোল্ডারের Google Sheet থেকেও সরানো হবে।`
                  : `Remove "${confirmDelete.name}"? This also deletes it from this folder's Google Sheet.`}
              </p>
              <div className="btn-row" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setConfirmDelete(null)}
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={busyId === confirmDelete.id}
                  onClick={() => void handleConfirmDelete()}
                >
                  {isBn ? 'মুছে ফেলুন' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {folderModalOpen && (
        <ErrorBoundary onReset={() => setFolderModalOpen(false)}>
          <ExamFolderModal
            lang={lang}
            editingFolder={editingSubFolder}
            defaultParentId={currentSubFolderId}
            folders={subFolders}
            isAdminSignedIn={isAdminSignedIn}
            onRequestAdminSignIn={onRequestAdminSignIn}
            onClose={() => {
              setFolderModalOpen(false);
              setEditingSubFolder(null);
            }}
            onSaved={() => {
              setFolderModalOpen(false);
              setEditingSubFolder(null);
              void loadData();
            }}
          />
        </ErrorBoundary>
      )}

      {creatorOpen && (
        <ErrorBoundary onReset={() => setCreatorOpen(false)}>
          <ExamCreatorModal
            lang={lang}
            editingExam={editingExam}
            folders={subFolders}
            defaultFolderId={currentSubFolderId}
            isAdminSignedIn={isAdminSignedIn}
            onRequestAdminSignIn={onRequestAdminSignIn}
            onClose={() => {
              setCreatorOpen(false);
              setEditingExam(null);
            }}
            onSaved={() => {
              setCreatorOpen(false);
              setEditingExam(null);
              void loadData();
            }}
          />
        </ErrorBoundary>
      )}

      {specialModalOpen && (
        <ErrorBoundary onReset={() => setSpecialModalOpen(false)}>
          <SpecialExamModal
            lang={lang}
            exams={exams}
            folders={subFolders}
            defaultFolderId={currentSubFolderId}
            isAdminSignedIn={isAdminSignedIn}
            onRequestAdminSignIn={onRequestAdminSignIn}
            onClose={() => setSpecialModalOpen(false)}
            onSaved={() => {
              setSpecialModalOpen(false);
              void loadData();
            }}
          />
        </ErrorBoundary>
      )}

      {runningExam && (
        <ErrorBoundary onReset={() => setRunningExam(null)}>
          <StudentExamRunner
            lang={lang}
            exam={runningExam.exam}
            existingSubmission={runningExam.submission || null}
            onClose={() => setRunningExam(null)}
            onSubmitted={(sub) => {
              setMyLatestSubmissions((prev) => ({
                ...prev,
                [runningExam.exam.id]: sub,
              }));
            }}
          />
        </ErrorBoundary>
      )}

      {resultsModalExam && (
        <ErrorBoundary onReset={() => setResultsModalExam(null)}>
          <AdminResultsModal
            lang={lang}
            exam={resultsModalExam}
            onClose={() => setResultsModalExam(null)}
            onPublished={() => {
              void loadData();
            }}
          />
        </ErrorBoundary>
      )}
    </div>
  );
};
