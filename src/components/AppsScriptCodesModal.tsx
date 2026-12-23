import React, { useMemo, useState } from 'react';
import simulationCodeGs from '../../apps-script/SimulationCode.gs?raw';
import examCodeGs from '../../apps-script/ExamCode.gs?raw';
import fileCodeGs from '../../apps-script/FileCode.gs?raw';
import {
  Check,
  ClipboardCheck,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FlaskConical,
  FolderOpen,
  X,
} from 'lucide-react';

type ScriptTabKey = 'simulation' | 'exam' | 'file';

interface ScriptEntry {
  key: ScriptTabKey;
  fileName: string;
  titleBn: string;
  titleEn: string;
  setupFn: string;
  sheetNoteBn: string;
  sheetNoteEn: string;
  code: string;
  Icon: React.FC<{ size?: number }>;
}

const SCRIPT_ENTRIES: ScriptEntry[] = [
  {
    key: 'simulation',
    fileName: 'SimulationCode.gs',
    titleBn: 'Simulation কোড',
    titleEn: 'Simulation Code',
    setupFn: 'setupSimulationSheet',
    sheetNoteBn:
      'শুধু Simulation ফোল্ডারের জন্য। আলাদা Google Sheet তৈরি হয়ে সব HTML সিমুলেশন সেখানে জমা হবে।',
    sheetNoteEn:
      'Dedicated to Simulation folders. Auto-creates a Google Sheet to store HTML simulations separately.',
    code: simulationCodeGs,
    Icon: FlaskConical,
  },
  {
    key: 'exam',
    fileName: 'ExamCode.gs',
    titleBn: 'Exam কোড',
    titleEn: 'Exam Code',
    setupFn: 'setupExamSheet',
    sheetNoteBn:
      'শুধু Exam ফোল্ডারের জন্য। আলাদা Google Sheet-এ পরীক্ষা, প্রশ্ন, উত্তরমালা ও রেজাল্ট সংরক্ষণ হবে।',
    sheetNoteEn:
      'Dedicated to Exam folders. Auto-creates separate sheets for exams, questions, answer keys, and results.',
    code: examCodeGs,
    Icon: ClipboardCheck,
  },
  {
    key: 'file',
    fileName: 'FileCode.gs',
    titleBn: 'PDF / Image / File কোড',
    titleEn: 'PDF / Image / File Code',
    setupFn: 'setupFileSheet',
    sheetNoteBn:
      'PDF, Image, Video ও General File ফোল্ডারের জন্য। অটো RDS_Files_Database শিট ও RDS_Library_Files ড্রাইভ ফোল্ডার তৈরি হবে।',
    sheetNoteEn:
      'For PDF, Image, Video, and File folders. Auto-creates RDS_Files_Database sheet and RDS_Library_Files Drive folder.',
    code: fileCodeGs,
    Icon: FolderOpen,
  },
];

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea copy for WebView/older browsers
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface AppsScriptCodesModalProps {
  lang: 'bn' | 'en';
  onClose: () => void;
}

