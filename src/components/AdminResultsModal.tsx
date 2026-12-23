import React, { useEffect, useState } from 'react';
import {
  AnswerKeyRecord,
  ExamRecord,
  ExamSubmissionRecord,
  gradeExamSubmission,
} from '../utils/examHelper';
import {
  fetchAllExamSubmissions,
  fetchAnswerKey,
  publishDelayedResultsBatch,
} from '../appsScriptExam';
import { CheckCircle2, Send, X } from 'lucide-react';

interface AdminResultsModalProps {
  lang: 'bn' | 'en';
  exam: ExamRecord;
  onClose: () => void;
  onPublished: (examId: string) => void;
}

export const AdminResultsModal: React.FC<AdminResultsModalProps> = ({
  lang,
  exam,
  onClose,
  onPublished,
}) => {
  const isBn = lang === 'bn';
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<ExamSubmissionRecord[]>([]);
  const [answerKey, setAnswerKey] = useState<AnswerKeyRecord | null>(null);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchAllExamSubmissions(exam.id), fetchAnswerKey(exam.id)])
      .then(([subs, key]) => {
        if (!active) return;
        setSubmissions(subs);
        setAnswerKey(key);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load submissions');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [exam.id]);

  async function handlePublishAll() {
    setError('');
    setPublishing(true);
    try {
      await publishDelayedResultsBatch(exam);
      const updated = await fetchAllExamSubmissions(exam.id);
      setSubmissions(updated);
      onPublished(exam.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish results');
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="exam-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-results-title">
      <div className="exam-modal-shell">
        <div className="exam-modal-header">
          <div>
            <h2 id="admin-results-title" className="sheet-title">
              {isBn ? 'পরীক্ষার রেজাল্ট ও পাবলিশ' : 'Exam Results & Publish'}
            </h2>
            <div className="muted-text" style={{ fontSize: 12 }}>
              {exam.title} · {exam.subject}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={isBn ? 'বন্ধ করুন' : 'Close'}>
            <X size={20} />
          </button>
        </div>

        <div className="exam-modal-body">
          <div className="admin-publish-banner">
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>
                {exam.resultPublished
                  ? isBn
                    ? 'ফলাফল প্রকাশিত হয়েছে'
                    : 'Results Published'
                  : isBn
                    ? 'ফলাফল এখনো প্রকাশিত হয়নি (অপেক্ষমাণ)'
                    : 'Results Held (Not Yet Published)'}
              </div>
              <div className="muted-text" style={{ fontSize: 12 }}>
                {isBn
                  ? `মোট জমা: ${submissions.length} জন শিক্ষার্থী`
                  : `Total submissions: ${submissions.length}`}
              </div>
            </div>

            {exam.resultPublished ? (
              <span className="status-badge published">
                <CheckCircle2 size={14} />
                <span>{isBn ? 'পাবলিশড' : 'Published'}</span>
              </span>
            ) : (
              <button
                type="button"
                id="btn-publish-all-results"
                className="btn btn-primary"
                disabled={publishing || loading}
                onClick={handlePublishAll}
              >
                <Send size={15} />
                <span>
                  {publishing
                    ? isBn
                      ? 'পাবলিশ হচ্ছে...'
                      : 'Publishing...'
                    : isBn
                      ? 'সব রেজাল্ট একসাথে পাবলিশ করুন'
                      : 'Publish All Results'}
                </span>
              </button>
            )}
          </div>

          {error && <div className="field-error" style={{ marginBottom: 10 }}>{error}</div>}

          {loading ? (
            <div className="state-card">
              <div className="spinner-inline" />
            </div>
          ) : submissions.length === 0 ? (
            <div className="state-card">
              <h3>{isBn ? 'এখনো কেউ পরীক্ষা জমা দেয়নি' : 'No Submissions Yet'}</h3>
              <p>
                {isBn
                  ? 'শিক্ষার্থীরা পরীক্ষা দিলে তাদের নাম, শ্রেণি, রোল ও মার্কস এখানে দেখা যাবে।'
                  : 'Student names, classes, rolls, and scores will appear here once submitted.'}
              </p>
            </div>
          ) : (
            <div className="submissions-list">
              {submissions.map((sub) => {
                const live = answerKey
                  ? gradeExamSubmission(
                      exam.questions,
                      sub.answers,
                      answerKey.answers,
                      exam.marksPerQuestion
                    )
                  : null;
                const displayScore = typeof sub.score === 'number' ? sub.score : live?.score ?? 0;
                const displayCorrect =
                  typeof sub.correctCount === 'number'
                    ? sub.correctCount
                    : live?.correctCount ?? 0;

                return (
                  <div key={sub.id} className="manage-row">
                    <div className="manage-row-info">
                      <div className="manage-row-title">
                        {sub.studentName}
                      </div>
                      <div className="manage-row-sub">
                        {isBn ? 'শ্রেণি:' : 'Class:'} {sub.studentClass} · {isBn ? 'রোল:' : 'Roll:'} {sub.studentRoll}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="tabular-text" style={{ fontWeight: 700, fontSize: 15, color: 'var(--accent)' }}>
                        {displayScore} / {sub.maxMarks || exam.totalMarks}
                      </div>
                      <div className="muted-text" style={{ fontSize: 11 }}>
                        {isBn ? 'সঠিক:' : 'Correct:'} {displayCorrect}/{exam.questionCount}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
