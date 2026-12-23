import React, { useMemo, useRef, useState } from 'react';
import {
  SIM_LIMITS,
  STARTER_HTML_TEMPLATE,
  SimulationFolderRecord,
  SimulationRecord,
  chunkSimulationHtml,
  prepareSimulationSrcDoc,
} from '../utils/simulationHelper';
import { formatAppsScriptError } from '../appsScriptExam';
import { saveSimulation } from '../appsScriptSimulation';
import { Code2, Eye, FileCode2, Play, Sparkles, Trash2, Upload, X } from 'lucide-react';

interface SimulationCreatorModalProps {
  lang: 'bn' | 'en';
  editingSimulation?: SimulationRecord | null;
  folders: SimulationFolderRecord[];
  defaultFolderId?: string;
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onSaveRemote?: (
    input: {
      simId?: string;
      title: string;
      subject: string;
      folderId?: string;
      description?: string;
      htmlContent: string;
    },
    onProgress: (done: number, total: number) => void
  ) => Promise<string>;
  remoteSheetLabel?: string;
  onClose: () => void;
  onSaved: (simId: string) => void;
}

export const SimulationCreatorModal: React.FC<SimulationCreatorModalProps> = ({
  lang,
  editingSimulation,
  folders,
  defaultFolderId = '',
  isAdminSignedIn,
  onRequestAdminSignIn,
  onSaveRemote,
  remoteSheetLabel,
  onClose,
  onSaved,
}) => {
  const isBn = lang === 'bn';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nonDemoFolders = useMemo(() => folders.filter((f) => !f.isDemo), [folders]);

  const initialFolderId = useMemo(() => {
    const cand = editingSimulation?.folderId ?? defaultFolderId;
    return nonDemoFolders.some((f) => f.id === cand) ? cand : '';
  }, [editingSimulation, defaultFolderId, nonDemoFolders]);

  const isEditingNonDemo = Boolean(editingSimulation && !editingSimulation.isDemo);

  const [title, setTitle] = useState(
    editingSimulation
      ? editingSimulation.isDemo
        ? `${editingSimulation.title} (Copy)`
        : editingSimulation.title
      : ''
  );
  const [subject, setSubject] = useState(editingSimulation?.subject || '');
  const [folderId, setFolderId] = useState(initialFolderId);
  const [description, setDescription] = useState(editingSimulation?.description || '');
  const [htmlContent, setHtmlContent] = useState(editingSimulation?.htmlContent || '');
  const [editorMode, setEditorMode] = useState<'code' | 'preview'>('code');
  const [previewKey, setPreviewKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [error, setError] = useState('');

  const cleanLength = htmlContent.trim().length;
  const chunkCount = useMemo(() => chunkSimulationHtml(htmlContent.trim()).length, [htmlContent]);
  const previewSrcDoc = useMemo(() => {
    const dark =
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-theme') === 'dark';
    return prepareSimulationSrcDoc(htmlContent, dark ? 'dark' : 'light');
  }, [htmlContent]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      if (!text.trim()) {
        setError(isBn ? 'নির্বাচিত HTML ফাইলটি খালি।' : 'Selected HTML file is empty.');
        return;
      }
      setHtmlContent(text);
      if (!title.trim()) {
        const baseName = file.name.replace(/\.(html?|txt)$/i, '').replace(/[_-]+/g, ' ').trim();
        if (baseName) setTitle(baseName.slice(0, SIM_LIMITS.TITLE_MAX));
      }
    } catch {
      setError(isBn ? 'HTML ফাইলটি পড়া যায়নি।' : 'Failed to read HTML file.');
    }
  }

  async function handleSaveWithScope(scope: 'cloud' | 'local') {
    setError('');
    const cleanTitle = title.trim();
    const cleanHtml = htmlContent.trim();

    if (!cleanTitle) {
      setError(isBn ? 'সিমুলেশনের নাম (Title) লিখুন।' : 'Simulation title is required.');
      return;
    }
    if (!cleanHtml) {
      setError(
        isBn
          ? 'অনুগ্রহ করে HTML কোড লিখুন বা পেস্ট করুন (অথবা .html ফাইল আপলোড করুন)।'
          : 'Please write or paste HTML code (or upload an .html file).'
      );
      return;
    }

    if (scope === 'cloud' && !isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }

    setSaving(true);
    setUploadProgress(null);
    try {
      const safeFolderId = nonDemoFolders.some((f) => f.id === folderId) ? folderId : '';
      if (onSaveRemote) {
        const id = await onSaveRemote(
          {
            simId: isEditingNonDemo ? editingSimulation?.id : undefined,
            title: cleanTitle,
            subject: subject.trim() || (isBn ? 'বিজ্ঞান' : 'Science'),
            folderId: safeFolderId,
            description,
            htmlContent: cleanHtml,
          },
          (done, total) => setUploadProgress({ done, total })
        );
        onSaved(id);
        return;
      }
      const id = await saveSimulation({
        simId: isEditingNonDemo ? editingSimulation?.id : undefined,
        title: cleanTitle,
        subject: subject.trim() || (isBn ? 'বিজ্ঞান' : 'Science'),
        folderId: safeFolderId,
        description,
        htmlContent: cleanHtml,
        storageScope: scope,
      });
      onSaved(id);
    } catch (err) {
      setError(formatAppsScriptError(err, lang));
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const preferredScope: 'cloud' | 'local' = editingSimulation?.isLocalOnly
      ? 'local'
      : 'cloud';
    void handleSaveWithScope(preferredScope);
  }

  return (
    <div
      className="exam-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sim-creator-title"
    >
      <div className="exam-modal-shell" id="sim-creator-modal">
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileCode2 size={20} style={{ color: 'var(--accent)' }} />
            <h2 id="sim-creator-title" className="sheet-title">
              {isEditingNonDemo
                ? isBn
                  ? 'HTML সিমুলেশন এডিট করুন'
                  : 'Edit HTML Simulation'
                : isBn
                  ? 'নতুন HTML সিমুলেশন যোগ করুন'
                  : 'Add HTML Simulation'}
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
          <div className="exam-form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="sim-title">
                {isBn ? 'সিমুলেশনের নাম (Title) *' : 'Simulation Title *'}
              </label>
              <input
                id="sim-title"
                type="text"
                className="text-input"
                placeholder={isBn ? 'যেমন: ওহমের সূত্র সার্কিট ল্যাব' : "e.g., Ohm's Law Circuit Lab"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sim-subject">
                {isBn ? 'বিষয় (Subject)' : 'Subject'}
              </label>
              <input
                id="sim-subject"
                type="text"
                className="text-input"
                placeholder={isBn ? 'যেমন: পদার্থবিজ্ঞান / গণিত / জীববিজ্ঞান' : 'e.g., Physics / Math / Biology'}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sim-folder">
                {isBn ? 'ফোল্ডার (ঐচ্ছিক)' : 'Folder (Optional)'}
              </label>
              <select
                id="sim-folder"
                className="text-input"
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
              >
                <option value="">{isBn ? 'মূল তালিকা (কোনো ফোল্ডার ছাড়া)' : 'Main List (No Folder)'}</option>
                {nonDemoFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sim-desc">
                {isBn ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}
              </label>
              <input
                id="sim-desc"
                type="text"
                className="text-input"
                placeholder={
                  isBn ? 'সিমুলেশনটি কীভাবে কাজ করে...' : 'Brief instruction or learning goal...'
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* HTML Code / Live Preview Section */}
          <div className="sim-editor-box">
            <div className="sim-editor-toolbar">
              <div className="segmented" role="tablist" aria-label={isBn ? 'ভিউ মোড' : 'Editor View'}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'code'}
                  className={`seg-btn ${editorMode === 'code' ? 'active' : ''}`}
                  onClick={() => setEditorMode('code')}
                >
                  <Code2 size={14} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                  {isBn ? 'HTML কোড' : 'HTML Code'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editorMode === 'preview'}
                  className={`seg-btn ${editorMode === 'preview' ? 'active' : ''}`}
                  onClick={() => {
                    setPreviewKey((k) => k + 1);
                    setEditorMode('preview');
                  }}
                >
                  <Eye size={14} style={{ marginRight: 4, verticalAlign: '-2px' }} />
                  {isBn ? 'লাইভ প্রিভিউ' : 'Live Preview'}
                </button>
              </div>

              <div className="sim-editor-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>{isBn ? '.html ফাইল নিন' : 'Load .html'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setHtmlContent(STARTER_HTML_TEMPLATE);
                    setEditorMode('code');
                  }}
                >
                  <Sparkles size={14} />
                  <span>{isBn ? 'স্টার্টার কোড' : 'Starter Code'}</span>
                </button>
                {htmlContent && (
                  <button
                    type="button"
                    className="icon-btn"
                    title={isBn ? 'কোড মুছুন' : 'Clear code'}
                    aria-label={isBn ? 'কোড মুছুন' : 'Clear code'}
                    onClick={() => setHtmlContent('')}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,text/html"
                style={{ display: 'none' }}
                onChange={(e) => void handleFileUpload(e)}
              />
            </div>

            {editorMode === 'code' ? (
              <textarea
                id="sim-html-input"
                className="sim-code-textarea"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                placeholder={
                  isBn
                    ? 'এখানে সরাসরি HTML / CSS / JavaScript কোড লিখুন বা পেস্ট করুন...\n(পূর্ণ <!doctype html> ডকুমেন্ট অথবা <canvas>/<script> অংশ পেস্ট করতে পারবেন)'
                    : 'Write or paste complete HTML / CSS / JavaScript code here...'
                }
                value={htmlContent}
                onChange={(e) => setHtmlContent(e.target.value)}
              />
            ) : (
              <div className="sim-preview-stage">
                <div className="sim-preview-bar">
                  <span className="muted-text" style={{ fontSize: 12 }}>
                    {isBn ? 'স্যান্ডবক্সড ইন্টারেক্টিভ প্রিভিউ' : 'Sandboxed Interactive Preview'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPreviewKey((k) => k + 1)}
                  >
                    <Play size={13} />
                    <span>{isBn ? 'রিলোড' : 'Reload'}</span>
                  </button>
                </div>
                <iframe
                  key={previewKey}
                  title={title || 'Simulation Preview'}
                  className="sim-sandbox-iframe sim-preview-iframe"
                  sandbox="allow-scripts allow-forms"
                  srcDoc={previewSrcDoc}
                />
              </div>
            )}

            <div className="sim-editor-meta tabular-text">
              <span>
                {cleanLength.toLocaleString()} {isBn ? 'অক্ষর' : 'chars'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {cleanLength >= 1024 * 1024
                  ? `${(cleanLength / (1024 * 1024)).toFixed(2)} MB`
                  : `${Math.max(cleanLength > 0 ? 1 : 0, Math.round(cleanLength / 1024))} KB`}
              </span>
              <span aria-hidden="true">·</span>
              <span>{isBn ? 'আনলিমিটেড HTML' : 'Unlimited HTML'}</span>
              {chunkCount > 1 && (
                <span>
                  <span aria-hidden="true">· </span>
                  {chunkCount} {isBn ? 'টি ক্লাউড খণ্ড' : 'cloud chunks'}
                </span>
              )}
            </div>
          </div>

          {remoteSheetLabel && (
            <div className="sim-target-note">
              {isBn
                ? `এই সিমুলেশনটি "${remoteSheetLabel}" ফোল্ডারের আলাদা Google Sheet-এ জমা হবে।`
                : `Saves directly to the dedicated Google Sheet for "${remoteSheetLabel}".`}
            </div>
          )}

          {error && <div className="field-error">{error}</div>}

          <div className="btn-row" style={{ marginTop: 4, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>

            {!onSaveRemote &&
              !isAdminSignedIn &&
              (!isEditingNonDemo || editingSimulation?.isLocalOnly) && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={saving}
                onClick={() => void handleSaveWithScope('local')}
              >
                {isBn ? 'এই ডিভাইসে সেভ করুন' : 'Save on This Device'}
              </button>
            )}

            {!editingSimulation?.isLocalOnly && (
              <button
                type="submit"
                id="btn-save-simulation"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving
                  ? uploadProgress && uploadProgress.total > 1
                    ? isBn
                      ? `আপলোড হচ্ছে (${uploadProgress.done}/${uploadProgress.total})...`
                      : `Uploading (${uploadProgress.done}/${uploadProgress.total})...`
                    : isBn
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                  : isEditingNonDemo
                    ? isBn
                      ? 'আপডেট করুন'
                      : 'Update Simulation'
                    : isAdminSignedIn
                      ? isBn
                        ? 'সিমুলেশন সংরক্ষণ করুন'
                        : 'Save Simulation'
                      : isBn
                        ? 'অ্যাডমিন লগইন ও ক্লাউড সেভ'
                        : 'Admin Sign In & Sync'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
