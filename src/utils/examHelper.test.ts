import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTotalMarks,
  normalizeParsedQuestions,
  gradeExamSubmission,
  canStudentViewResult,
  validateStudentInfo,
  formatCountdown,
  createValidId,
  createHighEntropyId,
  buildFolderBreadcrumbs,
  countExamsInFolderTree,
  filterExamsForView,
  buildQuestionPool,
  selectRandomQuestionsFromPool,
  applyAiSelectedPoolIndices,
  parseMcqDocumentLocally,
  selectSpecialQuestionsLocally,
  calculateAutoQuizMinutes,
  getStudentOrganizableExams,
  collectTopicChapterGroups,
  buildStudentCustomExam,
  SAMPLE_DEMO_EXAM_BANK,
  SAMPLE_DEMO_FOLDERS,
  BLUEPRINT_LIMITS,
} from './examHelper';

test('calculateTotalMarks handles decimals and empty counts safely', () => {
  assert.equal(calculateTotalMarks(10, 2), 20);
  assert.equal(calculateTotalMarks(7, 1.5), 10.5);
  assert.equal(calculateTotalMarks(0, 5), 0);
  assert.equal(calculateTotalMarks(5, -2), 0);
});

test('normalizeParsedQuestions strips invalid items, clamps correctIndex, and bounds lengths', () => {
  const parsed = normalizeParsedQuestions([
    {
      question: 'Capital of Bangladesh?',
      options: ['Chattogram', 'Dhaka', 'Sylhet', 'Khulna'],
      correctIndex: 1,
      explanation: 'Dhaka is the capital.',
    },
    {
      text: 'Invalid single option',
      options: ['Only one'],
      correctIndex: 0,
    },
    {
      text: 'Out of range answer index defaults safely',
      options: ['Opt A', 'Opt B'],
      correctIndex: 9,
    },
  ]);

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, 'q_1');
  assert.equal(parsed[0].correctIndex, 1);
  assert.equal(parsed[1].id, 'q_2');
  assert.equal(parsed[1].correctIndex, 0);
});

test('gradeExamSubmission computes score, counts, and per-question breakdown accurately', () => {
  const questions = [
    { id: 'q_1', text: 'Q1', options: ['A', 'B', 'C', 'D'] },
    { id: 'q_2', text: 'Q2', options: ['A', 'B', 'C', 'D'] },
    { id: 'q_3', text: 'Q3', options: ['A', 'B', 'C', 'D'] },
  ];
  const result = gradeExamSubmission(questions, [1, 0, -1], [1, 2, 3], 2.5, ['Exp1', 'Exp2', 'Exp3']);

  assert.equal(result.correctCount, 1);
  assert.equal(result.wrongCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.score, 2.5);
  assert.equal(result.maxMarks, 7.5);
  assert.equal(result.percentage, 33);
  assert.equal(result.perQuestion[0].isCorrect, true);
  assert.equal(result.perQuestion[1].isCorrect, false);
  assert.equal(result.perQuestion[1].correctIndex, 2);
  assert.equal(result.perQuestion[2].chosenIndex, -1);
});

test('canStudentViewResult respects immediate vs delayed publishing states', () => {
  assert.equal(canStudentViewResult({ resultMode: 'immediate', resultPublished: true }), true);
  assert.equal(canStudentViewResult({ resultMode: 'delayed', resultPublished: false }), false);
  assert.equal(canStudentViewResult({ resultMode: 'delayed', resultPublished: true }), true);
});

test('validateStudentInfo checks required Name, Class, and Roll', () => {
  assert.deepEqual(validateStudentInfo({ name: '', studentClass: '10', roll: '12' }), {
    valid: false,
    errorKey: 'invalidStudentName',
  });
  assert.deepEqual(validateStudentInfo({ name: 'Rahim', studentClass: '  ', roll: '12' }), {
    valid: false,
    errorKey: 'invalidStudentClass',
  });
  assert.deepEqual(validateStudentInfo({ name: 'Rahim', studentClass: 'Class 9', roll: '' }), {
    valid: false,
    errorKey: 'invalidStudentRoll',
  });
  assert.deepEqual(validateStudentInfo({ name: 'Rahim', studentClass: 'Class 9', roll: '104' }), {
    valid: true,
  });
});

