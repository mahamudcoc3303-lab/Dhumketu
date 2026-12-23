import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOME_SCRIPT_SETTINGS_KEY,
  HomeScriptFolderRecord,
  buildHomeScriptFoldersSettingsPatch,
  getExpectedServiceForKind,
  getGoogleDrivePreviewUrl,
  getScriptFileLabelForKind,
  isSafeExternalUrl,
  parseHomeScriptFoldersFromSettings,
} from './homeScriptFolderHelper';

test('Home Script Folders round-trip Exam, PDF, Image, and File folders with separate logo keys', () => {
  const sampleLogo =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const folders: HomeScriptFolderRecord[] = [
    {
      id: 'hscf_exam_1',
      name: 'Physics Exam Sheet',
      kind: 'exam',
      parentId: '',
      description: 'Dedicated exam script',
      appsScriptUrl: 'https://script.google.com/macros/s/AKfycbExam123456/exec',
      logo: sampleLogo,
      createdBy: 'Admin',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 'hscf_pdf_1',
      name: 'Biology PDF Library',
      kind: 'pdf',
      parentId: 'home_1',
      description: 'Dedicated PDF Drive',
      appsScriptUrl: 'https://script.google.com/macros/s/AKfycbPdf123456/exec',
      createdBy: 'Admin',
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
    {
      id: 'hscf_bad',
      name: 'Bad URL',
      kind: 'image',
      parentId: '',
      description: '',
      appsScriptUrl: 'https://evil.example.com/exec',
      createdBy: 'Admin',
      createdAtMs: 3000,
      updatedAtMs: 3000,
    },
  ];

  const patched = buildHomeScriptFoldersSettingsPatch(
    { appName: 'RDS Library', logo_hscf_hscf_exam_1: sampleLogo },
    folders
  );
  assert.equal(String(patched[HOME_SCRIPT_SETTINGS_KEY]).includes('data:image/png'), false);

  const parsed = parseHomeScriptFoldersFromSettings(patched);
  assert.equal(parsed.length, 2);
  assert.equal(parsed.some((f) => f.id === 'hscf_bad'), false);

  const examFolder = parsed.find((f) => f.id === 'hscf_exam_1');
  assert.equal(examFolder?.kind, 'exam');
  assert.equal(examFolder?.logo, sampleLogo);
  assert.equal(getExpectedServiceForKind('exam'), 'rds-exam-backend');
  assert.equal(getScriptFileLabelForKind('exam'), 'ExamCode.gs');
  assert.equal(getExpectedServiceForKind('pdf'), 'rds-file-backend');
  assert.equal(getScriptFileLabelForKind('image'), 'FileCode.gs');
});

test('isSafeExternalUrl and getGoogleDrivePreviewUrl reject unsafe schemes and malformed IDs', () => {
  assert.equal(isSafeExternalUrl('https://drive.google.com/file/d/abc123/view'), true);
  assert.equal(isSafeExternalUrl('http://example.com/doc.pdf'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>alert(1)</script>'), false);

  assert.equal(
    getGoogleDrivePreviewUrl('1aBcDeFgHiJkLmNoPqR'),
    'https://drive.google.com/file/d/1aBcDeFgHiJkLmNoPqR/preview'
  );
  assert.equal(getGoogleDrivePreviewUrl('bad/../../id'), '');
});
