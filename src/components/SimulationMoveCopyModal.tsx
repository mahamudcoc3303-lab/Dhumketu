import React, { useEffect, useMemo, useState } from 'react';
import {
  HomeSimFolderRecord,
  getShortAppsScriptLabel,
} from '../utils/homeSimFolderHelper';
import {
  SimulationFolderRecord,
  SimulationRecord,
} from '../utils/simulationHelper';
import {
  broadcastSimDataChanged,
  deleteRemoteSimulation,
  fetchHomeSimFolders,
  fetchRemoteSimFolderData,
  fetchRemoteSimulationHtml,
  getCachedHomeSimFolders,
  saveRemoteSimulation,
} from '../appsScriptHomeSim';
import {
  deleteSimulation,
  fetchSimulationsData,
  saveSimulation,
} from '../appsScriptSimulation';
import { formatAppsScriptError } from '../appsScriptExam';
import {
  ArrowRightLeft,
  Copy,
  FolderInput,
  Loader2,
  X,
} from 'lucide-react';

export type SimulationWorkspaceSource =
  | { kind: 'main-cloud' }
  | { kind: 'main-local' }
  | { kind: 'demo' }
  | { kind: 'home-sim'; folder: HomeSimFolderRecord };

const TARGET_MAIN_CLOUD = '__main_cloud__';
const TARGET_MAIN_LOCAL = '__main_local__';

interface SimulationMoveCopyModalProps {
  lang: 'bn' | 'en';
  simulation: SimulationRecord;
  source: SimulationWorkspaceSource;
  initialMode?: 'copy' | 'move';
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onClose: () => void;
  onCompleted: (result: {
    mode: 'copy' | 'move';
    destinationName: string;
    movedOutOfSource: boolean;
  }) => void;
}

