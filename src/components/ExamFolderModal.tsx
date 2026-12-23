import React, { useMemo, useState } from 'react';
import {
  ExamFolderRecord,
  collectDescendantFolderIds,
} from '../utils/examHelper';
import { formatAppsScriptError, saveExamFolder } from '../appsScriptExam';
import { FolderPlus, X } from 'lucide-react';

interface ExamFolderModalProps {
  lang: 'bn' | 'en';
  editingFolder?: ExamFolderRecord | null;
  defaultParentId?: string;
  folders: ExamFolderRecord[];
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onClose: () => void;
  onSaved: (folderId: string) => void;
}

export const ExamFolderModal: React.FC<ExamFolderModalProps> = ({
  lang,
  editingFolder,
  defaultParentId = '',
  folders,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onClose,
  onSaved,
}) => {
  const isBn = lang === 'bn';
  const cloudFolders = useMemo(() => folders.filter((f) => !f.isDemo), [folders]);

  const forbiddenParentIds = useMemo(() => {
    if (!editingFolder) return new Set<string>();
    return collectDescendantFolderIds(editingFolder.id, cloudFolders);
  }, [editingFolder, cloudFolders]);

  const parentOptions = useMemo(
    () => cloudFolders.filter((f) => !forbiddenParentIds.has(f.id)),
    [cloudFolders, forbiddenParentIds]
  );

  const safeDefaultParent = useMemo(() => {
    const candidate = editingFolder?.parentId ?? defaultParentId;
    if (!candidate) return '';
    return parentOptions.some((f) => f.id === candidate) ? candidate : '';
  }, [editingFolder, defaultParentId, parentOptions]);

  const [name, setName] = useState(editingFolder?.name || '');
  const [parentId, setParentId] = useState(safeDefaultParent);
  const [description, setDescription] = useState(editingFolder?.description || '');
  const [status, setStatus] = useState<'active' | 'hidden'>(editingFolder?.status || 'active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    if (!cleanName) {
      setError(isBn ? 'ফোল্ডারের নাম লিখুন।' : 'Folder name is required.');
      return;
    }

    if (!isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }

    setSaving(true);
    try {
      const id = await saveExamFolder({
        folderId: editingFolder?.id,
        name: cleanName,
        parentId,
        description,
        status,
      });
      onSaved(id);
    } catch (err) {
      setError(formatAppsScriptError(err, lang));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="exam-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="exam-folder-modal-title">
      <div className="exam-modal-shell exam-modal-compact" id="exam-folder-modal">
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FolderPlus size={20} style={{ color: 'var(--accent)' }} />
            <h2 id="exam-folder-modal-title" className="sheet-title">
              {editingFolder
                ? isBn
                  ? 'ফোল্ডার সম্পাদনা'
                  : 'Edit Exam Folder'
                : isBn
                  ? 'নতুন পরীক্ষা ফোল্ডার'
                  : 'New Exam Folder'}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={isBn ? 'বন্ধ করুন' : 'Close'}>
            <X size={20} />
          </button>
        </div>

        <form className="exam-modal-body" onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="ef-name">
              {isBn ? 'ফোল্ডারের নাম *' : 'Folder Name *'}
            </label>
            <input
              id="ef-name"
              type="text"
              className="text-input"
              placeholder={isBn ? 'যেমন: বাংলা ১ম পত্র / অধ্যায় ভিত্তিক' : 'e.g., Bangla 1st Paper / Physics'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="ef-parent">
              {isBn ? 'প্যারেন্ট ফোল্ডার' : 'Parent Folder'}
            </label>
            <select
              id="ef-parent"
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
            <label className="field-label" htmlFor="ef-desc">
              {isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}
            </label>
            <input
              id="ef-desc"
              type="text"
              className="text-input"
              placeholder={isBn ? 'এই ফোল্ডারে কোন বিষয় বা ক্লাসের পরীক্ষা থাকবে...' : 'Short note about exams in this folder...'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="exam-status-row">
            <label className="field-label" htmlFor="ef-status">
              {isBn ? 'দৃশ্যমানতা:' : 'Visibility:'}
            </label>
            <select
              id="ef-status"
              className="sort-select"
              value={status}
              onChange={(e) => setStatus(e.target.value === 'hidden' ? 'hidden' : 'active')}
            >
              <option value="active">{isBn ? 'সক্রিয় (সবাই দেখবে)' : 'Active (Visible)'}</option>
              <option value="hidden">{isBn ? 'লুকানো (শুধু অ্যাডমিন)' : 'Hidden (Admin Only)'}</option>
            </select>
          </div>

          {error && <div className="field-error">{error}</div>}

          <div className="btn-row" style={{ marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button type="submit" id="btn-save-exam-folder" className="btn btn-primary" disabled={saving}>
              {saving
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : !isAdminSignedIn
                  ? isBn
                    ? 'অ্যাডমিন লগইন ও তৈরি করুন'
                    : 'Sign in Admin & Save'
                  : editingFolder
                    ? isBn
                      ? 'আপডেট করুন'
                      : 'Update Folder'
                    : isBn
                      ? 'ফোল্ডার তৈরি করুন'
                      : 'Create Folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