test('formatCountdown renders MM:SS and HH:MM:SS cleanly', () => {
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(3661), '01:01:01');
});

test('createValidId and createHighEntropyId match blueprint ID_REGEX and minimum length guards', () => {
  const id = createValidId('ex!@#');
  assert.match(id, BLUEPRINT_LIMITS.ID_REGEX);

  const guestUid = createHighEntropyId('guest');
  assert.match(guestUid, /^guest_[a-zA-Z0-9_-]+$/);
  assert.ok(guestUid.length >= 20, `expected guestUid >= 20, got ${guestUid.length}`);

  const subId = createHighEntropyId('sub');
  assert.match(subId, /^sub_[a-zA-Z0-9_-]+$/);
  assert.ok(subId.length >= 28, `expected subId >= 28, got ${subId.length}`);
});

test('folder breadcrumbs, counts, and exam folder filtering handle hierarchy safely', () => {
  const folders = [
    ...SAMPLE_DEMO_FOLDERS,
    {
      id: 'demo_sub_bangla',
      name: 'সমাস বিশেষ',
      parentId: 'demo_folder_bangla',
      status: 'active' as const,
      createdBy: 'demo',
    },
  ];
  const crumbs = buildFolderBreadcrumbs(folders, 'demo_sub_bangla');
  assert.equal(crumbs.length, 2);
  assert.equal(crumbs[0].id, 'demo_folder_bangla');
  assert.equal(crumbs[1].id, 'demo_sub_bangla');

  const banglaCount = countExamsInFolderTree('demo_folder_bangla', folders, SAMPLE_DEMO_EXAM_BANK);
  assert.equal(banglaCount, 2);

  const onlyBangla = filterExamsForView(SAMPLE_DEMO_EXAM_BANK, 'demo_folder_bangla');
  assert.equal(onlyBangla.length, 2);

  const searchAll = filterExamsForView(SAMPLE_DEMO_EXAM_BANK, '', 'সৌরজগত');
  assert.equal(searchAll.length, 1);
  assert.equal(searchAll[0].id, 'demo_science_mcq_1');
});

test('buildQuestionPool deduplicates and preserves answer keys across exams', () => {
  const pool = buildQuestionPool(SAMPLE_DEMO_EXAM_BANK, {});
  assert.equal(pool.length, 9);
  assert.equal(pool[0].poolIndex, 0);
  assert.equal(pool[0].correctIndex, 1);

  const pickedRandom = selectRandomQuestionsFromPool(pool, 4, () => 0.25);
  assert.equal(pickedRandom.length, 4);
  assert.equal(pickedRandom[0].id, 'q_1');
  assert.equal(pickedRandom[3].id, 'q_4');

  const aiMapped = applyAiSelectedPoolIndices(pool, [
    { poolIndex: 3, difficulty: 'easy', reason: 'Direct literary fact' },
    { poolIndex: 3, difficulty: 'easy', reason: 'Duplicate should be ignored' },
    { poolIndex: 999, difficulty: 'hard' },
    { poolIndex: 6, difficulty: 'hard', reason: 'Grammar application' },
  ]);
  assert.equal(aiMapped.length, 2);
  assert.equal(aiMapped[0].correctIndex, pool[3].correctIndex);
  assert.equal(aiMapped[1].correctIndex, pool[6].correctIndex);
  assert.match(aiMapped[0].explanation || '', /^\[EASY\]/);
});

