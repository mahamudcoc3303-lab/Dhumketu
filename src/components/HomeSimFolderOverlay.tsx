import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HomeSimFolderRecord,
  getShortAppsScriptLabel,
} from '../utils/homeSimFolderHelper';
import {
  SimulationFolderRecord,
  SimulationRecord,
  buildSimFolderBreadcrumbs,
  countSimsInFolderTree,
  filterSimulationsForView,
} from '../utils/simulationHelper';
import {
  RemoteSimulationMeta,
  deleteRemoteSimFolder,
  deleteRemoteSimulation,
  fetchRemoteSimFolderData,
  fetchRemoteSimulationHtml,
  fetchSimSubFolderLogos,
  saveRemoteSimFolder,
  saveRemoteSimulation,
} from '../appsScriptHomeSim';
import { formatAppsScriptError } from '../appsScriptExam';
import { isValidSimLogoUrl } from '../utils/logoHelper';
import { SimulationCreatorModal } from './SimulationCreatorModal';
import { SimulationFolderModal } from './SimulationFolderModal';
import { SimulationMoveCopyModal } from './SimulationMoveCopyModal';
import { SimulationPlayerModal } from './SimulationPlayerModal';
import {
  ArrowLeft,
  ArrowRightLeft,
  ChevronRight,
  Code2,
  Edit3,
  FlaskConical,
  Folder,
  FolderPlus,
  Home,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';

interface HomeSimFolderOverlayProps {
  lang: 'bn' | 'en';
  folder: HomeSimFolderRecord;
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onEditFolderSettings: (folder: HomeSimFolderRecord) => void;
  onClose: () => void;
}

export const HomeSimFolderOverlay: React.FC<HomeSimFolderOverlayProps> = ({
  lang,
  folder,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onEditFolderSettings,
  onClose,
}) => {
  const isBn = lang === 'bn';

  const [subFolders, setSubFolders] = useState<SimulationFolderRecord[]>([]);
  const [simulations, setSimulations] = useState<RemoteSimulationMeta[]>([]);
  const [currentSubFolderId, setCurrentSubFolderId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [busySimId, setBusySimId] = useState('');

  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingSim, setEditingSim] = useState<SimulationRecord | null>(null);
  const [subFolderModalOpen, setSubFolderModalOpen] = useState(false);
  const [editingSubFolder, setEditingSubFolder] = useState<SimulationFolderRecord | null>(null);
  const [activeSim, setActiveSim] = useState<SimulationRecord | null>(null);
  const [transferSim, setTransferSim] = useState<RemoteSimulationMeta | null>(null);

  const loadFolderContents = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [res, logoMap] = await Promise.all([
        fetchRemoteSimFolderData(folder.appsScriptUrl),
        fetchSimSubFolderLogos().catch(() => ({} as Record<string, string>)),
      ]);
      const mergedFolders = res.folders.map((sub) => ({
        ...sub,
        logo: isValidSimLogoUrl(logoMap[sub.id])
          ? logoMap[sub.id]
          : sub.logo || '',
      }));
      setSubFolders(mergedFolders);
      setSimulations(res.simulations);
      setFromCache(res.fromCache);
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setLoading(false);
    }
  }, [folder.appsScriptUrl, lang]);

  useEffect(() => {
    void loadFolderContents();
  }, [loadFolderContents]);

  useEffect(() => {
    const onSimChanged = (evt: Event) => {
      const targetUrl = (evt as CustomEvent<{ targetUrl?: string }>).detail?.targetUrl || '';
      if (!targetUrl || targetUrl === folder.appsScriptUrl) {
        void loadFolderContents();
      }
    };
    window.addEventListener('lib:sim-data-changed', onSimChanged);
    return () => window.removeEventListener('lib:sim-data-changed', onSimChanged);
  }, [folder.appsScriptUrl, loadFolderContents]);

  const breadcrumbs = useMemo(
    () => buildSimFolderBreadcrumbs(currentSubFolderId, subFolders),
    [currentSubFolderId, subFolders]
  );

  const { visibleFolders, visibleSimulations } = useMemo(
    () => filterSimulationsForView(subFolders, simulations, currentSubFolderId, searchQuery),
    [subFolders, simulations, currentSubFolderId, searchQuery]
  );

  const ensureSimHtml = useCallback(
    async (sim: RemoteSimulationMeta): Promise<SimulationRecord | null> => {
      if (sim.htmlContent && sim.htmlContent.trim()) {
        return sim;
      }
      setBusySimId(sim.id);
      setErrorMsg('');
      try {
        const html = await fetchRemoteSimulationHtml(folder.appsScriptUrl, sim.id);
        setSimulations((prev) =>
          prev.map((item) =>
            item.id === sim.id
              ? { ...item, htmlContent: html, htmlLoaded: true, htmlLength: html.length }
              : item
          )
        );
        return { ...sim, htmlContent: html };
      } catch (err) {
        setErrorMsg(formatAppsScriptError(err, lang));
        return null;
      } finally {
        setBusySimId('');
      }
    },
    [folder.appsScriptUrl, lang]
  );

  async function handleLaunch(sim: RemoteSimulationMeta) {
    const full = await ensureSimHtml(sim);
    if (full) setActiveSim(full);
  }

  async function handleEditSim(sim: RemoteSimulationMeta) {
    if (!isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }
    const full = await ensureSimHtml(sim);
    if (full) {
      setEditingSim(full);
      setCreatorOpen(true);
    }
  }

  async function handleDeleteSim(sim: RemoteSimulationMeta) {
    if (!isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }
    setErrorMsg('');
    try {
      await deleteRemoteSimulation(folder.appsScriptUrl, sim.id);
      await loadFolderContents();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    }
  }

  async function handleDeleteSubFolder(sub: SimulationFolderRecord) {
    if (!isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }
    setErrorMsg('');
    try {
      await deleteRemoteSimFolder(folder.appsScriptUrl, sub.id);
      if (currentSubFolderId === sub.id) {
        setCurrentSubFolderId(sub.parentId || '');
      }
      await loadFolderContents();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    }
  }

  const sheetTag = getShortAppsScriptLabel(folder.appsScriptUrl);

  return (
    <div
      className="home-sim-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-sim-overlay-title"
    >
      <header className="home-sim-topbar">
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label={isBn ? 'হোমে ফিরুন' : 'Back to Home'}
        >
          <ArrowLeft size={20} />
        </button>

        {isValidSimLogoUrl(folder.logo) && (
          <img
            src={folder.logo}
            alt=""
            className="home-sim-header-logo"
          />
        )}

        <div className="home-sim-heading">
          <h1 id="home-sim-overlay-title" className="home-sim-title">
            {folder.name}
          </h1>
          <div className="home-sim-subtitle tabular-text">
            <span>{sheetTag}</span>
            {fromCache && (
              <>
                <span aria-hidden="true">·</span>
                <span>{isBn ? 'অফলাইন ক্যাশ' : 'Offline Cache'}</span>
              </>
            )}
            {folder.description && (
              <>
                <span aria-hidden="true">·</span>
                <span className="sim-player-desc">{folder.description}</span>
              </>
            )}
          </div>
        </div>

        <div className="home-sim-top-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => void loadFolderContents()}
            disabled={loading}
            title={isBn ? 'রিফ্রেশ' : 'Refresh'}
            aria-label={isBn ? 'রিফ্রেশ' : 'Refresh'}
          >
            <RefreshCw size={18} className={loading ? 'spin-icon' : ''} />
          </button>

          {isAdminSignedIn && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => onEditFolderSettings(folder)}
              title={isBn ? 'ফোল্ডার ও Apps Script লিংক সম্পাদনা' : 'Folder & Apps Script Settings'}
              aria-label={isBn ? 'ফোল্ডার সেটিংস' : 'Folder settings'}
            >
              <Settings size={18} />
            </button>
          )}
        </div>
      </header>

      <div className="home-sim-body">
        {/* Action Bar */}
        <div className="sim-toolbar" style={{ justifyContent: 'space-between' }}>
          <div className="search-wrap" style={{ flex: 1, minWidth: 190 }}>
            <Search size={17} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              className="search-input"
              placeholder={
                isBn
                  ? 'এই ফোল্ডারের সিমুলেশন খুঁজুন...'
                  : 'Search simulations in this folder...'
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

          {isAdminSignedIn && (
            <div className="exams-header-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditingSubFolder(null);
                  setSubFolderModalOpen(true);
                }}
              >
                <FolderPlus size={15} />
                <span>{isBn ? 'সাব-ফোল্ডার' : 'Sub-folder'}</span>
              </button>
              <button
                type="button"
                id="btn-add-home-sim-item"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditingSim(null);
                  setCreatorOpen(true);
                }}
              >
                <Plus size={15} />
                <span>{isBn ? 'HTML সিমুলেশন যোগ করুন' : 'Add HTML Simulation'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Sub-folder Breadcrumbs */}
        {!searchQuery && subFolders.length > 0 && (
          <nav className="breadcrumbs sim-breadcrumbs" aria-label="Simulation Sub-folders">
            <button
              type="button"
              className={`crumb-btn ${currentSubFolderId === '' ? 'active' : ''}`}
              onClick={() => setCurrentSubFolderId('')}
            >
              <Home size={14} />
              <span>{folder.name}</span>
            </button>
            {breadcrumbs.map((sub) => (
              <React.Fragment key={sub.id}>
                <ChevronRight size={14} className="muted-text" aria-hidden="true" />
                <button
                  type="button"
                  className={`crumb-btn ${currentSubFolderId === sub.id ? 'active' : ''}`}
                  onClick={() => setCurrentSubFolderId(sub.id)}
                >
                  {sub.name}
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
          <div className="empty-state">
            <div className="spinner" />
            <p className="muted-text">
              {isBn
                ? 'আলাদা Google Sheet থেকে সিমুলেশন লোড হচ্ছে...'
                : 'Loading simulations from dedicated Google Sheet...'}
            </p>
          </div>
        ) : (
          <>
            {/* Sub-folders Grid */}
            {visibleFolders.length > 0 && (
              <div className="exam-folders-grid">
                {visibleFolders.map((sub) => {
                  const count = countSimsInFolderTree(sub.id, subFolders, simulations);
                  return (
                    <div key={sub.id} className="exam-folder-card">
                      <button
                        type="button"
                        className="exam-folder-main"
                        onClick={() => setCurrentSubFolderId(sub.id)}
                      >
                        <div className="exam-folder-icon">
                          {isValidSimLogoUrl(sub.logo) ? (
                            <img src={sub.logo} alt="" className="exam-folder-logo-img" />
                          ) : (
                            <Folder size={22} />
                          )}
                        </div>
                        <div className="exam-folder-text">
                          <div className="exam-folder-name">{sub.name}</div>
                          <div className="exam-folder-meta tabular-text">
                            <span>
                              {count} {isBn ? 'টি সিমুলেশন' : count === 1 ? 'simulation' : 'simulations'}
                            </span>
                          </div>
                          {sub.description && (
                            <div className="exam-folder-desc">{sub.description}</div>
                          )}
                        </div>
                      </button>

                      {isAdminSignedIn && (
                        <div className="exam-folder-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title={isBn ? 'ফোল্ডার এডিট' : 'Edit folder'}
                            aria-label={isBn ? 'ফোল্ডার এডিট' : 'Edit folder'}
                            onClick={() => {
                              setEditingSubFolder(sub);
                              setSubFolderModalOpen(true);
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
                            onClick={() => void handleDeleteSubFolder(sub)}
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
                {visibleSimulations.map((simItem) => {
                  const sim = simItem as RemoteSimulationMeta;
                  const byteLen = sim.htmlLength || sim.htmlContent.length || 0;
                  const sizeText =
                    byteLen >= 1024 * 1024
                      ? `${(byteLen / (1024 * 1024)).toFixed(2)} MB`
                      : byteLen > 0
                        ? `${Math.max(1, Math.round(byteLen / 1024))} KB`
                        : 'HTML';
                  const isBusy = busySimId === sim.id;

                  return (
                    <article key={sim.id} className="exam-card sim-card">
                      <div className="sim-card-meta-line tabular-text">
                        <span>{sim.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sizeText} HTML</span>
                        {sim.chunkCount && sim.chunkCount > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {sim.chunkCount} {isBn ? 'খণ্ড' : 'chunks'}
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="exam-card-title">{sim.title}</h3>

                      {sim.description && (
                        <p className="exam-card-desc">{sim.description}</p>
                      )}

                      <div className="exam-card-footer">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isBusy}
                          onClick={() => void handleLaunch(sim)}
                        >
                          {isBusy ? (
                            <Loader2 size={14} className="spin-icon" />
                          ) : (
                            <Play size={14} />
                          )}
                          <span>{isBn ? 'চালু করুন' : 'Launch'}</span>
                        </button>

                        {isAdminSignedIn && (
                          <div className="exam-admin-btns">
                            <button
                              type="button"
                              className="icon-btn"
                              disabled={isBusy}
                              title={isBn ? 'মুভ / কপি করুন' : 'Move / Copy'}
                              aria-label={isBn ? 'মুভ / কপি করুন' : 'Move / Copy'}
                              onClick={() => setTransferSim(sim)}
                            >
                              <ArrowRightLeft size={16} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={isBusy}
                              onClick={() => void handleEditSim(sim)}
                            >
                              <Code2 size={14} />
                              <span>{isBn ? 'এডিট HTML' : 'Edit HTML'}</span>
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={isBn ? 'মুছুন' : 'Delete'}
                              style={{ color: 'var(--danger)' }}
                              onClick={() => void handleDeleteSim(sim)}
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
                      ? 'এই ফোল্ডারে এখনো কোনো সিমুলেশন নেই'
                      : 'No simulations in this folder yet'}
                </h3>
                <p className="muted-text">
                  {isAdminSignedIn
                    ? isBn
                      ? '"HTML সিমুলেশন যোগ করুন" বাটনে ক্লিক করে সরাসরি এই ফোল্ডারের আলাদা Google Sheet-এ HTML সিমুলেশন সেভ করুন।'
                      : 'Click "Add HTML Simulation" to save an interactive HTML lab directly to this folder’s dedicated Google Sheet.'
                    : isBn
                      ? 'এই ফোল্ডারে অ্যাডমিন সিমুলেশন যোগ করলে এখানে দেখা যাবে।'
                      : 'Simulations added to this folder by the admin will appear here.'}
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Sub-folder Modal (reuses SimulationFolderModal) */}
      {subFolderModalOpen && (
        <SimulationFolderModal
          lang={lang}
          editingFolder={editingSubFolder}
          defaultParentId={currentSubFolderId}
          folders={subFolders}
          isAdminSignedIn={isAdminSignedIn}
          onRequestAdminSignIn={onRequestAdminSignIn}
          onSaveRemote={(input) => saveRemoteSimFolder(folder.appsScriptUrl, input)}
          onClose={() => {
            setSubFolderModalOpen(false);
            setEditingSubFolder(null);
          }}
          onSaved={(newId) => {
            setSubFolderModalOpen(false);
            setEditingSubFolder(null);
            if (!editingSubFolder && newId) {
              setCurrentSubFolderId(newId);
            }
            void loadFolderContents();
          }}
        />
      )}

      {/* Simulation Creator / Editor Modal (reuses exact SimulationCreatorModal) */}
      {creatorOpen && (
        <SimulationCreatorModal
          lang={lang}
          editingSimulation={editingSim}
          folders={subFolders}
          defaultFolderId={currentSubFolderId}
          isAdminSignedIn={isAdminSignedIn}
          onRequestAdminSignIn={onRequestAdminSignIn}
          remoteSheetLabel={folder.name}
          onSaveRemote={(input, onProgress) =>
            saveRemoteSimulation(folder.appsScriptUrl, input, onProgress)
          }
          onClose={() => {
            setCreatorOpen(false);
            setEditingSim(null);
          }}
          onSaved={() => {
            setCreatorOpen(false);
            setEditingSim(null);
            void loadFolderContents();
          }}
        />
      )}

      {/* Simulation Player Modal (reuses exact SimulationPlayerModal) */}
      {activeSim && (
        <SimulationPlayerModal
          lang={lang}
          simulation={activeSim}
          canEdit={isAdminSignedIn}
          onEdit={(simToEdit) => {
            setActiveSim(null);
            setEditingSim(simToEdit);
            setCreatorOpen(true);
          }}
          onClose={() => setActiveSim(null)}
        />
      )}

      {/* Move / Copy Simulation Modal */}
      {transferSim && (
        <SimulationMoveCopyModal
          lang={lang}
          simulation={transferSim}
          source={{ kind: 'home-sim', folder }}
          initialMode="move"
          isAdminSignedIn={isAdminSignedIn}
          onRequestAdminSignIn={onRequestAdminSignIn}
          onClose={() => setTransferSim(null)}
          onCompleted={({ mode, destinationName }) => {
            setTransferSim(null);
            void loadFolderContents();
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
    </div>
  );
};
