import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidQuestionImageUrl,
  sanitizeQuestionImageUrl,
  extractQuestionImageMap,
  mergeQuestionImagesIntoQuestions,
} from './questionImage';
import {
  ExamQuestionPublic,
  buildQuestionPool,
  buildStudentCustomExam,
  normalizeParsedQuestions,
  selectRandomQuestionsFromPool,
  SAMPLE_DEMO_EXAM_BANK,
} from './examHelper';
import { parseSyncedQuestionImagesFromSettings } from '../appsScriptExam';

test('isValidQuestionImageUrl accepts https URLs and safe raster data URLs while rejecting unsafe inputs', () => {
  assert.equal(isValidQuestionImageUrl('https://example.com/diagram.png'), true);
  assert.equal(
    isValidQuestionImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='),
    true
  );
  assert.equal(
    isValidQuestionImageUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='),
    false
  );
  assert.equal(isValidQuestionImageUrl('javascript:alert(1)'), false);
  assert.equal(isValidQuestionImageUrl('http://example.com/a.png'), false);
  assert.equal(sanitizeQuestionImageUrl('  https://cdn.site/q1.webp  '), 'https://cdn.site/q1.webp');
  assert.equal(
    sanitizeQuestionImageUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view?usp=sharing'),
    'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQrSt&sz=w1200'
  );
});

test('extractQuestionImageMap and mergeQuestionImagesIntoQuestions round-trip cleanly', () => {
  const questions = [
    { id: 'q_1', text: 'Q1', options: ['A', 'B'], imageUrl: 'https://example.com/1.png' },
    { id: 'q_2', text: 'Q2', options: ['C', 'D'] },
  ];
  const map = extractQuestionImageMap(questions);
  assert.deepEqual(map, { q_1: 'https://example.com/1.png' });

  const stripped: ExamQuestionPublic[] = questions.map(({ id, text, options }) => ({ id, text, options }));
  const merged = mergeQuestionImagesIntoQuestions(stripped, map);
  assert.equal(merged[0].imageUrl, 'https://example.com/1.png');
  assert.equal(merged[1].imageUrl, undefined);
});

test('examHelper preserves imageUrl through normalization, pooling, and custom quizzes', () => {
  const normalized = normalizeParsedQuestions([
    {
      question: 'Identify the organ shown in the figure.',
      options: ['Heart', 'Liver', 'Kidney', 'Lung'],
      correctIndex: 0,
      imageUrl: 'https://example.com/heart.jpg',
    },
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].imageUrl, 'https://example.com/heart.jpg');

  const examWithImg = {
    ...SAMPLE_DEMO_EXAM_BANK[0],
    id: 'img_exam_1',
    questions: [
      {
        id: 'q_1',
        text: 'Figure question',
        options: ['A', 'B', 'C', 'D'],
        imageUrl: 'https://example.com/fig1.png',
      },
    ],
    demoAnswerKey: [1],
    demoExplanations: ['Explanation'],
  };

  const pool = buildQuestionPool([examWithImg], {});
  assert.equal(pool.length, 1);
  assert.equal(pool[0].imageUrl, 'https://example.com/fig1.png');

  const randomPicked = selectRandomQuestionsFromPool(pool, 1, () => 0.1);
  assert.equal(randomPicked[0].imageUrl, 'https://example.com/fig1.png');

  const customExam = buildStudentCustomExam({
    pool,
    requestedCount: 1,
    selectedSources: [examWithImg],
    lang: 'en',
    rng: () => 0.1,
  });
  assert.ok(customExam);
  assert.equal(customExam.questions[0].imageUrl, 'https://example.com/fig1.png');
});

test('parseSyncedQuestionImagesFromSettings supports per-question and legacy keys', () => {
  const parsed = parseSyncedQuestionImagesFromSettings({
    exam_qimg_exam_1__q_1: 'data:image/jpeg;base64,/9j/4AAQ==',
    exam_qimg_exam_1__q_2: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view',
    exam_qimg_exam_1__q_3: '',
    exam_qimg_exam_2: JSON.stringify({
      q_1: 'https://example.com/legacy.png',
      q_bad: 'javascript:alert(1)',
    }),
    unrelated_key: 'hello',
  });

  assert.deepEqual(parsed.exam_1, {
    q_1: 'data:image/jpeg;base64,/9j/4AAQ==',
    q_2: 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQrSt&sz=w1200',
  });
  assert.deepEqual(parsed.exam_2, {
    q_1: 'https://example.com/legacy.png',
  });
});
