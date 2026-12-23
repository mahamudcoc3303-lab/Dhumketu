import React, { useEffect, useState } from 'react';
import {
  AnswerKeyRecord,
  ExamRecord,
  ExamSubmissionRecord,
  canStudentViewResult,
  formatCountdown,
  getOptionLabel,
  gradeExamSubmission,
  validateStudentInfo,
} from '../utils/examHelper';
import { fetchAnswerKey, submitStudentAttempt } from '../appsScriptExam';
import { isValidQuestionImageUrl } from '../utils/questionImage';
import { Clock, CheckCircle2, XCircle, HelpCircle, Award, RotateCcw, X, ZoomIn } from 'lucide-react';

interface StudentExamRunnerProps {
  lang: 'bn' | 'en';
  exam: ExamRecord;
  existingSubmission?: ExamSubmissionRecord | null;
  onClose: () => void;
  onSubmitted: (submission: ExamSubmissionRecord) => void;
  onPracticeAgain?: () => void;
}

type RunnerStage = 'intro' | 'taking' | 'submitted';

export const StudentExamRunner: React.FC<StudentExamRunnerProps> = ({
  lang,
  exam,
  existingSubmission,
  onClose,
  onSubmitted,
  onPracticeAgain,
}) => {
  const isBn = lang === 'bn';
  const isLocalGraded = Boolean(exam.isDemo || exam.isCustomPractice);
  const [stage, setStage] = useState<RunnerStage>(
    existingSubmission ? 'submitted' : exam.isCustomPractice ? 'taking' : 'intro'
  );

  const [studentName, setStudentName] = useState(
    existingSubmission?.studentName ||
      (exam.isCustomPractice ? (isBn ? 'শিক্ষার্থী (প্র্যাকটিস)' : 'Student (Practice)') : '')
  );
  const [studentClass, setStudentClass] = useState(
    existingSubmission?.studentClass ||
      (exam.isCustomPractice ? (isBn ? 'কাস্টম কুইজ' : 'Custom Quiz') : '')
  );
  const [studentRoll, setStudentRoll] = useState(
    existingSubmission?.studentRoll || (exam.isCustomPractice ? '-' : '')
  );
  const [formError, setFormError] = useState('');

  const [chosenAnswers, setChosenAnswers] = useState<number[]>(
    () => existingSubmission?.answers || exam.questions.map(() => -1)
  );
  const [secondsLeft, setSecondsLeft] = useState(exam.durationMinutes * 60);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);

  const [submissionRecord, setSubmissionRecord] = useState<ExamSubmissionRecord | null>(
    existingSubmission || null
  );
  const [answerKey, setAnswerKey] = useState<AnswerKeyRecord | null>(() => {
    if (isLocalGraded && exam.demoAnswerKey) {
      return {
        examId: exam.id,
        createdBy: exam.isCustomPractice ? 'practice' : 'demo',
        answers: exam.demoAnswerKey,
        explanations: exam.demoExplanations || [],
      };
    }
    return null;
  });

  useEffect(() => {
    if (stage !== 'submitted' || isLocalGraded || answerKey || !canStudentViewResult(exam)) return;
    let active = true;
    fetchAnswerKey(exam.id)
      .then((key) => {
        if (active && key) setAnswerKey(key);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [stage, exam, answerKey]);

  const submitRef = React.useRef<(() => void) | null>(null);
  const modalBodyRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }
  }, [stage]);

  useEffect(() => {
    if (stage !== 'taking') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          submitRef.current?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  async function handleStartExam(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    const check = validateStudentInfo({
      name: studentName,
      studentClass,
      roll: studentRoll,
    });
    if (!check.valid) {
      if (check.errorKey === 'invalidStudentName') {
        setFormError(isBn ? 'অনুগ্রহ করে আপনার নাম লিখুন।' : 'Please enter your Name.');
      } else if (check.errorKey === 'invalidStudentClass') {
        setFormError(isBn ? 'অনুগ্রহ করে আপনার শ্রেণি / ক্লাস লিখুন।' : 'Please enter your Class.');
      } else {
        setFormError(isBn ? 'অনুগ্রহ করে আপনার রোল নম্বর লিখুন।' : 'Please enter your Roll number.');
      }
      return;
    }

    setChosenAnswers(exam.questions.map(() => -1));
    setSecondsLeft(exam.durationMinutes * 60);
    setStage('taking');
  }

  async function handleFinalSubmit() {
    if (submitting || stage !== 'taking') return;
    setSubmitError('');
    setSubmitting(true);

    const usedSeconds = Math.max(1, exam.durationMinutes * 60 - secondsLeft);

    try {
      if (isLocalGraded) {
        const sub: ExamSubmissionRecord = {
          id: `${exam.isCustomPractice ? 'practice' : 'demo'}_sub_${Date.now()}`,
          examId: exam.id,
          studentUid: exam.isCustomPractice ? 'practice_student' : 'demo_student',
          studentName: studentName.trim(),
          studentClass: studentClass.trim(),
          studentRoll: studentRoll.trim(),
          answers: chosenAnswers,
          durationUsedSeconds: usedSeconds,
          maxMarks: exam.totalMarks,
          status: 'graded',
          createdAtMs: Date.now(),
        };
        setSubmissionRecord(sub);
        setStage('submitted');
        onSubmitted(sub);
        return;
      }

      const res = await submitStudentAttempt(
        exam,
        {
          name: studentName,
          studentClass,
          roll: studentRoll,
        },
        chosenAnswers,
        usedSeconds
      );
      setSubmissionRecord(res.submission);
      if (res.answerKey) setAnswerKey(res.answerKey);
      setStage('submitted');
      onSubmitted(res.submission);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  submitRef.current = () => {
    void handleFinalSubmit();
  };

  const answeredCount = chosenAnswers.filter((a) => a >= 0).length;
  const resultVisible = canStudentViewResult(exam) && Boolean(answerKey);
  const breakdown =
    resultVisible && answerKey && submissionRecord
      ? gradeExamSubmission(
          exam.questions,
          submissionRecord.answers,
          answerKey.answers,
          exam.marksPerQuestion,
          answerKey.explanations
        )
      : null;

  return (
    <div className="exam-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="runner-title">
      <div className="exam-modal-shell exam-runner-shell">
        <div className="exam-modal-header">
          <div style={{ minWidth: 0 }}>
            <h2
              id="runner-title"
              className="sheet-title"
              style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {exam.title}
            </h2>
            <div className="muted-text" style={{ fontSize: 12 }}>
              {exam.subject} · {exam.questionCount} {isBn ? 'প্রশ্ন' : 'Qs'} · {exam.totalMarks} {isBn ? 'মার্কস' : 'Marks'}
            </div>
          </div>

          {stage === 'taking' ? (
            <div className={`exam-timer-badge tabular-text ${secondsLeft <= 60 ? 'urgent' : ''}`} aria-live="polite">
              <Clock size={15} />
              <span>{formatCountdown(secondsLeft)}</span>
            </div>
          ) : (
            <button type="button" className="icon-btn" onClick={onClose} aria-label={isBn ? 'বন্ধ করুন' : 'Close'}>
              <X size={20} />
            </button>
          )}
        </div>

        <div className="exam-modal-body" ref={modalBodyRef}>
          {/* STAGE 1: Student Name, Class, Roll Gate */}
          {stage === 'intro' && (
            <form className="stack-form" onSubmit={handleStartExam}>
              <div className="exam-summary-banner">
                <div className="exam-summary-item">
                  <span className="muted-text">{isBn ? 'বিষয়' : 'Subject'}</span>
                  <strong>{exam.subject}</strong>
                </div>
                <div className="exam-summary-item">
                  <span className="muted-text">{isBn ? 'পূর্ণমান' : 'Total Marks'}</span>
                  <strong className="tabular-text">{exam.totalMarks}</strong>
                </div>
                <div className="exam-summary-item">
                  <span className="muted-text">{isBn ? 'সময়' : 'Duration'}</span>
                  <strong className="tabular-text">{exam.durationMinutes} {isBn ? 'মিনিট' : 'min'}</strong>
                </div>
                <div className="exam-summary-item">
                  <span className="muted-text">{isBn ? 'ফলাফল' : 'Results'}</span>
                  <strong>
                    {exam.resultMode === 'immediate'
                      ? isBn
                        ? 'সাথে সাথেই'
                        : 'Immediate'
                      : isBn
                        ? 'পরে প্রকাশিত হবে'
                        : 'Published Later'}
                  </strong>
                </div>
              </div>

              {exam.description && (
                <p className="muted-text" style={{ margin: 0, fontSize: 13 }}>{exam.description}</p>
              )}

              <div className="field-group">
                <label className="field-label" htmlFor="st-name">
                  {isBn ? 'শিক্ষার্থীর নাম (Name) *' : 'Student Name *'}
                </label>
                <input
                  id="st-name"
                  type="text"
                  className="text-input"
                  placeholder={isBn ? 'আপনার পূর্ণ নাম লিখুন' : 'Enter your full name'}
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  required
                />
              </div>

              <div className="exam-form-grid">
                <div className="field-group">
                  <label className="field-label" htmlFor="st-class">
                    {isBn ? 'শ্রেণি (Class) *' : 'Class *'}
                  </label>
                  <input
                    id="st-class"
                    type="text"
                    className="text-input"
                    placeholder={isBn ? 'যেমন: দশম / Class 10' : 'e.g., Class 10'}
                    value={studentClass}
                    onChange={(e) => setStudentClass(e.target.value)}
                    required
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="st-roll">
                    {isBn ? 'রোল নম্বর (Roll) *' : 'Roll Number *'}
                  </label>
                  <input
                    id="st-roll"
                    type="text"
                    className="text-input"
                    placeholder={isBn ? 'যেমন: ১০১' : 'e.g., 101'}
                    value={studentRoll}
                    onChange={(e) => setStudentRoll(e.target.value)}
                    required
                  />
                </div>
              </div>

              {formError && <div className="field-error">{formError}</div>}

              <p className="muted-text" style={{ margin: 0, fontSize: 12 }}>
                {isBn
                  ? 'কোনো লগইন বা অ্যাকাউন্ট ছাড়াই নাম, শ্রেণি ও রোল লিখে সরাসরি পরীক্ষা শুরু করুন।'
                  : 'No login required — enter your Name, Class, and Roll to begin.'}
              </p>

              <div className="btn-row" style={{ marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={onClose}>
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" id="btn-start-exam" className="btn btn-primary">
                  {isBn ? 'পরীক্ষা শুরু করুন' : 'Start Exam'}
                </button>
              </div>
            </form>
          )}

          {/* STAGE 2: Live Timed Questions */}
          {stage === 'taking' && (
            <div className="stack-form">
              <div className="exam-progress-bar-row">
                <span className="muted-text" style={{ fontSize: 13 }}>
                  {exam.isCustomPractice
                    ? isBn
                      ? 'কাস্টম প্র্যাকটিস · অটো ১ মিনিট / প্রশ্ন'
                      : 'Custom Practice · 1 min / question'
                    : `${studentName} · ${isBn ? 'শ্রেণি:' : 'Class:'} ${studentClass} · ${isBn ? 'রোল:' : 'Roll:'} ${studentRoll}`}
                </span>
                <span className="tabular-text" style={{ fontSize: 13, fontWeight: 700 }}>
                  {answeredCount} / {exam.questions.length}
                </span>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round((answeredCount / Math.max(1, exam.questions.length)) * 100)}%` }}
                />
              </div>

              <div className="quiz-questions-stack">
                {exam.questions.map((q, qIdx) => (
                  <article key={q.id + '_' + qIdx} className="quiz-q-card">
                    <div className="quiz-q-stem">
                      <span className="question-num-tag tabular-text">{qIdx + 1}</span>
                      <span style={{ whiteSpace: 'pre-line' }}>{q.text}</span>
                    </div>

                    {q.imageUrl && isValidQuestionImageUrl(q.imageUrl) && (
                      <div className="quiz-q-image-wrap">
                        <button
                          type="button"
                          className="quiz-q-image-btn"
                          onClick={() => setZoomedImageUrl(q.imageUrl!)}
                          aria-label={isBn ? `প্রশ্ন ${qIdx + 1}-এর ছবি বড় করে দেখুন` : `Zoom question ${qIdx + 1} image`}
                        >
                          <img
                            src={q.imageUrl}
                            alt={isBn ? `প্রশ্ন ${qIdx + 1}-এর ছবি` : `Question ${qIdx + 1} figure`}
                            className="quiz-q-image"
                          />
                          <span className="quiz-q-image-zoom-hint">
                            <ZoomIn size={13} />
                            <span>{isBn ? 'বড় করে দেখুন' : 'Tap to zoom'}</span>
                          </span>
                        </button>
                      </div>
                    )}

                    <div className="quiz-options-list">
                      {q.options.map((opt, optIdx) => {
                        const selected = chosenAnswers[qIdx] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            className={`quiz-option-btn ${selected ? 'selected' : ''}`}
                            onClick={() =>
                              setChosenAnswers((prev) =>
                                prev.map((a, i) => (i === qIdx ? optIdx : a))
                              )
                            }
                          >
                            <span className="quiz-opt-letter">{getOptionLabel(optIdx, lang)}</span>
                            <span className="quiz-opt-text">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>

              {submitError && <div className="field-error">{submitError}</div>}

              <div className="btn-row" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  id="btn-submit-exam"
                  className="btn btn-primary btn-full"
                  disabled={submitting}
                  onClick={handleFinalSubmit}
                >
                  {submitting
                    ? isBn
                      ? 'জমা হচ্ছে...'
                      : 'Submitting...'
                    : isBn
                      ? 'উত্তরপত্র সাবমিট করুন'
                      : 'Submit Exam'}
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3: Post-Submit Score + Answer Review OR Delayed Pending Card */}
          {stage === 'submitted' && submissionRecord && (
            <div className="stack-form">
              {!canStudentViewResult(exam) ? (
                <div className="state-card" style={{ margin: '10px auto' }}>
                  <div className="state-icon" style={{ color: 'var(--warning)', background: 'var(--warning-soft)' }}>
                    <Clock size={26} />
                  </div>
                  <h3>{isBn ? 'উত্তরপত্র জমা হয়েছে — ফলাফল অপেক্ষমাণ' : 'Submitted — Results Pending'}</h3>
                  <p>
                    {isBn
                      ? `${submissionRecord.studentName} (শ্রেণি: ${submissionRecord.studentClass}, রোল: ${submissionRecord.studentRoll}), আপনার উত্তর সফলভাবে সংরক্ষিত হয়েছে। অ্যাডমিন ফলাফল পাবলিশ করলে এখানেই আপনার মার্ক ও সঠিক উত্তর দেখতে পারবেন।`
                      : `${submissionRecord.studentName} (Class: ${submissionRecord.studentClass}, Roll: ${submissionRecord.studentRoll}), your answers are saved. Once the admin publishes results, your score and correct answers will appear here.`}
                  </p>
                  <button type="button" className="btn btn-primary" onClick={onClose}>
                    {isBn ? 'তালিকায় ফিরে যান' : 'Back to Exams'}
                  </button>
                </div>
              ) : !breakdown ? (
                <div className="state-card">
                  <div className="spinner-inline" />
                  <p style={{ marginTop: 10 }}>{isBn ? 'ফলাফল হিসাব করা হচ্ছে...' : 'Loading result...'}</p>
                </div>
              ) : (
                <>
                  <div className="result-score-hero">
                    <div className="result-hero-icon">
                      <Award size={28} />
                    </div>
                    <div>
                      <div className="result-score-big tabular-text">
                        {breakdown.score} / {breakdown.maxMarks}
                      </div>
                      <div className="muted-text" style={{ fontSize: 13 }}>
                        {exam.isCustomPractice
                          ? isBn
                            ? `কাস্টম প্র্যাকটিস · ${exam.questions.length} প্রশ্ন`
                            : `Custom Practice · ${exam.questions.length} Questions`
                          : `${submissionRecord.studentName} · ${isBn ? 'শ্রেণি:' : 'Class:'} ${submissionRecord.studentClass} · ${isBn ? 'রোল:' : 'Roll:'} ${submissionRecord.studentRoll}`}
                      </div>
                    </div>
                    <div className="result-pct-badge tabular-text">{breakdown.percentage}%</div>
                  </div>

                  <div className="result-stats-row">
                    <div className="result-stat ok">
                      <CheckCircle2 size={16} />
                      <span>{isBn ? 'সঠিক:' : 'Correct:'} {breakdown.correctCount}</span>
                    </div>
                    <div className="result-stat bad">
                      <XCircle size={16} />
                      <span>{isBn ? 'ভুল:' : 'Wrong:'} {breakdown.wrongCount}</span>
                    </div>
                    <div className="result-stat skip">
                      <HelpCircle size={16} />
                      <span>{isBn ? 'উত্তর দেননি:' : 'Skipped:'} {breakdown.unansweredCount}</span>
                    </div>
                  </div>

                  <h3 style={{ margin: '6px 0 2px', fontSize: 15, fontWeight: 700 }}>
                    {isBn ? 'সঠিক উত্তর ও পর্যালোচনা' : 'Correct Answers Review'}
                  </h3>

                  <div className="quiz-questions-stack">
                    {exam.questions.map((q, qIdx) => {
                      const item = breakdown.perQuestion[qIdx];
                      return (
                        <article key={q.id + '_' + qIdx} className="quiz-q-card">
                          <div className="quiz-q-stem">
                            <span className="question-num-tag tabular-text">{qIdx + 1}</span>
                            <span style={{ whiteSpace: 'pre-line' }}>{q.text}</span>
                          </div>
                          {q.imageUrl && isValidQuestionImageUrl(q.imageUrl) && (
                            <div className="quiz-q-image-wrap">
                              <button
                                type="button"
                                className="quiz-q-image-btn"
                                onClick={() => setZoomedImageUrl(q.imageUrl!)}
                                aria-label={isBn ? `প্রশ্ন ${qIdx + 1}-এর ছবি বড় করে দেখুন` : `Zoom question ${qIdx + 1} image`}
                              >
                                <img
                                  src={q.imageUrl}
                                  alt={isBn ? `প্রশ্ন ${qIdx + 1}-এর ছবি` : `Question ${qIdx + 1} figure`}
                                  className="quiz-q-image"
                                />
                              </button>
                            </div>
                          )}
                          <div className="quiz-options-list">
                            {q.options.map((opt, optIdx) => {
                              const isChosen = item.chosenIndex === optIdx;
                              const isRight = item.correctIndex === optIdx;
                              const cls = isRight
                                ? 'review-correct'
                                : isChosen && !isRight
                                  ? 'review-wrong'
                                  : '';
                              return (
                                <div key={optIdx} className={`quiz-review-opt ${cls}`}>
                                  <span className="quiz-opt-letter">{getOptionLabel(optIdx, lang)}</span>
                                  <span className="quiz-opt-text">{opt}</span>
                                  {isRight && (
                                    <span className="opt-tag ok">{isBn ? 'সঠিক উত্তর' : 'Correct'}</span>
                                  )}
                                  {isChosen && !isRight && (
                                    <span className="opt-tag bad">{isBn ? 'আপনার উত্তর' : 'Your pick'}</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          {item.explanation && (
                            <div className="review-explanation">
                              <strong>{isBn ? 'ব্যাখ্যা:' : 'Note:'}</strong> {item.explanation}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  {exam.isCustomPractice && onPracticeAgain ? (
                    <div className="btn-row">
                      <button type="button" className="btn btn-secondary" onClick={onPracticeAgain}>
                        <RotateCcw size={16} />
                        <span>{isBn ? 'নতুন র‍্যান্ডম কুইজ দিন' : 'New Random Mix'}</span>
                      </button>
                      <button type="button" className="btn btn-primary" onClick={onClose}>
                        {isBn ? 'বন্ধ করুন' : 'Done'}
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-primary btn-full" onClick={onClose}>
                      {isBn ? 'বন্ধ করুন' : 'Done'}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {zoomedImageUrl && (
          <div
            className="quiz-image-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={isBn ? 'প্রশ্নের ছবি' : 'Question image preview'}
            onClick={() => setZoomedImageUrl(null)}
          >
            <button
              type="button"
              className="quiz-image-lightbox-close"
              aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
              onClick={() => setZoomedImageUrl(null)}
            >
              <X size={20} />
            </button>
            <img
              src={zoomedImageUrl}
              alt={isBn ? 'প্রশ্নের ছবি' : 'Question image'}
              className="quiz-image-lightbox-img"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </div>
    </div>
  );
};