test('parseMcqDocumentLocally parses Bangla inline options and wrapped answer keys accurately', () => {
  const doc = `
১. পানির রাসায়নিক সংকেত কী?
ক) CO2 খ) H2O গ) NaCl ঘ) O2

২. কোন প্রক্রিয়ায় তড়িৎ বিশ্লেষণ করা হয়?
ক) তড়িৎ প্রলেপন খ) তড়িৎ মুদ্রণ গ) গ্যালভানাইজেশন ঘ) তড়িৎ বিশ্লেষ্য কোষের মাধ্যমে

৩. সোডিয়ামের প্রতীক কী?
ক) S খ) Si গ) Na ঘ) N

উত্তর: ১. খ, ২.
ঘ, ৩. গ
`;

  const res = parseMcqDocumentLocally(doc);
  assert.equal(res.questions.length, 3);
  assert.equal(res.questions[0].options.length, 4);
  assert.equal(res.questions[0].correctIndex, 1);
  assert.equal(res.questions[1].text, 'কোন প্রক্রিয়ায় তড়িৎ বিশ্লেষণ করা হয়?');
  assert.equal(res.questions[1].options[3], 'তড়িৎ বিশ্লেষ্য কোষের মাধ্যমে');
  assert.equal(res.questions[1].correctIndex, 3);
  assert.equal(res.questions[2].correctIndex, 2);
});

test('parseMcqDocumentLocally handles English options, inline answers, and checkmarks', () => {
  const doc = `
1. Capital of France?
A) Berlin
B) Madrid
C) Paris ✓
D) Rome

What is 2 + 2?
(a) 3
(b) 4
(c) 5
(d) 6
Answer: b
`;
  const res = parseMcqDocumentLocally(doc);
  assert.equal(res.questions.length, 2);
  assert.equal(res.questions[0].correctIndex, 2);
  assert.equal(res.questions[0].options[2], 'Paris');
  assert.equal(res.questions[1].text, 'What is 2 + 2?');
  assert.equal(res.questions[1].correctIndex, 1);
});

test('selectSpecialQuestionsLocally selects requested count across difficulty modes', () => {
  const pool = buildQuestionPool(SAMPLE_DEMO_EXAM_BANK, {});
  const balanced = selectSpecialQuestionsLocally(pool, 4, 'balanced');
  assert.equal(balanced.length, 4);
  const hard = selectSpecialQuestionsLocally(pool, 3, 'hard');
  assert.equal(hard.length, 3);
});

test('student custom quiz helpers mix topics, randomize count, and enforce 1 min per question', () => {
  assert.equal(calculateAutoQuizMinutes(10), 10);
  assert.equal(calculateAutoQuizMinutes(25), 25);
  assert.equal(calculateAutoQuizMinutes(0), 1);
  assert.equal(calculateAutoQuizMinutes(999), BLUEPRINT_LIMITS.MAX_QUESTIONS);

  const delayedCloudExam = {
    ...SAMPLE_DEMO_EXAM_BANK[0],
    id: 'cloud_delayed_1',
    isDemo: false,
    resultMode: 'delayed' as const,
    resultPublished: false,
    status: 'published' as const,
    folderId: '',
  };
  const liveCloudExam = {
    ...SAMPLE_DEMO_EXAM_BANK[1],
    id: 'cloud_live_1',
    isDemo: false,
    resultPublished: true,
    status: 'published' as const,
    folderId: '',
  };

  const studentPlayable = getStudentOrganizableExams(
    [...SAMPLE_DEMO_EXAM_BANK, delayedCloudExam, liveCloudExam],
    false
  );
  assert.equal(studentPlayable.some((e) => e.id === 'cloud_delayed_1'), false);
  assert.equal(studentPlayable.some((e) => e.id === 'cloud_live_1'), true);

  const groups = collectTopicChapterGroups(SAMPLE_DEMO_FOLDERS, studentPlayable, 'en');
  assert.equal(groups.length, 3);
  assert.equal(groups[0].id, '__ROOT__');

  const pool = buildQuestionPool(SAMPLE_DEMO_EXAM_BANK, {});
  const customExam = buildStudentCustomExam({
    pool,
    requestedCount: 7,
    selectedSources: SAMPLE_DEMO_EXAM_BANK,
    lang: 'en',
    rng: () => 0.42,
  });

  assert.ok(customExam);
  assert.equal(customExam.isCustomPractice, true);
  assert.equal(customExam.questionCount, 7);
  assert.equal(customExam.questions.length, 7);
  assert.equal(customExam.durationMinutes, 7);
  assert.equal(customExam.totalMarks, 7);
  assert.equal(customExam.demoAnswerKey?.length, 7);
});

