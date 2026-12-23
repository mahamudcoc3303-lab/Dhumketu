import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMissingLogoSettingsPatch,
  findNewlyCreatedFolderId,
  findNewlyCreatedItemId,
  isValidLogoUrl,
  resolveFolderLogo,
  resolveItemLogo
} from './itemLogo';

test('isValidLogoUrl accepts image data URLs and HTTPS URLs and rejects unsafe schemes', () => {
  assert.equal(isValidLogoUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isValidLogoUrl('https://example.com/logo.png'), true);
  assert.equal(isValidLogoUrl('javascript:alert(1)'), false);
  assert.equal(isValidLogoUrl('http://example.com/logo.png'), false);
  assert.equal(isValidLogoUrl(''), false);
});

test('resolveItemLogo prefers server item logo, then shared settings, then local map, and honors server removal', () => {
  const localMap = {
    '10': 'data:image/webp;base64,UklGRg==',
    '11': 'javascript:alert(1)',
    '12': 'data:image/png;base64,iVBORw0KGgo='
  };
  const settingsMap = {
    logo_item_10: 'data:image/png;base64,AAAA',
    logo_item_12: '',
    logo_item_13: 'https://cdn.example.com/shared.png'
  };
  assert.equal(
    resolveItemLogo({ id: '10', logo: 'https://cdn.example.com/custom.png' }, localMap, settingsMap),
    'https://cdn.example.com/custom.png'
  );
  assert.equal(resolveItemLogo({ id: '10' }, localMap, settingsMap), 'data:image/png;base64,AAAA');
  assert.equal(resolveItemLogo({ id: '11' }, localMap, settingsMap), '');
  assert.equal(resolveItemLogo({ id: '12' }, localMap, settingsMap), '');
  assert.equal(resolveItemLogo({ id: '13' }, {}, settingsMap), 'https://cdn.example.com/shared.png');
});

test('findNewlyCreatedItemId locates newly added item matching title and folderId', () => {
  const prev = [{ id: '1', title: 'Old PDF', folderId: '' }];
  const next = [
    { id: '1', title: 'Old PDF', folderId: '' },
    { id: '2', title: 'Biology Notes.pdf', folderId: 'f1' },
    { id: '3', title: 'Biology Notes.pdf', folderId: 'f2' }
  ];
  assert.equal(findNewlyCreatedItemId(prev, next, 'Biology Notes.pdf', 'f2'), '3');
  assert.equal(findNewlyCreatedItemId(prev, next, 'Biology Notes.pdf', 'f1'), '2');
});

test('resolveFolderLogo prefers server logo, then shared settings, then local map, and rejects unsafe schemes', () => {
  const localMap = {
    f1: 'data:image/png;base64,iVBORw0KGgo=',
    f2: 'javascript:alert(1)'
  };
  const settingsMap = {
    logo_folder_f3: 'data:image/png;base64,BBBB'
  };
  assert.equal(
    resolveFolderLogo({ id: 'f1', logo: 'https://cdn.example.com/folder.png' }, localMap, settingsMap),
    'https://cdn.example.com/folder.png'
  );
  assert.equal(resolveFolderLogo({ id: 'f1' }, localMap, settingsMap), 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(resolveFolderLogo({ id: 'f2' }, localMap, settingsMap), '');
  assert.equal(resolveFolderLogo({ id: 'f3' }, {}, settingsMap), 'data:image/png;base64,BBBB');
});

test('findNewlyCreatedFolderId locates newly added folder matching name and parentId', () => {
  const prev = [{ id: 'f0', name: 'Archive', parentId: '' }];
  const next = [
    { id: 'f0', name: 'Archive', parentId: '' },
    { id: 'f1', name: 'Physics', parentId: '' },
    { id: 'f2', name: 'Physics', parentId: 'f0' }
  ];
  assert.equal(findNewlyCreatedFolderId(prev, next, 'Physics', 'f0'), 'f2');
  assert.equal(findNewlyCreatedFolderId(prev, next, 'Physics', ''), 'f1');
});

test('buildMissingLogoSettingsPatch returns only un-synced valid logos under sheet cell limit', () => {
  const itemLogos = {
    '1': 'data:image/png;base64,AAAA',
    '2': 'data:image/png;base64,BBBB',
    '3': 'data:image/png;base64,' + 'A'.repeat(46000)
  };
  const folderLogos = {
    f1: 'data:image/png;base64,CCCC'
  };
  const serverSettings = {
    logo_item_1: 'data:image/png;base64,AAAA'
  };
  assert.deepEqual(buildMissingLogoSettingsPatch(itemLogos, folderLogos, serverSettings), {
    logo_item_2: 'data:image/png;base64,BBBB',
    logo_folder_f1: 'data:image/png;base64,CCCC'
  });
});


