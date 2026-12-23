import React, { useState } from 'react';
import examCodeGs from '../../apps-script/ExamCode.gs?raw';
import fileCodeGs from '../../apps-script/FileCode.gs?raw';
import {
  HomeScriptFolderKind,
  HomeScriptFolderRecord,
  getScriptFileLabelForKind,
} from '../utils/homeScriptFolderHelper';
import { isValidAppsScriptUrl } from '../utils/homeSimFolderHelper';
import {
  saveHomeScriptFolder,
  testHomeScriptBackendConnection,
} from '../appsScriptHomeScript';
import { formatAppsScriptError } from '../appsScriptExam';
import { FolderLogoPicker } from './FolderLogoPicker';
import { HomeLibraryParentOption } from './HomeSimFolderModal';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Loader2,
  Video,
  X,
} from 'lucide-react';

interface HomeScriptFolderModalProps {
  lang: 'bn' | 'en';
  editingFolder?: HomeScriptFolderRecord | null;
  defaultKind?: HomeScriptFolderKind;
  defaultParentId?: string;
  parentOptions: HomeLibraryParentOption[];
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onClose: () => void;
  onSaved: (record: HomeScriptFolderRecord) => void;
}

const KIND_OPTIONS: Array<{
  kind: HomeScriptFolderKind;
  bn: string;
  en: string;
  Icon: React.FC<{ size?: number }>;
}> = [
  { kind: 'exam', bn: 'পরীক্ষা (Exam)', en: 'Exam', Icon: ClipboardCheck },
  { kind: 'pdf', bn: 'PDF', en: 'PDF', Icon: FileText },
  { kind: 'image', bn: 'ছবি (Image)', en: 'Image', Icon: ImageIcon },
  { kind: 'video', bn: 'ভিডিও (Video)', en: 'Video', Icon: Video },
  { kind: 'file', bn: 'সব ফাইল', en: 'All Files', Icon: FolderOpen },
];

