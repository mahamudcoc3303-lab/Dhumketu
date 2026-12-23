import React, { useId, useRef, useState } from 'react';
import {
  BLUEPRINT_LIMITS,
  ExamQuestionWithAnswer,
  getOptionLabel,
} from '../utils/examHelper';
import {
  isValidQuestionImageUrl,
  normalizeQuestionImageUrl,
  resizeQuestionImageFileToDataUrl,
} from '../utils/questionImage';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ImagePlus,
  Link2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface QuestionEditorListProps {
  lang: 'bn' | 'en';
  questions: ExamQuestionWithAnswer[];
  onChange: (nextQuestions: ExamQuestionWithAnswer[]) => void;
  emptyText: string;
  sectionTitle?: string;
  subtitleText?: string;
  addButtonLabel?: string;
}

export const QuestionEditorList: React.FC<QuestionEditorListProps> = ({
  lang,
  questions,
  onChange,
  emptyText,
  sectionTitle,
  subtitleText,
  addButtonLabel,
}) => {
  const isBn = lang === 'bn';
  const instanceId = useId();
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const [urlInputIdx, setUrlInputIdx] = useState<number | null>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [processingIdx, setProcessingIdx] = useState<number | null>(null);
  const [imageErrors, setImageErrors] = useState<Record<number, string>>({});

  function setErrorForIdx(idx: number, msg: string) {
    setImageErrors((prev) => {
      if (!msg) {
        const next = { ...prev };
        delete next[idx];
        return next;
      }
      return { ...prev, [idx]: msg };
    });
  }

  function handleAddEmptyQuestion() {
    onChange([
      ...questions,
      {
        id: `q_${questions.length + 1}`,
        text: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
      },
    ]);
  }

  function updateQuestion(idx: number, patch: Partial<ExamQuestionWithAnswer>) {
    onChange(questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function updateOption(qIdx: number, optIdx: number, val: string) {
    onChange(
      questions.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  }

  function addOption(qIdx: number) {
    onChange(
      questions.map((q, i) => {
        if (i !== qIdx || q.options.length >= BLUEPRINT_LIMITS.MAX_OPTIONS) return q;
        return { ...q, options: [...q.options, ''] };
      })
    );
  }

  function removeOption(qIdx: number, optIdx: number) {
    onChange(
      questions.map((q, i) => {
        if (i !== qIdx || q.options.length <= BLUEPRINT_LIMITS.MIN_OPTIONS) return q;
        const nextOpts = q.options.filter((_, oIdx) => oIdx !== optIdx);
        let nextCorrect = q.correctIndex;
        if (optIdx === q.correctIndex) {
          nextCorrect = 0;
        } else if (optIdx < q.correctIndex) {
          nextCorrect = Math.max(0, q.correctIndex - 1);
        } else if (nextCorrect >= nextOpts.length) {
          nextCorrect = Math.max(0, nextOpts.length - 1);
        }
        return { ...q, options: nextOpts, correctIndex: nextCorrect };
      })
    );
  }

  function moveQuestion(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    onChange(next);
    setUrlInputIdx(null);
    setImageErrors({});
  }

  function removeQuestion(idx: number) {
    onChange(questions.filter((_, i) => i !== idx));
    setUrlInputIdx(null);
    setImageErrors({});
  }

  function openFilePicker(qIdx: number) {
    const el = fileInputRefs.current[qIdx];
    if (el) {
      el.value = '';
      el.click();
    }
  }

  async function handleImageFilePicked(qIdx: number, file: File | null) {
    if (!file) return;
    setErrorForIdx(qIdx, '');
    setProcessingIdx(qIdx);
    try {
      const compressedDataUrl = await resizeQuestionImageFileToDataUrl(file);
      updateQuestion(qIdx, { imageUrl: compressedDataUrl });
      if (urlInputIdx === qIdx) {
        setUrlInputIdx(null);
        setUrlDraft('');
      }
    } catch (err) {
      setErrorForIdx(
        qIdx,
        err instanceof Error
          ? err.message
          : isBn
            ? 'ছবিটি প্রসেস করা যায়নি। অনুগ্রহ করে বৈধ ছবি (PNG/JPG/WEBP) দিন।'
            : 'Could not process the selected image.'
      );
    } finally {
      setProcessingIdx(null);
    }
  }

  function handlePasteImage(qIdx: number, e: React.ClipboardEvent) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handleImageFilePicked(qIdx, file);
          return;
        }
      }
    }
  }

  function handleApplyImageUrl(qIdx: number) {
    const normalized = normalizeQuestionImageUrl(urlDraft);
    if (!normalized) {
      setErrorForIdx(qIdx, isBn ? 'অনুগ্রহ করে ছবির HTTPS লিংক দিন।' : 'Please enter an image URL.');
      return;
    }
    if (!isValidQuestionImageUrl(normalized)) {
      setErrorForIdx(
        qIdx,
        isBn
          ? 'বৈধ https:// ছবির লিংক দিন।'
          : 'Please enter a valid https:// image URL.'
      );
      return;
    }
    setErrorForIdx(qIdx, '');
    updateQuestion(qIdx, { imageUrl: normalized });
    setUrlInputIdx(null);
    setUrlDraft('');
  }

  return (
    <div className="questions-review-section">
      <div className="questions-review-head">
        <div>
          {sectionTitle && (
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{sectionTitle}</h3>
          )}
          {subtitleText && (
            <div className="muted-text tabular-text" style={{ fontSize: 12 }}>
              {subtitleText}
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleAddEmptyQuestion}
        >
          <Plus size={15} />
          <span>{addButtonLabel || (isBn ? 'প্রশ্ন যোগ করুন' : 'Add Question')}</span>
        </button>
      </div>

      {questions.length === 0 ? (
        <div className="empty-questions-box">{emptyText}</div>
      ) : (
        <div className="questions-edit-list">
          {questions.map((q, qIdx) => {
            const hasImage = Boolean(q.imageUrl && isValidQuestionImageUrl(q.imageUrl));
            const inputId = `${instanceId}-q-img-file-${qIdx}`;
            const isProcessing = processingIdx === qIdx;
            const errMsg = imageErrors[qIdx];

            return (
              <div
                key={`${q.id}_${qIdx}`}
                className="question-edit-card"
                data-question-index={qIdx}
                onPaste={(e) => handlePasteImage(qIdx, e)}
              >
                <div className="question-edit-top">
                  <span className="question-num-tag tabular-text">#{qIdx + 1}</span>
                  <textarea
                    rows={2}
                    className="text-input question-stem-textarea"
                    aria-label={`Question ${qIdx + 1}`}
                    placeholder={isBn ? 'প্রশ্ন লিখুন (অথবা সরাসরি ছবি পেস্ট করুন)...' : 'Question text (or paste image)...'}
                    value={q.text}
                    onChange={(e) => updateQuestion(qIdx, { text: e.target.value })}
                  />
                  <div className="question-card-actions">
                    <button
                      type="button"
                      className="icon-btn question-move-btn"
                      aria-label={`Move question ${qIdx + 1} up`}
                      title={isBn ? 'উপরে নিন' : 'Move up'}
                      disabled={qIdx === 0}
                      onClick={() => moveQuestion(qIdx, -1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn question-move-btn"
                      aria-label={`Move question ${qIdx + 1} down`}
                      title={isBn ? 'নিচে নিন' : 'Move down'}
                      disabled={qIdx === questions.length - 1}
                      onClick={() => moveQuestion(qIdx, 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove question ${qIdx + 1}`}
                      title={isBn ? 'প্রশ্ন মুছুন' : 'Delete question'}
                      style={{ color: 'var(--danger)' }}
                      onClick={() => removeQuestion(qIdx)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {/* Question Image Attachment & Preview */}
                <div className="question-image-editor">
                  {hasImage ? (
                    <div className="question-image-attached">
                      <div className="question-image-preview-wrap">
                        <img
                          src={q.imageUrl}
                          alt={isBn ? `প্রশ্ন ${qIdx + 1}-এর ছবি` : `Question ${qIdx + 1} image`}
                          className="question-image-preview"
                          onError={() => {
                            setErrorForIdx(
                              qIdx,
                              isBn
                                ? 'ছবির লিংকটি লোড হচ্ছে না। অনুগ্রহ করে পাবলিক লিংক দিন অথবা ডিভাইস থেকে ছবি আপলোড করুন।'
                                : 'Could not load image from that URL. Try uploading from device or use a public link.'
                            );
                          }}
                        />
                      </div>
                      <div className="question-image-attached-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={isProcessing}
                          onClick={() => openFilePicker(qIdx)}
                        >
                          <ImagePlus size={14} />
                          <span>
                            {isProcessing
                              ? isBn
                                ? 'প্রসেস হচ্ছে...'
                                : 'Processing...'
                              : isBn
                                ? 'ছবি পরিবর্তন'
                                : 'Change Image'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => {
                            updateQuestion(qIdx, { imageUrl: undefined });
                            setErrorForIdx(qIdx, '');
                          }}
                        >
                          <Trash2 size={14} />
                          <span>{isBn ? 'ছবি মুছুন' : 'Remove Image'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="question-image-toolbar">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm question-img-upload-btn"
                        disabled={isProcessing}
                        onClick={() => openFilePicker(qIdx)}
                      >
                        <ImagePlus size={15} />
                        <span>
                          {isProcessing
                            ? isBn
                              ? 'ছবি প্রসেস হচ্ছে...'
                              : 'Processing...'
                            : isBn
                              ? 'প্রশ্নের সাথে ছবি যুক্ত করুন'
                              : 'Attach Image'}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          if (urlInputIdx === qIdx) {
                            setUrlInputIdx(null);
                            setUrlDraft('');
                          } else {
                            setUrlInputIdx(qIdx);
                            setUrlDraft(q.imageUrl || '');
                            setErrorForIdx(qIdx, '');
                          }
                        }}
                      >
                        <Link2 size={14} />
                        <span>{isBn ? 'ছবির লিংক দিন' : 'Image URL'}</span>
                      </button>
                    </div>
                  )}

                  <input
                    id={inputId}
                    ref={(el) => {
                      fileInputRefs.current[qIdx] = el;
                    }}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      e.target.value = '';
                      void handleImageFilePicked(qIdx, file);
                    }}
                  />

                  {urlInputIdx === qIdx && (
                    <div className="question-image-url-row">
                      <input
                        type="url"
                        className="text-input"
                        placeholder="https://example.com/diagram.png"
                        value={urlDraft}
                        onChange={(e) => setUrlDraft(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleApplyImageUrl(qIdx)}
                      >
                        {isBn ? 'যুক্ত করুন' : 'Apply'}
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={isBn ? 'বাতিল' : 'Cancel'}
                        onClick={() => {
                          setUrlInputIdx(null);
                          setUrlDraft('');
                          setErrorForIdx(qIdx, '');
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}

                  {errMsg && <div className="field-error">{errMsg}</div>}
                </div>

                {/* Options Grid */}
                <div className="options-edit-grid">
                  {q.options.map((opt, optIdx) => {
                    const isCorrect = q.correctIndex === optIdx;
                    return (
                      <div key={optIdx} className={`option-edit-row ${isCorrect ? 'is-correct' : ''}`}>
                        <button
                          type="button"
                          className={`option-correct-toggle ${isCorrect ? 'active' : ''}`}
                          onClick={() => updateQuestion(qIdx, { correctIndex: optIdx })}
                          title={isBn ? 'সঠিক উত্তর হিসেবে বেছে নিন' : 'Mark as correct answer'}
                          aria-label={`Set option ${getOptionLabel(optIdx, lang)} as correct answer for question ${qIdx + 1}`}
                        >
                          <CheckCircle2 size={16} />
                          <span>{getOptionLabel(optIdx, lang)}</span>
                        </button>
                        <input
                          type="text"
                          className="option-text-input"
                          aria-label={`Question ${qIdx + 1} Option ${getOptionLabel(optIdx, lang)}`}
                          value={opt}
                          onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                          placeholder={`${isBn ? 'অপশন' : 'Option'} ${getOptionLabel(optIdx, lang)}`}
                        />
                        {q.options.length > BLUEPRINT_LIMITS.MIN_OPTIONS && (
                          <button
                            type="button"
                            className="icon-btn option-remove-btn"
                            aria-label={`Remove option ${getOptionLabel(optIdx, lang)}`}
                            title={isBn ? 'অপশন মুছুন' : 'Remove option'}
                            onClick={() => removeOption(qIdx, optIdx)}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {q.options.length < BLUEPRINT_LIMITS.MAX_OPTIONS && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
                      onClick={() => addOption(qIdx)}
                    >
                      <Plus size={13} />
                      <span>{isBn ? 'অপশন যোগ করুন' : 'Add Option'}</span>
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  className="explanation-input"
                  aria-label={`Explanation for question ${qIdx + 1}`}
                  placeholder={isBn ? 'সঠিক উত্তরের সংক্ষিপ্ত ব্যাখ্যা (ঐচ্ছিক)' : 'Brief explanation (optional)'}
                  value={q.explanation || ''}
                  onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