export const AppsScriptCodesModal: React.FC<AppsScriptCodesModalProps> = ({
  lang,
  onClose,
}) => {
  const isBn = lang === 'bn';
  const [activeKey, setActiveKey] = useState<ScriptTabKey>('simulation');
  const [copiedKey, setCopiedKey] = useState<ScriptTabKey | ''>('');
  const [copyError, setCopyError] = useState('');
  const [showCode, setShowCode] = useState(true);

  const active = useMemo(
    () => SCRIPT_ENTRIES.find((entry) => entry.key === activeKey) || SCRIPT_ENTRIES[0],
    [activeKey]
  );

  const lineCount = useMemo(() => active.code.split('\n').length, [active.code]);
  const sizeKb = useMemo(
    () => Math.max(1, Math.round(new Blob([active.code]).size / 1024)),
    [active.code]
  );

  async function handleCopy() {
    setCopyError('');
    const ok = await copyTextWithFallback(active.code);
    if (!ok) {
      setCopyError(
        isBn
          ? 'অটো কপি করা যায়নি। নিচের কোড বক্স থেকে ম্যানুয়ালি সিলেক্ট করে কপি করুন।'
          : 'Auto-copy failed. Please select and copy from the code box below.'
      );
      setShowCode(true);
      return;
    }
    setCopiedKey(active.key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === active.key ? '' : prev));
    }, 2500);
  }

  function handleDownload() {
    try {
      const blob = new Blob([active.code], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = active.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setCopyError(
        isBn
          ? 'ডাউনলোড শুরু করা যায়নি। Copy বাটন ব্যবহার করুন।'
          : 'Could not start download. Please use the Copy button.'
      );
    }
  }

  const isCopied = copiedKey === active.key;
  const ActiveIcon = active.Icon;

  return (
    <div
      className="exam-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="asc-modal-title"
      onClick={onClose}
    >
      <div
        className="exam-modal-shell asc-modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="exam-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="type-icon-box type-file-folder" style={{ width: 34, height: 34 }}>
              <Code2 size={18} />
            </span>
            <div>
              <h2 id="asc-modal-title" className="sheet-title" style={{ margin: 0 }}>
                {isBn ? 'Apps Script কোডসমূহ' : 'Apps Script Codes'}
              </h2>
              <div className="muted-text" style={{ fontSize: 12 }}>
                {isBn
                  ? 'প্রতিটি ফোল্ডারের জন্য আলাদা Code.gs কপি করুন'
                  : 'Copy separate Code.gs scripts for each folder type'}
              </div>
            </div>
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

        <div className="exam-modal-body">
          {/* Separate Category Tabs */}
          <div className="asc-tabs" role="tablist" aria-label={isBn ? 'স্ক্রিপ্টের ধরন' : 'Script type'}>
            {SCRIPT_ENTRIES.map((entry) => {
              const Icon = entry.Icon;
              const isActive = entry.key === active.key;
              return (
                <button
                  key={entry.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`asc-tab ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    setActiveKey(entry.key);
                    setCopyError('');
                  }}
                >
                  <Icon size={15} />
                  <span>{isBn ? entry.titleBn : entry.titleEn}</span>
                </button>
              );
            })}
          </div>

          {/* Info & Actions Card */}
          <div className="asc-info-card">
            <div className="asc-info-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span
                  className={`type-icon-box ${
                    active.key === 'simulation'
                      ? 'type-sim-folder'
                      : active.key === 'exam'
                        ? 'type-exam-folder'
                        : 'type-pdf-folder'
                  }`}
                  style={{ width: 38, height: 38, flexShrink: 0 }}
                >
                  <ActiveIcon size={19} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="asc-filename">{active.fileName}</div>
                  <div className="muted-text tabular-text" style={{ fontSize: 12 }}>
                    {isBn
                      ? `${lineCount} লাইন · প্রায় ${sizeKb} KB · সেটআপ: ${active.setupFn}()`
                      : `${lineCount} lines · ~${sizeKb} KB · Setup: ${active.setupFn}()`}
                  </div>
                </div>
              </div>
            </div>

            <p className="asc-desc">
              {isBn ? active.sheetNoteBn : active.sheetNoteEn}
            </p>

            <ol className="asc-steps">
              <li>
                {isBn
                  ? 'script.google.com খুলে নতুন প্রজেক্ট তৈরি করে নিচের কোডটি পেস্ট করুন।'
                  : 'Open script.google.com, create a new project, and paste the copied code.'}
              </li>
              <li>
                {isBn ? (
                  <>
                    উপর থেকে <strong>{active.setupFn}</strong> সিলেক্ট করে <strong>Run</strong> দিন এবং পারমিশন অ্যালাউ করুন।
                  </>
                ) : (
                  <>
                    Select <strong>{active.setupFn}</strong>, click <strong>Run</strong>, and grant permissions.
                  </>
                )}
              </li>
              <li>
                {isBn
                  ? 'Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone) করে পাওয়া /exec লিংকটি ফোল্ডার বানানোর সময় বসান।'
                  : 'Deploy → New deployment → Web app (Execute as: Me, Access: Anyone) and paste the /exec URL when creating your folder.'}
              </li>
            </ol>

            <div className="asc-actions-row">
              <button
                type="button"
                id="btn-copy-active-script"
                className="btn btn-primary"
                onClick={() => void handleCopy()}
              >
                {isCopied ? <Check size={16} /> : <Copy size={16} />}
                <span>
                  {isCopied
                    ? isBn
                      ? 'কপি হয়েছে!'
                      : 'Copied!'
                    : isBn
                      ? `${active.fileName} কপি করুন`
                      : `Copy ${active.fileName}`}
                </span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleDownload}
              >
                <Download size={16} />
                <span>{isBn ? 'ডাউনলোড (.gs)' : 'Download (.gs)'}</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowCode((prev) => !prev)}
              >
                {showCode ? <EyeOff size={15} /> : <Eye size={15} />}
                <span>
                  {showCode
                    ? isBn
                      ? 'কোড লুকান'
                      : 'Hide Code'
                    : isBn
                      ? 'কোড দেখুন'
                      : 'Show Code'}
                </span>
              </button>
            </div>

            {copyError && (
              <div className="field-error" style={{ marginTop: 10 }}>
                {copyError}
              </div>
            )}
          </div>

          {showCode && (
            <div className="asc-code-wrap">
              <div className="asc-code-header">
                <span>{active.fileName}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => void handleCopy()}
                >
                  {isCopied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{isCopied ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
                </button>
              </div>
              <pre className="asc-code-pre" tabIndex={0}>
                <code>{active.code}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