export const HomeScriptFolderModal: React.FC<HomeScriptFolderModalProps> = ({
  lang,
  editingFolder,
  defaultKind = 'pdf',
  defaultParentId = '',
  parentOptions,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onClose,
  onSaved,
}) => {
  const isBn = lang === 'bn';
  const [kind, setKind] = useState<HomeScriptFolderKind>(
    editingFolder?.kind || defaultKind
  );
  const [name, setName] = useState(editingFolder?.name || '');
  const [appsScriptUrl, setAppsScriptUrl] = useState(
    editingFolder?.appsScriptUrl || ''
  );
  const [parentId, setParentId] = useState(
    editingFolder?.parentId ?? defaultParentId
  );
  const [description, setDescription] = useState(
    editingFolder?.description || ''
  );
  const [logo, setLogo] = useState(editingFolder?.logo || '');

  const [testing, setTesting] = useState(false);
  const [testOkMsg, setTestOkMsg] = useState('');
  const [testErrMsg, setTestErrMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showGuide, setShowGuide] = useState(!editingFolder);
  const [copiedCode, setCopiedCode] = useState(false);

  const isExam = kind === 'exam';
  const scriptFileName = getScriptFileLabelForKind(kind);
  const scriptContent = isExam ? examCodeGs : fileCodeGs;
  const setupFnName = isExam ? 'setupExamSheet' : 'setupFileSheet';

  async function handleTestConnection() {
    setTestOkMsg('');
    setTestErrMsg('');
    const clean = appsScriptUrl.trim();
    if (!isValidAppsScriptUrl(clean)) {
      setTestErrMsg(
        isBn
          ? 'সঠিক Google Apps Script Web App URL দিন (https://script.google.com/macros/s/.../exec)'
          : 'Enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).'
      );
      return;
    }
    setTesting(true);
    try {
      const info = await testHomeScriptBackendConnection(clean, kind);
      setTestOkMsg(
        isBn
          ? `সংযোগ সফল! Google Sheet: ${info.sheetName}${info.driveFolderName ? ` · Drive: ${info.driveFolderName}` : ''}`
          : `Connected! Sheet: ${info.sheetName}${info.driveFolderName ? ` · Drive: ${info.driveFolderName}` : ''}`
      );
    } catch (err) {
      setTestErrMsg(formatAppsScriptError(err, lang));
    } finally {
      setTesting(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(scriptContent);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = scriptContent;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2400);
      } finally {
        document.body.removeChild(ta);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    const cleanUrl = appsScriptUrl.trim();
    if (!cleanName) {
      setError(isBn ? 'ফোল্ডারের নাম লিখুন।' : 'Folder name is required.');
      return;
    }
    if (!isValidAppsScriptUrl(cleanUrl)) {
      setError(
        isBn
          ? 'সঠিক Google Apps Script Web App URL দিন (https://script.google.com/macros/s/.../exec)।'
          : 'Please enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).'
      );
      return;
    }
    if (!isAdminSignedIn) {
      const ok = await onRequestAdminSignIn();
      if (!ok) return;
    }
    setSaving(true);
    try {
      const saved = await saveHomeScriptFolder({
        folderId: editingFolder?.id,
        name: cleanName,
        kind,
        parentId,
        description,
        appsScriptUrl: cleanUrl,
        logo,
      });
      onSaved(saved);
    } catch (err) {
      setError(formatAppsScriptError(err, lang));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="exam-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-script-folder-title"
    >
      <div
        className="exam-modal-shell"
        id="home-script-folder-modal"
        style={{ maxWidth: 650 }}
      >
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link2 size={20} style={{ color: 'var(--accent)' }} />
            <h2 id="home-script-folder-title" className="sheet-title">
              {editingFolder
                ? isBn
                  ? 'হোম স্ক্রিপ্ট ফোল্ডার সম্পাদনা'
                  : 'Edit Script Folder'
                : isBn
                  ? 'নতুন হোম ফোল্ডার (আলাদা Apps Script)'
                  : 'New Home Folder (Own Apps Script)'}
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

        <form className="exam-modal-body" onSubmit={(e) => void handleSubmit(e)}>
          {/* Folder Type Selector */}
          <div className="field-group">
            <span className="field-label">
              {isBn ? 'ফোল্ডারের ধরন নির্বাচন করুন *' : 'Folder Type *'}
            </span>
            <div className="hscf-kind-grid" role="radiogroup">
              {KIND_OPTIONS.map(({ kind: optKind, bn, en, Icon }) => {
                const active = kind === optKind;
                return (
                  <button
                    key={optKind}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`hscf-kind-pill ${active ? 'active' : ''}`}
                    onClick={() => {
                      setKind(optKind);
                      setTestOkMsg('');
                      setTestErrMsg('');
                      setCopiedCode(false);
                    }}
                  >
                    <Icon size={15} />
                    <span>{isBn ? bn : en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="hscf-name">
              {isBn ? 'ফোল্ডারের নাম *' : 'Folder Name *'}
            </label>
            <input
              id="hscf-name"
              type="text"
              className="text-input"
              placeholder={
                isExam
                  ? isBn
                    ? 'যেমন: HSC মডেল টেস্ট / পদার্থবিজ্ঞান পরীক্ষা'
                    : 'e.g., HSC Model Tests'
                  : kind === 'pdf'
                    ? isBn
                      ? 'যেমন: বাংলা নোটস PDF / গাইড বই'
                      : 'e.g., Lecture Notes PDF'
                    : kind === 'image'
                      ? isBn
                        ? 'যেমন: ডায়াগ্রাম ও চার্ট গ্যালারি'
                        : 'e.g., Diagrams Gallery'
                      : isBn
                        ? 'যেমন: ক্লাস রিসোর্স ফোল্ডার'
                        : 'e.g., Class Resources'
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <FolderLogoPicker
            lang={lang}
            value={logo}
            onChange={setLogo}
            variant="home-sim"
          />

          <div className="field-group">
            <label className="field-label" htmlFor="hscf-url">
              {isBn
                ? `${scriptFileName} Web App URL *`
                : `${scriptFileName} Web App URL *`}
            </label>
            <div className="hsf-url-row">
              <div className="hsf-url-input-wrap">
                <Link2 size={16} className="hsf-url-icon" aria-hidden="true" />
                <input
                  id="hscf-url"
                  type="url"
                  className="text-input hsf-url-input"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={appsScriptUrl}
                  onChange={(e) => {
                    setAppsScriptUrl(e.target.value);
                    setTestOkMsg('');
                    setTestErrMsg('');
                  }}
                  required
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm hsf-test-btn"
                onClick={() => void handleTestConnection()}
                disabled={testing || !appsScriptUrl.trim()}
              >
                {testing ? <Loader2 size={14} className="spin-icon" /> : null}
                <span>{isBn ? 'টেস্ট করুন' : 'Test Link'}</span>
              </button>
            </div>
            <p className="field-hint">
              {isExam
                ? isBn
                  ? 'এই ফোল্ডারের সব পরীক্ষা, প্রশ্ন ও রেজাল্ট শুধু এই আলাদা Exam Google Sheet-এ জমা হবে।'
                  : 'All exams, questions, and results in this folder are stored strictly in its own Exam Google Sheet.'
                : isBn
                  ? 'এই ফোল্ডারের সব PDF, ছবি, ভিডিও, ফাইল ও লিংক শুধু এই আলাদা Sheet ও Google Drive ফোল্ডারে জমা হবে।'
                  : 'All PDFs, images, videos, files, and links in this folder are stored strictly in its own Sheet and Drive folder.'}
            </p>
            {testOkMsg && (
              <div className="hsf-test-ok">
                <CheckCircle2 size={15} />
                <span>{testOkMsg}</span>
              </div>
            )}
            {testErrMsg && <div className="field-error">{testErrMsg}</div>}
          </div>

          <div className="exam-form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="hscf-parent">
                {isBn ? 'কোথায় রাখবেন (হোম ফোল্ডার)' : 'Location in Home'}
              </label>
              <select
                id="hscf-parent"
                className="text-input"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
              >
                {parentOptions.map((opt) => (
                  <option key={opt.id || '__root__'} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="hscf-desc">
                {isBn ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}
              </label>
              <input
                id="hscf-desc"
                type="text"
                className="text-input"
                placeholder={isBn ? 'ঐচ্ছিক নোট...' : 'Optional short note...'}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* Matching Code.gs Setup Guide & Copy Button */}
          <div className="hsf-guide-box">
            <button
              type="button"
              className="hsf-guide-toggle"
              onClick={() => setShowGuide((prev) => !prev)}
            >
              <span>
                {isBn
                  ? `আলাদা ${scriptFileName} কোড কপি ও সেটআপ নিয়ম`
                  : `${scriptFileName} Setup Guide & Copy Code`}
              </span>
              {showGuide ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showGuide && (
              <div className="hsf-guide-body">
                <ol className="hsf-guide-steps">
                  <li>
                    {isBn
                      ? 'script.google.com খুলে New project নিন (প্রতি ফোল্ডারের জন্য আলাদা প্রজেক্ট)।'
                      : 'Open script.google.com and create a New project.'}
                  </li>
                  <li>
                    {isBn
                      ? `নিচের বাটন থেকে ${scriptFileName} কপি করে Code.gs-এ পেস্ট করে Save করুন।`
                      : `Copy ${scriptFileName} below, paste into Code.gs, and save.`}
                  </li>
                  <li>
                    {isBn
                      ? `উপরের লিস্ট থেকে ${setupFnName} সিলেক্ট করে একবার Run করুন (অটোমেটিক Google Sheet${isExam ? '' : ' ও Drive ফোল্ডার'} তৈরি হবে)।`
                      : `Select ${setupFnName} and Run once (auto-creates the Sheet${isExam ? '' : ' & Drive folder'}).`}
                  </li>
                  <li>
                    {isBn
                      ? 'Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone) করে URL টি উপরে পেস্ট করুন।'
                      : 'Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone) and paste the URL above.'}
                  </li>
                </ol>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void handleCopyCode()}
                  >
                    {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                    <span>
                      {copiedCode
                        ? isBn
                          ? `${scriptFileName} কপি হয়েছে!`
                          : `Copied ${scriptFileName}!`
                        : isBn
                          ? `${scriptFileName} কপি করুন`
                          : `Copy ${scriptFileName}`}
                    </span>
                  </button>
                  <span className="muted-text" style={{ fontSize: 12 }}>
                    {isExam
                      ? isBn
                        ? 'এটি শুধু পরীক্ষা ফোল্ডারের আলাদা স্ক্রিপ্ট।'
                        : 'Dedicated Exam-only script.'
                      : isBn
                        ? 'এটি PDF, ছবি, ভিডিও, ফাইল ও লিংকের আলাদা স্ক্রিপ্ট।'
                        : 'Dedicated PDF/Image/Video/File/Link script.'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {error && <div className="field-error">{error}</div>}

          <div className="btn-row" style={{ marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              id="btn-save-home-script-folder"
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
                  : isBn
                    ? 'হোম ফোল্ডার তৈরি করুন'
                    : 'Create Home Folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
