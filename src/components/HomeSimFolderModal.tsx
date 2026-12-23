import React, { useState } from 'react';
import simulationCodeGs from '../../apps-script/SimulationCode.gs?raw';
import {
  HomeSimFolderRecord,
  isValidAppsScriptUrl,
} from '../utils/homeSimFolderHelper';
import {
  saveHomeSimFolder,
  testSimulationBackendConnection,
} from '../appsScriptHomeSim';
import { formatAppsScriptError } from '../appsScriptExam';
import { FolderLogoPicker } from './FolderLogoPicker';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FlaskConical,
  Link2,
  Loader2,
  X,
} from 'lucide-react';

export interface HomeLibraryParentOption {
  id: string;
  label: string;
}

interface HomeSimFolderModalProps {
  lang: 'bn' | 'en';
  editingFolder?: HomeSimFolderRecord | null;
  defaultParentId?: string;
  parentOptions: HomeLibraryParentOption[];
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onClose: () => void;
  onSaved: (record: HomeSimFolderRecord) => void;
}

export const HomeSimFolderModal: React.FC<HomeSimFolderModalProps> = ({
  lang,
  editingFolder,
  defaultParentId = '',
  parentOptions,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onClose,
  onSaved,
}) => {
  const isBn = lang === 'bn';
  const [name, setName] = useState(editingFolder?.name || '');
  const [appsScriptUrl, setAppsScriptUrl] = useState(editingFolder?.appsScriptUrl || '');
  const [parentId, setParentId] = useState(editingFolder?.parentId ?? defaultParentId);
  const [description, setDescription] = useState(editingFolder?.description || '');
  const [logo, setLogo] = useState(editingFolder?.logo || '');

  const [testing, setTesting] = useState(false);
  const [testOkMsg, setTestOkMsg] = useState('');
  const [testErrMsg, setTestErrMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [showGuide, setShowGuide] = useState(!editingFolder);
  const [copiedCode, setCopiedCode] = useState(false);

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
      const info = await testSimulationBackendConnection(clean);
      setTestOkMsg(
        isBn
          ? `সংযোগ সফল! Google Sheet: ${info.sheetName}`
          : `Connected! Google Sheet: ${info.sheetName}`
      );
    } catch (err) {
      setTestErrMsg(formatAppsScriptError(err, lang));
    } finally {
      setTesting(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(simulationCodeGs);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      // Fallback for restricted WebViews
      const ta = document.createElement('textarea');
      ta.value = simulationCodeGs;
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
      const saved = await saveHomeSimFolder({
        folderId: editingFolder?.id,
        name: cleanName,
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
      aria-labelledby="home-sim-folder-title"
    >
      <div className="exam-modal-shell" id="home-sim-folder-modal" style={{ maxWidth: 640 }}>
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FlaskConical size={20} style={{ color: 'var(--accent)' }} />
            <h2 id="home-sim-folder-title" className="sheet-title">
              {editingFolder
                ? isBn
                  ? 'হোম সিমুলেশন ফোল্ডার সম্পাদনা'
                  : 'Edit Home Simulation Folder'
                : isBn
                  ? 'নতুন হোম সিমুলেশন ফোল্ডার (আলাদা শিট)'
                  : 'New Home Simulation Folder (Own Sheet)'}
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
          <div className="field-group">
            <label className="field-label" htmlFor="hsf-name">
              {isBn ? 'ফোল্ডারের নাম *' : 'Folder Name *'}
            </label>
            <input
              id="hsf-name"
              type="text"
              className="text-input"
              placeholder={
                isBn
                  ? 'যেমন: পদার্থবিজ্ঞান ল্যাব / রসায়ন সিমুলেশন'
                  : 'e.g., Physics Lab / Chemistry Simulations'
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
            <label className="field-label" htmlFor="hsf-url">
              {isBn
                ? 'এই ফোল্ডারের Apps Script Web App URL *'
                : 'Apps Script Web App URL for this Folder *'}
            </label>
            <div className="hsf-url-row">
              <div className="hsf-url-input-wrap">
                <Link2 size={16} className="hsf-url-icon" aria-hidden="true" />
                <input
                  id="hsf-url"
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
              {isBn
                ? 'এই ফোল্ডারে যোগ করা সব সিমুলেশন শুধু এই Apps Script-এর আলাদা Google Sheet-এ জমা হবে।'
                : 'All simulations added inside this folder will be stored strictly in this Apps Script’s own Google Sheet.'}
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
              <label className="field-label" htmlFor="hsf-parent">
                {isBn ? 'কোথায় রাখবেন (হোম ফোল্ডার)' : 'Location in Home'}
              </label>
              <select
                id="hsf-parent"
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
              <label className="field-label" htmlFor="hsf-desc">
                {isBn ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}
              </label>
              <input
                id="hsf-desc"
                type="text"
                className="text-input"
                placeholder={isBn ? 'যেমন: HSC ১ম পত্র ল্যাবসমূহ' : 'e.g., Grade 11 interactive labs'}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* Built-in Code.gs Copy Helper */}
          <div className="hsf-guide-box">
            <button
              type="button"
              className="hsf-guide-toggle"
              onClick={() => setShowGuide((prev) => !prev)}
            >
              <span>
                {isBn
                  ? 'নতুন Apps Script বানানোর SimulationCode.gs ও নিয়ম'
                  : 'SimulationCode.gs & Setup Guide'}
              </span>
              {showGuide ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showGuide && (
              <div className="hsf-guide-body">
                <ol className="hsf-guide-steps">
                  <li>
                    {isBn
                      ? 'script.google.com খুলে New project নিন (অথবা নতুন Google Sheet -> Extensions -> Apps Script)।'
                      : 'Open script.google.com and create a New project (or Sheet -> Extensions -> Apps Script).'}
                  </li>
                  <li>
                    {isBn
                      ? 'নিচের বাটন থেকে SimulationCode.gs কপি করে Code.gs-এ পেস্ট করে Save করুন।'
                      : 'Copy SimulationCode.gs below, paste into Code.gs, and save.'}
                  </li>
                  <li>
                    {isBn
                      ? 'উপরের তালিকা থেকে setupSimulationSheet সিলেক্ট করে একবার Run করুন (অটোমেটিক Google Sheet তৈরি হবে)।'
                      : 'Run setupSimulationSheet once (it automatically creates & links the Google Sheet).'}
                  </li>
                  <li>
                    {isBn
                      ? 'Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone) করে পাওয়া URL টি উপরে পেস্ট করুন।'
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
                          ? 'কোড কপি হয়েছে!'
                          : 'Copied Code.gs!'
                        : isBn
                          ? 'SimulationCode.gs কপি করুন'
                          : 'Copy SimulationCode.gs'}
                    </span>
                  </button>
                  <span className="muted-text" style={{ fontSize: 12 }}>
                    {isBn
                      ? 'প্রতিটি ফোল্ডারের জন্য আলাদা আলাদা Apps Script লিংক ব্যবহার করতে পারবেন।'
                      : 'Deploy once per folder to spread data across multiple sheets & drives.'}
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
              id="btn-save-home-sim-folder"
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
