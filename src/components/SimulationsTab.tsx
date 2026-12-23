import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  SAMPLE_DEMO_SIMULATIONS,
  SAMPLE_DEMO_SIM_FOLDERS,
  SimulationFolderRecord,
  SimulationRecord,
  buildSimFolderBreadcrumbs,
  countSimsInFolderTree,
  filterSimulationsForView,
} from '../utils/simulationHelper';
import {
  AppsScriptAdminUser,
  formatAppsScriptError,
  requestAdminLoginSheet,
  subscribeAppsScriptAuth,
} from '../appsScriptExam';
import {
  deleteSimulation,
  deleteSimulationFolder,
  fetchSimulationsData,
} from '../appsScriptSimulation';
import { isValidSimLogoUrl } from '../utils/logoHelper';
import { SimulationCreatorModal } from './SimulationCreatorModal';
import { SimulationFolderModal } from './SimulationFolderModal';
import {
  SimulationMoveCopyModal,
  SimulationWorkspaceSource,
} from './SimulationMoveCopyModal';
import { SimulationPlayerModal } from './SimulationPlayerModal';
import {
  ArrowRightLeft,
  ChevronRight,
  Code2,
  Copy,
  Edit3,
  FlaskConical,
  Folder,
  FolderPlus,
  Home,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

function readInitialLang(): 'bn' | 'en' {
  try {
    return localStorage.getItem('libLang') === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export const SimulationsTab: React.FC = () => {
  const [lang, setLang] = useState<'bn' | 'en'>(readInitialLang);
  const [user, setUser] = useState<AppsScriptAdminUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [cloudFolders, setCloudFolders] = useState<SimulationFolderRecord[]>([]);
  const [cloudSims, setCloudSims] = useState<SimulationRecord[]>([]);
  const [localFolders, setLocalFolders] = useState<SimulationFolderRecord[]>([]);
  const [localSims, setLocalSims] = useState<SimulationRecord[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');

  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingSim, setEditingSim] = useState<SimulationRecord | null>(null);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<SimulationFolderRecord | null>(null);
  const [activeSim, setActiveSim] = useState<SimulationRecord | null>(null);
  const [transferState, setTransferState] = useState<{
    sim: SimulationRecord;
    source: SimulationWorkspaceSource;
    initialMode: 'copy' | 'move';
  } | null>(null);

  const isBn = lang === 'bn';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchSimulationsData();
      setCloudFolders(res.cloudFolders);
      setCloudSims(res.cloudSimulations);
      setLocalFolders(res.localFolders);
      setLocalSims(res.localSimulations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const unsub = subscribeAppsScriptAuth((auth) => {
      setUser(auth.user);
      setIsAdmin(auth.isAdmin);
    });
    return unsub;
  }, []);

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
      setEditingSim(null);
      setCreatorOpen(true);
    };
    const onOpenFolder = () => {
      setEditingFolder(null);
      setFolderModalOpen(true);
    };
    const onSimChanged = () => {
      void loadData();
    };
    window.addEventListener('lib:statechange', onStateChange);
    window.addEventListener('lib:open-simulation-creator', onOpenCreator);
    window.addEventListener('lib:open-simulation-folder', onOpenFolder);
    window.addEventListener('lib:sim-data-changed', onSimChanged);
    return () => {
      window.removeEventListener('lib:statechange', onStateChange);
      window.removeEventListener('lib:open-simulation-creator', onOpenCreator);
      window.removeEventListener('lib:open-simulation-folder', onOpenFolder);
      window.removeEventListener('lib:sim-data-changed', onSimChanged);
    };
  }, [loadData]);

  const combinedFolders = useMemo(
    () => [...cloudFolders, ...localFolders, ...SAMPLE_DEMO_SIM_FOLDERS],
    [cloudFolders, localFolders]
  );

  const combinedSimulations = useMemo(
    () => [...cloudSims, ...localSims, ...SAMPLE_DEMO_SIMULATIONS],
    [cloudSims, localSims]
  );

  const breadcrumbs = useMemo(
    () => buildSimFolderBreadcrumbs(currentFolderId, combinedFolders),
    [currentFolderId, combinedFolders]
  );

  const { visibleFolders, visibleSimulations } = useMemo(
    () => filterSimulationsForView(combinedFolders, combinedSimulations, currentFolderId, searchQuery),
    [combinedFolders, combinedSimulations, currentFolderId, searchQuery]
  );

  async function handleDeleteFolder(folder: SimulationFolderRecord) {
    if (folder.isDemo) return;
    const isLocal = folder.createdBy === 'This Device';
    if (!isLocal && !isAdmin) {
      const ok = await requestAdminLoginSheet();
      if (!ok) return;
    }
    setActionMsg('');
    try {
      await deleteSimulationFolder(folder.id, isLocal ? 'local' : 'cloud');
      if (currentFolderId === folder.id) {
        setCurrentFolderId(folder.parentId || '');
      }
      await loadData();
    } catch (err) {
      setActionMsg(formatAppsScriptError(err, lang));
    }
  }

  async function handleDeleteSimulation(sim: SimulationRecord) {
    if (sim.isDemo) return;
    const isLocal = Boolean(sim.isLocalOnly);
    if (!isLocal && !isAdmin) {
      const ok = await requestAdminLoginSheet();
      if (!ok) return;
    }
    setActionMsg('');
    try {
      await deleteSimulation(sim.id, isLocal ? 'local' : 'cloud');
      await loadData();
    } catch (err) {
      setActionMsg(formatAppsScriptError(err, lang));
    }
  }

  return (
    <div className="exams-container" id="simulations-section">
      {/* Section Header */}
      <div className="section-header" style={{ alignItems: 'flex-start', gap: 12 }}>
        <div>
          <h1 className="section-title">
            {isBn ? 'ইন্টারেক্টিভ সিমুলেশন' : 'Interactive Simulations'}
          </h1>
          <p className="section-subtitle">
            {isBn
              ? 'সরাসরি HTML কোড লিখে বা পেস্ট করে বিজ্ঞান ও গণিতের সিমুলেশন তৈরি ও অনুশীলন করুন'
              : 'Write or paste HTML code to create and explore interactive science & math labs'}
          </p>
        </div>

        <div className="exams-header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            id="btn-new-sim-folder"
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
            id="btn-add-simulation"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditingSim(null);
              setCreatorOpen(true);
            }}
          >
            <Plus size={16} />
            <span>{isBn ? 'HTML সিমুলেশন যোগ করুন' : 'Add HTML Simulation'}</span>
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="field-error" style={{ marginBottom: 10 }}>
          {actionMsg}
        </div>
      )}

      {/* Search & Folder Breadcrumbs */}
      <div className="sim-toolbar">
        <div className="search-wrap" style={{ flex: 1, minWidth: 200 }}>
          <Search size={17} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            placeholder={
              isBn
                ? 'সিমুলেশন, বিষয় বা ফোল্ডার খুঁজুন...'
                : 'Search simulations, subjects, or folders...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              aria-label={isBn ? 'মুছুন' : 'Clear search'}
              onClick={() => setSearchQuery('')}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {!searchQuery && (
        <nav className="breadcrumbs sim-breadcrumbs" aria-label="Simulation Folders">
          <button
            type="button"
            className={`crumb-btn ${currentFolderId === '' ? 'active' : ''}`}
            onClick={() => setCurrentFolderId('')}
          >
            <Home size={14} />
            <span>{isBn ? 'সব সিমুলেশন' : 'All Simulations'}</span>
          </button>
          {breadcrumbs.map((folder) => (
            <React.Fragment key={folder.id}>
              <ChevronRight size={14} className="muted-text" aria-hidden="true" />
              <button
                type="button"
                className={`crumb-btn ${currentFolderId === folder.id ? 'active' : ''}`}
                onClick={() => setCurrentFolderId(folder.id)}
              >
                {folder.name}
              </button>
            </React.Fragment>
          ))}
        </nav>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="empty-state">
          <div className="spinner" />
          <p className="muted-text">{isBn ? 'সিমুলেশন লোড হচ্ছে...' : 'Loading simulations...'}</p>
        </div>
      ) : (
        <>
          {/* Folders Grid */}
          {visibleFolders.length > 0 && (
            <div className="exam-folders-grid">
              {visibleFolders.map((folder) => {
                const count = countSimsInFolderTree(folder.id, combinedFolders, combinedSimulations);
                const isLocal = folder.createdBy === 'This Device';
                const canManage = !folder.isDemo && (isLocal || isAdmin);
                return (
                  <div key={folder.id} className="exam-folder-card">
                    <button
                      type="button"
                      className="exam-folder-main"
                      onClick={() => setCurrentFolderId(folder.id)}
                    >
                      <div className="exam-folder-icon">
                        {isValidSimLogoUrl(folder.logo) ? (
                          <img src={folder.logo} alt="" className="exam-folder-logo-img" />
                        ) : (
                          <Folder size={22} />
                        )}
                      </div>
                      <div className="exam-folder-text">
                        <div className="exam-folder-name">{folder.name}</div>
                        <div className="exam-folder-meta tabular-text">
                          <span>
                            {count} {isBn ? 'টি সিমুলেশন' : count === 1 ? 'simulation' : 'simulations'}
                          </span>
                          {folder.isDemo && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{isBn ? 'ডেমো' : 'Demo'}</span>
                            </>
                          )}
                          {isLocal && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{isBn ? 'এই ডিভাইস' : 'Device'}</span>
                            </>
                          )}
                        </div>
                        {folder.description && (
                          <div className="exam-folder-desc">{folder.description}</div>
                        )}
                      </div>
                    </button>

                    {canManage && (
                      <div className="exam-folder-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title={isBn ? 'ফোল্ডার এডিট' : 'Edit folder'}
                          aria-label={isBn ? 'ফোল্ডার এডিট' : 'Edit folder'}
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
                          style={{ color: 'var(--danger)' }}
                          title={isBn ? 'ফোল্ডার মুছুন' : 'Delete folder'}
                          aria-label={isBn ? 'ফোল্ডার মুছুন' : 'Delete folder'}
                          onClick={() => void handleDeleteFolder(folder)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Simulations Grid */}
          {visibleSimulations.length > 0 ? (
            <div className="exams-grid">
              {visibleSimulations.map((sim) => {
                const isLocal = Boolean(sim.isLocalOnly);
                const canManage = !sim.isDemo && (isLocal || isAdmin);
                const charKb = Math.max(1, Math.round(sim.htmlContent.length / 1024));
                return (
                  <article key={sim.id} className="exam-card sim-card">
                    <div className="sim-card-meta-line tabular-text">
                      <span>{sim.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {sim.isDemo
                          ? isBn
                            ? 'ডেমো ল্যাব'
                            : 'Demo Lab'
                          : isLocal
                            ? isBn
                              ? 'লোকাল ডিভাইস'
                              : 'This Device'
                            : isBn
                              ? 'ক্লাউড সিঙ্ক'
                              : 'Synced'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{charKb} KB HTML</span>
                    </div>

                    <h3 className="exam-card-title">{sim.title}</h3>

                    {sim.description && (
                      <p className="exam-card-desc">{sim.description}</p>
                    )}

                    <div className="exam-card-footer">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setActiveSim(sim)}
                      >
                        <Play size={14} />
                        <span>{isBn ? 'চালু করুন' : 'Launch'}</span>
                      </button>

                      {sim.isDemo && (
                        <div className="exam-admin-btns">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            title={isBn ? 'নতুন ফোল্ডারে কপি করুন' : 'Copy to a Simulation Folder'}
                            onClick={() =>
                              setTransferState({
                                sim,
                                source: { kind: 'demo' },
                                initialMode: 'copy',
                              })
                            }
                          >
                            <ArrowRightLeft size={14} />
                            <span>{isBn ? 'কপি করুন' : 'Copy To'}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            title={isBn ? 'কোড কপি করে এডিট করুন' : 'Duplicate & Edit HTML'}
                            onClick={() => {
                              setEditingSim(sim);
                              setCreatorOpen(true);
                            }}
                          >
                            <Copy size={14} />
                            <span>{isBn ? 'কপি ও এডিট' : 'Remix Code'}</span>
                          </button>
                        </div>
                      )}

                      {canManage && (
                        <div className="exam-admin-btns">
                          <button
                            type="button"
                            className="icon-btn"
                            title={isBn ? 'মুভ / কপি করুন' : 'Move / Copy'}
                            aria-label={isBn ? 'মুভ / কপি করুন' : 'Move / Copy'}
                            onClick={() =>
                              setTransferState({
                                sim,
                                source: isLocal
                                  ? { kind: 'main-local' }
                                  : { kind: 'main-cloud' },
                                initialMode: 'move',
                              })
                            }
                          >
                            <ArrowRightLeft size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditingSim(sim);
                              setCreatorOpen(true);
                            }}
                          >
                            <Code2 size={14} />
                            <span>{isBn ? 'এডিট HTML' : 'Edit HTML'}</span>
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={isBn ? 'মুছুন' : 'Delete'}
                            style={{ color: 'var(--danger)' }}
                            onClick={() => void handleDeleteSimulation(sim)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : visibleFolders.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <FlaskConical size={28} />
              </div>
              <h3>
                {searchQuery
                  ? isBn
                    ? 'কোনো সিমুলেশন পাওয়া যায়নি'
                    : 'No matching simulations'
                  : isBn
                    ? 'এই ফোল্ডারে কোনো সিমুলেশন নেই'
                    : 'No simulations in this folder yet'}
              </h3>
              <p className="muted-text">
                {isBn
                  ? '"HTML সিমুলেশন যোগ করুন" বাটনে ক্লিক করে সরাসরি HTML কোড লিখে বা পেস্ট করে যোগ করুন।'
                  : 'Click "Add HTML Simulation" to write or paste an interactive HTML simulation.'}
              </p>
            </div>
          ) : null}
        </>
      )}

      {/* Modals */}
      {folderModalOpen && (
        <SimulationFolderModal
          lang={lang}
          editingFolder={editingFolder}
          defaultParentId={currentFolderId}
          folders={combinedFolders}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onClose={() => {
            setFolderModalOpen(false);
            setEditingFolder(null);
          }}
          onSaved={(newFolderId) => {
            setFolderModalOpen(false);
            setEditingFolder(null);
            if (!editingFolder && newFolderId) {
              setCurrentFolderId(newFolderId);
            }
            void loadData();
          }}
        />
      )}

      {creatorOpen && (
        <SimulationCreatorModal
          lang={lang}
          editingSimulation={editingSim}
          folders={combinedFolders}
          defaultFolderId={currentFolderId}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onClose={() => {
            setCreatorOpen(false);
            setEditingSim(null);
          }}
          onSaved={() => {
            setCreatorOpen(false);
            setEditingSim(null);
            void loadData();
          }}
        />
      )}

      {activeSim && (
        <SimulationPlayerModal
          lang={lang}
          simulation={activeSim}
          canEdit={!activeSim.isDemo && (Boolean(activeSim.isLocalOnly) || isAdmin)}
          onEdit={(simToEdit) => {
            setActiveSim(null);
            setEditingSim(simToEdit);
            setCreatorOpen(true);
          }}
          onClose={() => setActiveSim(null)}
        />
      )}

      {transferState && (
        <SimulationMoveCopyModal
          lang={lang}
          simulation={transferState.sim}
          source={transferState.source}
          initialMode={transferState.initialMode}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onClose={() => setTransferState(null)}
          onCompleted={({ mode, destinationName }) => {
            setTransferState(null);
            void loadData();
            window.dispatchEvent(
              new CustomEvent('lib:home-sim-toast', {
                detail: {
                  message:
                    mode === 'move'
                      ? isBn
                        ? `সিমুলেশনটি "${destinationName}"-এ মুভ হয়েছে!`
                        : `Simulation moved to "${destinationName}"!`
                      : isBn
                        ? `সিমুলেশনটি "${destinationName}"-এ কপি হয়েছে!`
                        : `Simulation copied to "${destinationName}"!`,
                  kind: 'success',
                },
              })
            );
          }}
        />
      )}

      {/* Reference user unobtrusively to keep auth state clean */}
      {isAdmin && user ? null : null}
    </div>
  );
};
