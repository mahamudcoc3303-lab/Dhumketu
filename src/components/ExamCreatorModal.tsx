import React, { useState } from 'react';
import {
  ExamFolderRecord,
  ExamQuestionWithAnswer,
  ExamRecord,
  ExamResultMode,
  ExamStatus,
  calculateTotalMarks,
  normalizeParsedQuestions,
  parseMcqDocumentLocally,
} from '../utils/examHelper';
import { fetchAnswerKey, formatAppsScriptError, saveExamAndAnswerKey } from '../appsScriptExam';
import { QuestionEditorList } from './QuestionEditorList';
import { Sparkles, FileText, Link2, X, ChevronDown, ChevronUp } from 'lucide-react';

interface ExamCreatorModalProps {
  lang: 'bn' | 'en';
  editingExam?: ExamRecord | null;
  folders?: ExamFolderRecord[];
  defaultFolderId?: string;
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onClose: () => void;
  onSaved: (examId: string) => void;
}

const SAMPLE_DOC_TEXT = `১. বাংলাদেশের রাজধানী কোন শহর?
ক) চট্টগ্রাম
খ) ঢাকা
গ) সিলেট
ঘ) রাজশাহী

২. পানির রাসায়নিক সংকেত কী?
A) CO2
B) O2
C) H2O
D) NaCl

৩. আলো প্রতি সেকেন্ডে শূন্যস্থানে কত মিটার চলে?
ক) ৩ × ১০^৮ মিটার
খ) ৩ × ১০^৫ মিটার
গ) ৩৪০ মিটার
ঘ) ১৫০০ মিটার

উত্তরমালা (Answers):
১. খ
২. C
৩. ক`;