export const SimulationMoveCopyModal: React.FC<SimulationMoveCopyModalProps> = ({
  lang,
  simulation,
  source,
  initialMode,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onClose,
  onCompleted,
}) => {
  const isBn = lang === 'bn';
  const canMove = source.kind !== 'demo';
  const [mode, setMode] = useState<'copy' | 'move'>(
    canMove ? initialMode || 'move' : 'copy'
  );
  const [title, setTitle] = useState(simulation.title || '');

  const [homeFolders, setHomeFolders] = useState<HomeSimFolderRecord[]>([]);
  const [loadingTargets, setLoadingTargets] = useState(true);

  const defaultTargetKey = useMemo(() => {
    if (source.kind === 'home-sim') return source.folder.id;
    if (source.kind === 'main-local') return TARGET_MAIN_LOCAL;
    return TARGET_MAIN_CLOUD;
  }, [source]);

  const [targetKey, setTargetKey] = useState<string>('');
  const [subFolders, setSubFolders] = useState<SimulationFolderRecord[]>([]);
  const [loadingSubFolders, setLoadingSubFolders] = useState(false);
  const [targetSubFolderId, setTargetSubFolderId] = useState<string>('');
  const [subFolderErr, setSubFolderErr] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState('');

  // Load available Home Simulation Folders (show cached immediately, then refresh)
  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingTargets(true);
      try {
        const cached = await getCachedHomeSimFolders();
        if (active && cached.length > 0) {
          setHomeFolders(cached);
        }
        const fresh = await fetchHomeSimFolders();
        if (active) {
          setHomeFolders(fresh);
          setTargetKey((prev) => {
            if (prev) return prev;
            // Smart default: if coming from Main Simulations and new Home folders exist, preselect first one
            if (
              (source.kind === 'main-cloud' ||
                source.kind === 'main-local' ||
                source.kind === 'demo') &&
              fresh.length > 0
            ) {
              return fresh[0].id;
            }
            // If coming from a Home folder and there's another one, preselect the first other one
            if (source.kind === 'home-sim') {
              const other = fresh.find((f) => f.id !== source.folder.id);
              if (other) return other.id;
              return source.folder.id;
            }
            return defaultTargetKey;
          });
        }
      } catch {
        if (active) {
          setTargetKey((prev) => prev || defaultTargetKey);
        }
      } finally {
        if (active) setLoadingTargets(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [source, defaultTargetKey]);

  const selectedHomeFolder = useMemo(
    () => homeFolders.find((f) => f.id === targetKey) || null,
    [homeFolders, targetKey]
  );

  const isSameWorkspace =
    (source.kind === 'main-cloud' && targetKey === TARGET_MAIN_CLOUD) ||
    (source.kind === 'main-local' && targetKey === TARGET_MAIN_LOCAL) ||
    (source.kind === 'home-sim' && targetKey === source.folder.id);

  // Auto-load destination sub-folders whenever targetKey changes
  useEffect(() => {
    if (!targetKey) return;
    let active = true;
    setSubFolderErr('');
    setLoadingSubFolders(true);
    setTargetSubFolderId('');
    (async () => {
      try {
        if (targetKey === TARGET_MAIN_CLOUD || targetKey === TARGET_MAIN_LOCAL) {
          const data = await fetchSimulationsData();
          if (!active) return;
          setSubFolders(
            targetKey === TARGET_MAIN_CLOUD
              ? data.cloudFolders
              : data.localFolders
          );
        } else {
          const destFolder = homeFolders.find((f) => f.id === targetKey);
          if (!destFolder) {
            if (active) setSubFolders([]);
            return;
          }
          const remote = await fetchRemoteSimFolderData(destFolder.appsScriptUrl);
          if (!active) return;
          setSubFolders(remote.folders);
        }
      } catch (err) {
        if (active) {
          setSubFolders([]);
          setSubFolderErr(formatAppsScriptError(err, lang));
        }
      } finally {
        if (active) setLoadingSubFolders(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [targetKey, homeFolders, lang]);

  // Suggest "(Copy)" title suffix when copying into the exact same folder & sub-folder
  useEffect(() => {
    if (
      mode === 'copy' &&
      isSameWorkspace &&
      (simulation.folderId || '') === targetSubFolderId
    ) {
      if (title === simulation.title) {
        setTitle(`${simulation.title} (Copy)`);
      }
    } else if (mode === 'move' && title === `${simulation.title} (Copy)`) {
      setTitle(simulation.title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isSameWorkspace, targetSubFolderId]);

  const targetDisplayName = useMemo(() => {
    if (targetKey === TARGET_MAIN_CLOUD) {
      return isBn ? 'মূল সিমুলেশন (ক্লাউড)' : 'Main Simulations (Cloud)';
    }
    if (targetKey === TARGET_MAIN_LOCAL) {
      return isBn ? 'মূল সিমুলেশন (এই ডিভাইস)' : 'Main Simulations (This Device)';
    }
    if (selectedHomeFolder) {
      const sub = subFolders.find((s) => s.id === targetSubFolderId);
      return sub
        ? `${selectedHomeFolder.name} / ${sub.name}`
        : selectedHomeFolder.name;
    }
    return '';
  }, [targetKey, selectedHomeFolder, subFolders, targetSubFolderId, isBn]);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError(isBn ? 'সিমুলেশনের নাম লিখুন।' : 'Simulation title is required.');
      return;
    }
    if (!targetKey) {
      setError(isBn ? 'গন্তব্য ফোল্ডার নির্বাচন করুন।' : 'Please choose a destination folder.');
      return;
    }

    const needsAdmin =
      targetKey !== TARGET_MAIN_LOCAL ||
      (mode === 'move' && (source.kind === 'main-cloud' || source.kind === 'home-sim'));

    if (needsAdmin && !isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }

    // Check no-op move to exact same location
    if (
      mode === 'move' &&
      isSameWorkspace &&
      (simulation.folderId || '') === targetSubFolderId &&
      cleanTitle === simulation.title
    ) {
      setError(
        isBn
          ? 'এটি ইতিমধ্যেই এই ফোল্ডারে আছে। অন্য ফোল্ডার বা সাব-ফোল্ডার নির্বাচন করুন।'
          : 'This simulation is already in that exact folder.'
      );
      return;
    }

    setSubmitting(true);
    try {
      // 1. Ensure full HTML content is loaded
      let htmlContent = (simulation.htmlContent || '').trim();
      if (!htmlContent && source.kind === 'home-sim') {
        setStatusText(
          isBn ? 'HTML কোড লোড হচ্ছে...' : 'Loading simulation HTML...'
        );
        htmlContent = await fetchRemoteSimulationHtml(
          source.folder.appsScriptUrl,
          simulation.id
        );
      }
      if (!htmlContent) {
        throw new Error(
          isBn
            ? 'এই সিমুলেশনের HTML কোড পাওয়া যায়নি।'
            : 'No HTML content found for this simulation.'
        );
      }

      // 2. Save to destination (reuse simId ONLY when moving inside same workspace)
      const keepSameId = mode === 'move' && isSameWorkspace;
      const commonPayload = {
        simId: keepSameId ? simulation.id : undefined,
        title: cleanTitle,
        subject: simulation.subject || 'Science',
        folderId: targetSubFolderId,
        description: simulation.description || '',
        htmlContent,
      };

      if (targetKey === TARGET_MAIN_CLOUD) {
        setStatusText(
          isBn
            ? 'মূল সিমুলেশন (ক্লাউড)-এ সংরক্ষণ হচ্ছে...'
            : 'Saving to Main Simulations (Cloud)...'
        );
        await saveSimulation({ ...commonPayload, storageScope: 'cloud' });
      } else if (targetKey === TARGET_MAIN_LOCAL) {
        setStatusText(
          isBn
            ? 'এই ডিভাইসে সংরক্ষণ হচ্ছে...'
            : 'Saving to This Device...'
        );
        await saveSimulation({ ...commonPayload, storageScope: 'local' });
      } else if (selectedHomeFolder) {
        setStatusText(
          isBn
            ? `"${selectedHomeFolder.name}" শিটে আপলোড হচ্ছে...`
            : `Uploading to "${selectedHomeFolder.name}"...`
        );
        await saveRemoteSimulation(
          selectedHomeFolder.appsScriptUrl,
          commonPayload,
          (done, total) => {
            if (total > 1) {
              setStatusText(
                isBn
                  ? `"${selectedHomeFolder.name}" শিটে আপলোড হচ্ছে (${done}/${total} খণ্ড)...`
                  : `Uploading chunk ${done}/${total} to "${selectedHomeFolder.name}"...`
              );
            }
          }
        );
      } else {
        throw new Error(
          isBn
            ? 'নির্বাচিত গন্তব্য ফোল্ডারটি পাওয়া যায়নি।'
            : 'Selected destination folder was not found.'
        );
      }

      // 3. If Moving across DIFFERENT workspaces, delete from source only AFTER destination succeeded
      const movedOutOfSource = mode === 'move' && !isSameWorkspace;
      if (movedOutOfSource) {
        setStatusText(
          isBn ? 'পুরোনো অবস্থান থেকে সরানো হচ্ছে...' : 'Removing from old location...'
        );
        if (source.kind === 'main-cloud') {
          await deleteSimulation(simulation.id, 'cloud');
        } else if (source.kind === 'main-local') {
          await deleteSimulation(simulation.id, 'local');
        } else if (source.kind === 'home-sim') {
          await deleteRemoteSimulation(source.folder.appsScriptUrl, simulation.id);
        }
      }

      broadcastSimDataChanged(selectedHomeFolder?.appsScriptUrl || '');
      onCompleted({
        mode,
        destinationName: targetDisplayName,
        movedOutOfSource: movedOutOfSource || (mode === 'move' && isSameWorkspace),
      });
    } catch (err) {
      setError(formatAppsScriptError(err, lang));
    } finally {
      setSubmitting(false);
      setStatusText('');
    }
  }

  return (
    <div
      className="exam-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sim-transfer-title"
    >
      <div className="exam-modal-shell exam-modal-compact" id="sim-move-copy-modal">
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {mode === 'move' ? (
              <FolderInput size={20} style={{ color: 'var(--accent)' }} />
            ) : (
              <Copy size={20} style={{ color: 'var(--accent)' }} />
            )}
            <h2 id="sim-transfer-title" className="sheet-title">
              {isBn
                ? 'সিমুলেশন মুভ / কপি করুন'
                : 'Move / Copy Simulation'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
          >
            <X size={20} />
          </button>
        </div>

        <form className="exam-modal-body" onSubmit={(e) => void handleConfirm(e)}>
          {/* Mode Toggle */}
          <div className="hsf-mode-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'move'}
              className={`hsf-mode-tab ${mode === 'move' ? 'active' : ''}`}
              disabled={!canMove || submitting}
              onClick={() => setMode('move')}
            >
              <ArrowRightLeft size={14} />
              <span>{isBn ? 'মুভ করুন (Move)' : 'Move'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'copy'}
              className={`hsf-mode-tab ${mode === 'copy' ? 'active' : ''}`}
              disabled={submitting}
              onClick={() => setMode('copy')}
            >
              <Copy size={14} />
              <span>{isBn ? 'কপি করুন (Copy)' : 'Copy'}</span>
            </button>
          </div>

          <p className="field-hint" style={{ marginTop: -4 }}>
            {mode === 'move'
              ? isBn
                ? 'নতুন ফোল্ডারে সেভ নিশ্চিত হওয়ার পরই পুরোনো জায়গা থেকে সরানো হবে।'
                : 'The simulation is saved to the destination first before being removed from the source.'
              : isBn
                ? 'পুরোনো সিমুলেশনটি ঠিক রেখে নতুন ফোল্ডারে একটি কপি তৈরি হবে।'
                : 'Creates an independent copy in the destination while keeping the original intact.'}
          </p>

          {/* Title */}
          <div className="field-group">
            <label className="field-label" htmlFor="sim-transfer-name">
              {isBn ? 'সিমুলেশনের নাম' : 'Simulation Title'}
            </label>
            <input
              id="sim-transfer-name"
              type="text"
              className="text-input"
              value={title}
              disabled={submitting}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          {/* Destination Workspace / Home Simulation Folder */}
          <div className="field-group">
            <label className="field-label" htmlFor="sim-transfer-target">
              {isBn
                ? 'কোন ফোল্ডার / শিটে নেবেন?'
                : 'Destination Folder / Sheet'}
            </label>
            {loadingTargets && !targetKey ? (
              <div className="muted-text" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Loader2 size={14} className="spin-icon" />
                <span>{isBn ? 'ফোল্ডার তালিকা লোড হচ্ছে...' : 'Loading folders...'}</span>
              </div>
            ) : (
              <select
                id="sim-transfer-target"
                className="text-input"
                value={targetKey}
                disabled={submitting}
                onChange={(e) => setTargetKey(e.target.value)}
              >
                {homeFolders.length > 0 && (
                  <optgroup
                    label={
                      isBn
                        ? 'হোম সিমুলেশন ফোল্ডার (আলাদা Apps Script শিট)'
                        : 'Home Simulation Folders (Dedicated Sheets)'
                    }
                  >
                    {homeFolders.map((hf) => (
                      <option key={hf.id} value={hf.id}>
                        {hf.name} ({getShortAppsScriptLabel(hf.appsScriptUrl)})
                        {source.kind === 'home-sim' && source.folder.id === hf.id
                          ? isBn
                            ? ' — বর্তমান'
                            : ' — Current'
                          : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup
                  label={isBn ? 'মূল সিমুলেশন সেকশন' : 'Main Simulations Section'}
                >
                  <option value={TARGET_MAIN_CLOUD}>
                    {isBn ? 'মূল সিমুলেশন (ক্লাউড সিঙ্ক)' : 'Main Simulations (Cloud Sync)'}
                    {source.kind === 'main-cloud'
                      ? isBn
                        ? ' — বর্তমান'
                        : ' — Current'
                      : ''}
                  </option>
                  <option value={TARGET_MAIN_LOCAL}>
                    {isBn ? 'মূল সিমুলেশন (এই ডিভাইস)' : 'Main Simulations (This Device)'}
                    {source.kind === 'main-local'
                      ? isBn
                        ? ' — বর্তমান'
                        : ' — Current'
                      : ''}
                  </option>
                </optgroup>
              </select>
            )}
          </div>

          {/* Destination Sub-folder */}
          <div className="field-group">
            <label className="field-label" htmlFor="sim-transfer-subfolder">
              {isBn
                ? 'সাব-ফোল্ডার (ঐচ্ছিক)'
                : 'Sub-folder (Optional)'}
            </label>
            <select
              id="sim-transfer-subfolder"
              className="text-input"
              value={targetSubFolderId}
              disabled={submitting || loadingSubFolders}
              onChange={(e) => setTargetSubFolderId(e.target.value)}
            >
              <option value="">
                {loadingSubFolders
                  ? isBn
                    ? 'সাব-ফোল্ডার লোড হচ্ছে...'
                    : 'Loading sub-folders...'
                  : isBn
                    ? 'মূল / হোম (Root)'
                    : 'Root (Top Level)'}
              </option>
              {subFolders.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
            {subFolderErr && (
              <p className="field-hint" style={{ color: 'var(--warning, #d97706)' }}>
                {subFolderErr}
              </p>
            )}
          </div>

          {statusText && (
            <div className="sim-target-note" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Loader2 size={15} className="spin-icon" />
              <span>{statusText}</span>
            </div>
          )}

          {error && <div className="field-error">{error}</div>}

          <div className="btn-row" style={{ marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={onClose}
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              id="btn-confirm-sim-transfer"
              className="btn btn-primary"
              disabled={submitting || !targetKey}
            >
              {submitting ? (
                <>
                  <Loader2 size={15} className="spin-icon" />
                  <span>{isBn ? 'চলছে...' : 'Working...'}</span>
                </>
              ) : mode === 'move' ? (
                isBn ? 'মুভ সম্পন্ন করুন' : 'Move Here'
              ) : (
                isBn ? 'কপি সম্পন্ন করুন' : 'Copy Here'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
