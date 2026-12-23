import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOME_SIM_SETTINGS_KEY,
  HomeSimFolderRecord,
  buildHomeSimFoldersSettingsPatch,
  getCacheKeyForRemoteUrl,
  getShortAppsScriptLabel,
  isValidAppsScriptUrl,
  parseHomeSimFoldersFromSettings,
} from './homeSimFolderHelper';

test('isValidAppsScriptUrl accepts valid Google Apps Script HTTPS URLs and rejects unsafe URLs', () => {
  assert.equal(
    isValidAppsScriptUrl('https://script.google.com/macros/s/AKfycb1234567890/exec'),
    true
  );
  assert.equal(
    isValidAppsScriptUrl('https://script.googleusercontent.com/macros/echo?user_content_key=abc'),
    true
  );
  assert.equal(isValidAppsScriptUrl('http://script.google.com/macros/s/abc/exec'), false);
  assert.equal(isValidAppsScriptUrl('javascript:alert(1)'), false);
  assert.equal(isValidAppsScriptUrl('https://evil.example.com/macros/s/abc/exec'), false);
  assert.equal(isValidAppsScriptUrl('https://127.0.0.1:8080/exec'), false);
  assert.equal(isValidAppsScriptUrl(''), false);
});

test('buildHomeSimFoldersSettingsPatch and parseHomeSimFoldersFromSettings round-trip multiple folders safely', () => {
  const folders: HomeSimFolderRecord[] = [
    {
      id: 'hsfld_physics',
      name: 'পদার্থবিজ্ঞান ল্যাব',
      parentId: '',
      description: 'Dedicated physics sheet',
      appsScriptUrl: 'https://script.google.com/macros/s/AKfycbPhysics123456/exec',
      createdBy: 'Admin',
      createdAtMs: 1000,
      updatedAtMs: 2000,
    },
    {
      id: 'hsfld_chem',
      name: 'Chemistry Lab',
      parentId: 'folder_home_1',
      description: 'Separate drive sheet',
      appsScriptUrl: 'https://script.google.com/macros/s/AKfycbChem987654/exec',
      createdBy: 'Admin',
      createdAtMs: 3000,
      updatedAtMs: 4000,
    },
    {
      id: 'hsfld_bad',
      name: 'Invalid',
      parentId: '',
      description: '',
      appsScriptUrl: 'http://evil.local/exec',
      createdBy: 'Admin',
      createdAtMs: 5000,
      updatedAtMs: 5000,
    },
  ];

  const patched = buildHomeSimFoldersSettingsPatch({ appName: 'My Library' }, folders);
  assert.equal(patched.appName, 'My Library');
  assert.equal(typeof patched[HOME_SIM_SETTINGS_KEY], 'string');

  const parsed = parseHomeSimFoldersFromSettings(patched);
  assert.equal(parsed.length, 2);
  assert.equal(parsed.some((f) => f.id === 'hsfld_bad'), false);
  assert.equal(parsed[0].id, 'hsfld_chem');
  assert.equal(parsed[1].id, 'hsfld_physics');
});

test('getShortAppsScriptLabel and getCacheKeyForRemoteUrl produce deterministic compact labels and distinct keys', () => {
  const urlA = 'https://script.google.com/macros/s/AKfycbAAAAAA111111/exec';
  const urlB = 'https://script.google.com/macros/s/AKfycbBBBBBB222222/exec';
  assert.equal(getShortAppsScriptLabel(urlA), 'Sheet · …111111');
  assert.notEqual(getCacheKeyForRemoteUrl(urlA), getCacheKeyForRemoteUrl(urlB));
});

test('Home Simulation Folder logos resolve from dedicated logo_hsf_<id> keys without bloating JSON index', () => {
  const sampleLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const folders: HomeSimFolderRecord[] = [
    {
      id: 'hsfld_logo_test',
      name: 'Bio Lab',
      parentId: '',
      description: 'With custom logo',
      appsScriptUrl: 'https://script.google.com/macros/s/AKfycbBioLogo123456/exec',
      logo: sampleLogo,
      createdBy: 'Admin',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
  ];
  const patched = buildHomeSimFoldersSettingsPatch(
    { logo_hsf_hsfld_logo_test: sampleLogo },
    folders
  );
  assert.equal(
    String(patched[HOME_SIM_SETTINGS_KEY]).includes('data:image/png'),
    false
  );
  const parsed = parseHomeSimFoldersFromSettings(patched);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].logo, sampleLogo);

  const rejected = parseHomeSimFoldersFromSettings({
    ...patched,
    logo_hsf_hsfld_logo_test: 'javascript:alert(1)',
  });
  assert.equal(rejected[0].logo, '');
});