export const ExamCreatorModal: React.FC<ExamCreatorModalProps> = ({
  lang,
  editingExam,
  folders = [],
  defaultFolderId = '',
  isAdminSignedIn,
  onRequestAdminSignIn,
  onClose,
  onSaved,
}) => {
  const isBn = lang === 'bn';
  const cloudFolders = React.useMemo(() => folders.filter((f) => !f.isDemo), [folders]);
  const initialFolderId = React.useMemo(() => {
    const cand = editingExam?.folderId ?? defaultFolderId;
    return cloudFolders.some((f) => f.id === cand) ? cand : '';
  }, [editingExam, defaultFolderId, cloudFolders]);

  const [title, setTitle] = useState(editingExam?.title || '');
  const [subject, setSubject] = useState(editingExam?.subject || '');
  const [folderId, setFolderId] = useState(initialFolderId);
  const [description, setDescription] = useState(editingExam?.description || '');
  const [durationMinutes, setDurationMinutes] = useState(String(editingExam?.durationMinutes || 15));
  const [marksPerQuestion, setMarksPerQuestion] = useState(String(editingExam?.marksPerQuestion || 1));
  const [resultMode, setResultMode] = useState<ExamResultMode>(editingExam?.resultMode || 'immediate');
  const [status, setStatus] = useState<ExamStatus>(editingExam?.status || 'published');

  const [sourceUrl, setSourceUrl] = useState('');
  const [rawDocText, setRawDocText] = useState('');
  const [showAiImporter, setShowAiImporter] = useState(() => !editingExam);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [questions, setQuestions] = useState<ExamQuestionWithAnswer[]>(() => {
    if (!editingExam) return [];
    return editingExam.questions.map((q, idx) => ({
      id: q.id || `q_${idx + 1}`,
      text: q.text,
      options: [...q.options],
      ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}),
      correctIndex: 0,
      explanation: '',
    }));
  });
  const [loadedEditKey, setLoadedEditKey] = React.useState(false);

  React.useEffect(() => {
    if (!editingExam || editingExam.isDemo || loadedEditKey) return;
    let active = true;
    fetchAnswerKey(editingExam.id)
      .then((key) => {
        if (!active || !key) return;
        setQuestions((prev) =>
          prev.map((q, idx) => ({
            ...q,
            correctIndex: Number.isInteger(key.answers[idx]) ? key.answers[idx] : 0,
            explanation: key.explanations[idx] || '',
          }))
        );
        setLoadedEditKey(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [editingExam, loadedEditKey]);

  const parsedMarksPerQ = Math.max(0.25, Number(marksPerQuestion) || 1);
  const totalMarks = calculateTotalMarks(questions.length, parsedMarksPerQ);

  async function handleAutoParse() {
    setParseError('');
    if (!rawDocText.trim() && !sourceUrl.trim()) {
      setParseError(
        isBn
          ? 'অনুগ্রহ করে নিচের ডকুমেন্ট বক্সে প্রশ্ন ও উত্তর পেস্ট করুন অথবা পাবলিক Google Form/Docs লিংক দিন।'
          : 'Please paste your questions and answer key in the document box below, or provide a public Google Form/Docs link.'
      );
      return;
    }

    setParsing(true);
    try {
      const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
      const isNativeApk = Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
      const parseUrl = isNativeApk
        ? 'https://ais-pre-fp326khdjhelt725cf4nhz-375648212668.asia-southeast1.run.app/api/mcq/parse'
        : '/api/mcq/parse';

      type RemoteParseResponse = {
        ok?: boolean;
        error?: string;
        questions?: unknown[];
        suggestedTitle?: string;
        suggestedSubject?: string;
      };
      let remoteData: RemoteParseResponse | null = null;
      let remoteError: unknown = null;

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller
        ? window.setTimeout(() => controller.abort(), isNativeApk ? 6000 : 45000)
        : null;

      try {
        const res = await fetch(parseUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: rawDocText,
            sourceUrl: sourceUrl.trim(),
            defaultSubject: subject.trim(),
            marksPerQuestion: parsedMarksPerQ,
          }),
          signal: controller ? controller.signal : undefined,
        });
        const text = await res.text();
        const data = JSON.parse(text) as RemoteParseResponse;
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || 'Failed to generate MCQs');
        }
        remoteData = data;
      } catch (err) {
        remoteError = err;
      } finally {
        if (timer !== null) window.clearTimeout(timer);
      }

      if (remoteData) {
        const normalized = normalizeParsedQuestions(remoteData.questions || []);
        if (normalized.length === 0) {
          throw new Error(
            isBn
              ? 'সঠিক MCQ প্রশ্ন শনাক্ত করা যায়নি। অনুগ্রহ করে ফরম্যাট পরীক্ষা করুন।'
              : 'No valid MCQ questions detected. Please check the pasted text.'
          );
        }
        setQuestions(normalized);
        if (!title.trim() && remoteData.suggestedTitle) setTitle(remoteData.suggestedTitle);
        if (!subject.trim() && remoteData.suggestedSubject) setSubject(remoteData.suggestedSubject);
        return;
      }

      // Automatic local parser fallback (works offline & inside Android APK WebView)
      if (rawDocText.trim()) {
        const localParsed = parseMcqDocumentLocally(rawDocText);
        if (localParsed.questions.length > 0) {
          setQuestions(localParsed.questions);
          if (!title.trim() && localParsed.suggestedTitle) setTitle(localParsed.suggestedTitle);
          if (!subject.trim() && localParsed.suggestedSubject) setSubject(localParsed.suggestedSubject);
          return;
        }
      }

      if (!rawDocText.trim() && sourceUrl.trim()) {
        throw new Error(
          isBn
            ? 'অ্যাপ থেকে সরাসরি Google লিংক পড়া যায়নি। অনুগ্রহ করে Google Doc/Form-এর প্রশ্ন ও উত্তর কপি করে নিচের টেক্সট বক্সে পেস্ট করুন।'
            : 'Unable to fetch the Google link directly from the app. Please copy the questions & answers and paste them in the text box below.'
        );
      }

      throw remoteError instanceof Error
        ? remoteError
        : new Error(
            isBn
              ? 'সঠিক MCQ প্রশ্ন শনাক্ত করা যায়নি। প্রশ্ন (যেমন ১. ...) এবং অপশন (ক) খ) গ) ঘ)) ফরম্যাট পরীক্ষা করুন।'
              : 'No valid MCQ questions detected. Please check your question/option formatting.'
          );
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'AI parsing failed');
    } finally {
      setParsing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaveError('');

    const cleanTitle = title.trim();
    const cleanSubject = subject.trim();
    if (!cleanTitle || !cleanSubject) {
      setSaveError(
        isBn ? 'পরীক্ষার শিরোনাম ও বিষয় (Subject) আবশ্যক।' : 'Exam Title and Subject are required.'
      );
      return;
    }

    const validQuestions = questions
      .map((q) => {
        const trimmedPairs = q.options
          .map((o, oIdx) => ({ text: o.trim(), wasCorrect: oIdx === q.correctIndex }))
          .filter((item) => Boolean(item.text));
        const nextCorrectIdx = Math.max(
          0,
          trimmedPairs.findIndex((item) => item.wasCorrect)
        );
        const rawText = q.text.trim();
        const fallbackText =
          !rawText && q.imageUrl && trimmedPairs.length >= 2
            ? isBn
              ? 'নিচের চিত্রটি দেখুন:'
              : 'See the image below:'
            : rawText;
        return {
          ...q,
          text: fallbackText,
          options: trimmedPairs.map((item) => item.text),
          correctIndex: nextCorrectIdx,
        };
      })
      .filter((q) => q.text && q.options.length >= 2)
      .map((q, idx) => ({
        ...q,
        id: `q_${idx + 1}`,
      }));

    if (validQuestions.length === 0) {
      setSaveError(
        isBn
          ? 'অন্তত ১টি সঠিক MCQ প্রশ্ন তৈরি করুন (পেস্ট করে AI বাটনে ক্লিক করুন বা হাতে যোগ করুন)।'
          : 'Please create at least 1 valid MCQ question using the AI generator or manual add.'
      );
      return;
    }

    if (!isAdminSignedIn) {
      const signedIn = await onRequestAdminSignIn();
      if (!signedIn) return;
    }

    setSaving(true);
    try {
      const safeFolderId = cloudFolders.some((f) => f.id === folderId) ? folderId : '';
      const id = await saveExamAndAnswerKey({
        examId: editingExam?.id,
        title: cleanTitle,
        subject: cleanSubject,
        folderId: safeFolderId,
        isSpecial: editingExam?.isSpecial,
        sourceExamIds: editingExam?.sourceExamIds,
        description,
        durationMinutes: Number(durationMinutes) || 15,
        marksPerQuestion: parsedMarksPerQ,
        resultMode,
        status,
        questions: validQuestions,
      });
      onSaved(id);
    } catch (err) {
      setSaveError(formatAppsScriptError(err, lang));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="exam-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="exam-creator-title">
      <div className="exam-modal-shell">
        <div className="exam-modal-header">
          <h2 id="exam-creator-title" className="sheet-title">
            {editingExam
              ? isBn
                ? 'পরীক্ষা সম্পাদনা করুন'
                : 'Edit MCQ Exam'
              : isBn
                ? 'নতুন AI MCQ পরীক্ষা তৈরি করুন'
                : 'Create AI MCQ Exam'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={isBn ? 'বন্ধ করুন' : 'Close'}>
            <X size={20} />
          </button>
        </div>

        <form className="exam-modal-body" onSubmit={handleSubmit}>
          {/* 1. Subject, Title, Marks, Time */}
          <div className="exam-form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="ex-title">
                {isBn ? 'পরীক্ষার নাম (Title) *' : 'Exam Title *'}
              </label>
              <input
                id="ex-title"
                type="text"
                className="text-input"
                placeholder={isBn ? 'যেমন: অধ্যায় ৩ মডেল টেস্ট' : 'e.g., Chapter 3 Model Test'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ex-subject">
                {isBn ? 'বিষয় (Subject) *' : 'Subject *'}
              </label>
              <input
                id="ex-subject"
                type="text"
                className="text-input"
                placeholder={isBn ? 'যেমন: পদার্থবিজ্ঞান / বাংলা' : 'e.g., Physics / English'}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ex-marks">
                {isBn ? 'প্রতি প্রশ্নের মার্ক (Marks/Q)' : 'Marks Per Question'}
              </label>
              <input
                id="ex-marks"
                type="number"
                step="0.25"
                min="0.25"
                max="100"
                className="text-input"
                value={marksPerQuestion}
                onChange={(e) => setMarksPerQuestion(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ex-time">
                {isBn ? 'সময় (মিনিট) *' : 'Time Limit (Minutes) *'}
              </label>
              <input
                id="ex-time"
                type="number"
                min="1"
                max="600"
                className="text-input"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="exam-form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="ex-folder">
                {isBn ? 'ফোল্ডার (Folder)' : 'Folder'}
              </label>
              <select
                id="ex-folder"
                className="text-input"
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
              >
                <option value="">{isBn ? 'মূল / ফোল্ডার ছাড়া' : 'Root (No Folder)'}</option>
                {cloudFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ex-desc">
                {isBn ? 'নির্দেশনা (ঐচ্ছিক)' : 'Instructions (Optional)'}
              </label>
              <input
                id="ex-desc"
                type="text"
                className="text-input"
                placeholder={isBn ? 'শিক্ষার্থীদের জন্য ছোট নির্দেশনা...' : 'Short note for students...'}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* 2. Result Publishing Mode */}
          <div className="field-group">
            <span className="field-label">
              {isBn ? 'ফলাফল প্রকাশের ধরন (Result Publishing)' : 'Result Publishing Mode'}
            </span>
            <div className="exam-mode-grid">
              <button
                type="button"
                className={`exam-mode-card ${resultMode === 'immediate' ? 'active' : ''}`}
                onClick={() => setResultMode('immediate')}
              >
                <div className="exam-mode-title">
                  {isBn ? 'সাথে সাথেই ফলাফল দেখাবে' : 'Publish Immediately'}
                </div>
                <div className="exam-mode-sub">
                  {isBn
                    ? 'সাবমিট করার সাথে সাথেই শিক্ষার্থী মার্ক ও সঠিক উত্তর দেখবে।'
                    : 'Students see marks and correct answers right after submit.'}
                </div>
              </button>

              <button
                type="button"
                className={`exam-mode-card ${resultMode === 'delayed' ? 'active' : ''}`}
                onClick={() => setResultMode('delayed')}
              >
                <div className="exam-mode-title">
                  {isBn ? 'পরে একসাথে পাবলিশ করবো' : 'Publish Later (Hold Results)'}
                </div>
                <div className="exam-mode-sub">
                  {isBn
                    ? 'উত্তর জমা থাকবে; অ্যাডমিন পরে এক ক্লিকে সবার রেজাল্ট প্রকাশ করবেন।'
                    : 'Results stay hidden until admin clicks Publish Results later.'}
                </div>
              </button>
            </div>
          </div>

          {/* 3. Document-Style Paste & AI Auto-Generator */}
          <div className="doc-editor-card">
            <div className="doc-editor-header">
              <div className="doc-editor-title">
                <FileText size={18} />
                <span>
                  {isBn
                    ? 'ডকুমেন্ট / প্রশ্ন পেস্ট বক্স (AI অটো জেনারেটর)'
                    : 'Document Paste Area (AI Auto-Generator)'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {showAiImporter && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setRawDocText(SAMPLE_DOC_TEXT)}
                  >
                    {isBn ? 'নমুনা বসান' : 'Insert Sample'}
                  </button>
                )}
                {editingExam && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowAiImporter((prev) => !prev)}
                  >
                    {showAiImporter ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    <span>
                      {showAiImporter
                        ? isBn
                          ? 'লুকান'
                          : 'Hide'
                        : isBn
                          ? 'AI দিয়ে নতুন প্রশ্ন বসান'
                          : 'AI Import'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {showAiImporter && (
              <>
                <div className="field-group" style={{ marginBottom: 10 }}>
                  <label className="field-label" htmlFor="ex-source-url" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Link2 size={14} />
                    <span>
                      {isBn
                        ? 'অথবা পাবলিক Google Form / Docs লিংক (ঐচ্ছিক)'
                        : 'Or Public Google Form / Docs Link (Optional)'}
                    </span>
                  </label>
                  <input
                    id="ex-source-url"
                    type="url"
                    className="text-input"
                    placeholder="https://docs.google.com/document/d/... অথবা .../forms/..."
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                  />
                </div>

                <label className="sr-only" htmlFor="ex-doc-textarea">
                  {isBn ? 'প্রশ্ন ও শেষের দিকে উত্তর পেস্ট করুন' : 'Paste questions and answers'}
                </label>
                <textarea
                  id="ex-doc-textarea"
                  className="doc-paper-textarea"
                  rows={8}
                  placeholder={
                    isBn
                      ? 'এখানে ডকুমেন্টের মতো করে সব MCQ প্রশ্ন পেস্ট করুন এবং নিচের দিকে উত্তরমালা লিখে দিন...\n\nযেমন:\n১. প্রশ্ন লিখুন...\nক) ... খ) ... গ) ... ঘ) ...\n\nউত্তর: ১. খ, ২. গ ...'
                      : 'Paste all your MCQ questions here like a document and put the answers at the bottom...\n\nExample:\n1. Question text?\nA) ... B) ... C) ... D) ...\n\nAnswers: 1. B, 2. C'
                  }
                  value={rawDocText}
                  onChange={(e) => setRawDocText(e.target.value)}
                />

                {parseError && <div className="field-error" style={{ marginTop: 8 }}>{parseError}</div>}

                <div className="doc-editor-footer">
                  <span className="muted-text" style={{ fontSize: 12 }}>
                    {isBn
                      ? 'Google Doc, Word বা Form থেকে কপি করে পেস্ট করলেই AI প্রশ্ন ও উত্তর মিলিয়ে দিবে।'
                      : 'AI automatically extracts questions, options, and matches answers from the bottom.'}
                  </span>
                  <button
                    type="button"
                    id="btn-ai-parse-mcq"
                    className="btn btn-primary"
                    disabled={parsing}
                    onClick={handleAutoParse}
                  >
                    <Sparkles size={16} />
                    <span>
                      {parsing
                        ? isBn
                          ? 'AI প্রশ্ন তৈরি করছে...'
                          : 'Generating MCQs...'
                        : isBn
                          ? 'AI দিয়ে MCQ তৈরি করুন'
                          : 'Auto-Generate MCQ with AI'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* 4. Review & Edit Generated Questions (with Image Attachments) */}
          <QuestionEditorList
            lang={lang}
            questions={questions}
            onChange={setQuestions}
            sectionTitle={
              isBn
                ? `প্রশ্ন সম্পাদনা ও ছবি যুক্ত করুন (${questions.length}টি)`
                : `Edit Questions & Images (${questions.length})`
            }
            subtitleText={
              isBn
                ? `মোট মার্কস: ${totalMarks} · সময়: ${durationMinutes || 0} মিনিট`
                : `Total Marks: ${totalMarks} · Duration: ${durationMinutes || 0} min`
            }
            emptyText={
              isBn
                ? 'উপরে ডকুমেন্ট বক্সে প্রশ্ন ও উত্তর পেস্ট করে "AI দিয়ে MCQ তৈরি করুন" চাপুন অথবা "+ প্রশ্ন যোগ করুন" ক্লিক করুন।'
                : 'Paste questions above and click "Auto-Generate MCQ with AI" or add one manually.'
            }
          />

          <div className="exam-status-row">
            <label className="field-label" htmlFor="ex-status">
              {isBn ? 'পরীক্ষার স্ট্যাটাস:' : 'Exam Status:'}
            </label>
            <select
              id="ex-status"
              className="sort-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as ExamStatus)}
            >
              <option value="published">{isBn ? 'প্রকাশিত (শিক্ষার্থীরা দিতে পারবে)' : 'Published (Live)'}</option>
              <option value="draft">{isBn ? 'ড্রাফট (লুকানো থাকবে)' : 'Draft (Hidden)'}</option>
              <option value="closed">{isBn ? 'বন্ধ (আর জমা নেওয়া হবে না)' : 'Closed'}</option>
            </select>
          </div>

          {saveError && <div className="field-error">{saveError}</div>}

          <div className="btn-row" style={{ marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button type="submit" id="btn-save-exam" className="btn btn-primary" disabled={saving}>
              {saving
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : !isAdminSignedIn
                  ? isBn
                    ? 'অ্যাডমিন লগইন ও সেভ করুন'
                    : 'Sign in Admin & Save Exam'
                  : isBn
                    ? 'পরীক্ষা সংরক্ষণ করুন'
                    : 'Save Exam'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
