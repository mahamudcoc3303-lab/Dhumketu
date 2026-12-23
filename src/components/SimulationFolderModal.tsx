import React, { useMemo, useState } from 'react';
import {
  SimulationFolderRecord,
  collectSimDescendantFolderIds,
} from '../utils/simulationHelper';
import { formatAppsScriptError } from '../appsScriptExam';
import { saveSimulationFolder } from '../appsScriptSimulation';
import { FolderLogoPicker } from './FolderLogoPicker';
import { FolderPlus, X } from 'lucide-react';

interface SimulationFolderModalProps {
  lang: 'bn' | 'en';
  editingFolder?: SimulationFolderRecord | null;
  defaultParentId?: string;
  folders: SimulationFolderRecord[];
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onSaveRemote?: (input: {
    folderId?: string;
    name: string;
    parentId?: string;
    description?: string;
    logo?: string;
  }) => Promise<string>;
  onClose: () => void;
  onSaved: (folderId: string) => void;
}

export const SimulationFolderModal: React.FC<SimulationFolderModalProps> = ({
  lang,
  editingFolder,
  defaultParentId = '',
  folders,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onSaveRemote,
  onClose,
  onSaved,
}) => {
  const isBn = lang === 'bn';
  const availableFolders = useMemo(() => folders.filter((f) => !f.isDemo), [folders]);

  const forbiddenParentIds = useMemo(() => {
    if (!editingFolder) return new Set<string>();
    return collectSimDescendantFolderIds(editingFolder.id, availableFolders);
  }, [editingFolder, availableFolders]);

  const parentOptions = useMemo(
    () => availableFolders.filter((f) => !forbiddenParentIds.has(f.id)),
    [availableFolders, forbiddenParentIds]
  );

  const safeDefaultParent = useMemo(() => {
    const cand = editingFolder?.parentId ?? defaultParentId;
    if (!cand) return '';
    return parentOptions.some((f) => f.id === cand) ? cand : '';
  }, [editingFolder, defaultParentId, parentOptions]);

  const [name, setName] = useState(editingFolder?.name || '');
  const [parentId, setParentId] = useState(safeDefaultParent);
  const [description, setDescription] = useState(editingFolder?.description || '');
  const [logo, setLogo] = useState(editingFolder?.logo || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function saveWithScope(scope: 'cloud' | 'local') {
    setError('');
    const cleanName = name.trim();
    if (!cleanName) {
      setError(isBn ? 'ফোল্ডারের নাম লিখুন।' : 'Folder name is required.');
      return;
    }

    if (scope === 'cloud' && !isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }

    setSaving(true);
    try {
      if (onSaveRemote) {
        const id = await onSaveRemote({
          folderId: editingFolder?.id,
          name: cleanName,
          parentId,
          description,
          logo,
        });
        onSaved(id);
        return;
      }
      const id = await saveSimulationFolder({
        folderId: editingFolder?.id,
        name: cleanName,
        parentId,
        description,
        logo,
        storageScope: scope,
      });
      onSaved(id);
    } catch (err) {
      setError(formatAppsScriptError(err, lang));
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const isLocalEditing = editingFolder?.createdBy === 'This Device';
    void saveWithScope(isLocalEditing ? 'local' : isAdminSignedIn ? 'cloud' : 'cloud');
  }

  return (
    <div
      className="exam-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sim-folder-modal-title"
    >
      <div className="exam-modal-shell exam-modal-compact" id="sim-folder-modal">
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FolderPlus size={20} style={{ color: 'var(--accent)' }} />
            <h2 id="sim-folder-modal-title" className="sheet-title">
              {editingFolder
                ? isBn
                  ? 'সিমুলেশন ফোল্ডার সম্পাদনা'
                  : 'Edit Simulation Folder'
                : isBn
                  ? 'নতুন সিমুলেশন ফোল্ডার'
                  : 'New Simulation Folder'}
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

        <form className="exam-modal-body" onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="sf-name">
              {isBn ? 'ফোল্ডারের নাম *' : 'Folder Name *'}
            </label>
            <input
              id="sf-name"
              type="text"
              className="text-input"
              placeholder={
                isBn
                  ? 'যেমন: পদার্থবিজ্ঞান / রসায়ন / জীববিজ্ঞান'
                  : 'e.g., Physics / Chemistry / Biology'
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="sf-parent">
              {isBn ? 'প্যারেন্ট ফোল্ডার' : 'Parent Folder'}
            </label>
            <select
              id="sf-parent"
              className="text-input"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
            >
              <option value="">{isBn ? 'মূল / হোম (Root)' : 'Root (Top Level)'}</option>
              {parentOptions.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="sf-desc">
              {isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}
            </label>
            <input
              id="sf-desc"
              type="text"
              className="text-input"
              placeholder={
                isBn
                  ? 'এই ফোল্ডারে কোন বিষয়ের সিমুলেশন থাকবে...'
                  : 'Short note about simulations in this folder...'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <FolderLogoPicker
            lang={lang}
            value={logo}
            onChange={setLogo}
            variant="sub-folder"
          />

          {error && <div className="field-error">{error}</div>}

          <div className="btn-row" style={{ marginTop: 4, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            {!onSaveRemote && !isAdminSignedIn && !editingFolder && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={saving}
                onClick={() => void saveWithScope('local')}
              >
                {isBn ? 'এই ডিভাইসে সেভ করুন' : 'Save on This Device'}
              </button>
            )}
            <button
              type="submit"
              id="btn-save-sim-folder"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : editingFolder
                  ? isBn
                    ? 'আপডেট করুন'
                    : 'Update Folder'
                  : isAdminSignedIn
                    ? isBn
                      ? 'ফোল্ডার তৈরি করুন'
                      : 'Create Folder'
                    : isBn
                      ? 'অ্যাডমিন লগইন ও ক্লাউড সেভ'
                      : 'Admin Sign In & Sync'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
