import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSimFolderBreadcrumbs,
  buildSimulationSettingsPatch,
  chunkSimulationHtml,
  countSimsInFolderTree,
  filterSimulationsForView,
  parseSimulationsFromSettings,
  prepareSimulationSrcDoc,
  reassembleSimulationHtml,
  SimulationFolderRecord,
  SimulationRecord,
} from './simulationHelper';

test('chunkSimulationHtml and buildSimulationSettingsPatch round-trip multi-chunk HTML cleanly', () => {
  const bigHtml = '<div>' + 'A'.repeat(50000) + '</div>';
  const chunks = chunkSimulationHtml(bigHtml);
  assert.equal(chunks.length, 2);

  const folders: SimulationFolderRecord[] = [
    {
      id: 'sfld_1',
      name: 'Chemistry',
      parentId: '',
      description: 'Lab sims',
      createdBy: 'Admin',
      createdAtMs: 1000,
    },
  ];
  const sims: SimulationRecord[] = [
    {
      id: 'sim_1',
      title: 'Acid-Base Titration',
      subject: 'Chemistry',
      folderId: 'sfld_1',
      description: 'Interactive titration',
      htmlContent: bigHtml,
      createdBy: 'Admin',
      createdAtMs: 2000,
      updatedAtMs: 3000,
    },
  ];

  const patched = buildSimulationSettingsPatch(
    {
      unrelated: 'keep',
      sim_html_old_deleted: '<p>old</p>',
      sim_html_sim_1__9: 'stale-chunk',
    },
    folders,
    sims
  );

  assert.equal(patched.unrelated, 'keep');
  assert.equal(patched.sim_html_old_deleted, '');
  assert.equal(patched.sim_html_sim_1__9, '');

  const parsed = parseSimulationsFromSettings(patched);
  assert.equal(parsed.folders.length, 1);
  assert.equal(parsed.folders[0].name, 'Chemistry');
  assert.equal(parsed.simulations.length, 1);
  assert.equal(parsed.simulations[0].htmlContent, bigHtml);
  assert.equal(reassembleSimulationHtml(patched, 'sim_1', 2), bigHtml);
});

test('chunkSimulationHtml and parseSimulationsFromSettings support unlimited HTML beyond 380k chars and 10 chunks', () => {
  const hugeHtml = '<!doctype html><html><body>' + 'X'.repeat(500000) + '</body></html>';
  const chunks = chunkSimulationHtml(hugeHtml);
  assert.equal(chunks.length, 12);
  assert.equal(chunks.join(''), hugeHtml);

  const sims: SimulationRecord[] = [
    {
      id: 'sim_huge',
      title: 'Large Interactive Physics World',
      subject: 'Physics',
      folderId: '',
      htmlContent: hugeHtml,
      createdBy: 'Admin',
      createdAtMs: 5000,
      updatedAtMs: 5000,
    },
  ];

  const patched = buildSimulationSettingsPatch({}, [], sims);
  const parsed = parseSimulationsFromSettings(patched);
  assert.equal(parsed.simulations.length, 1);
  assert.equal(parsed.simulations[0].htmlContent.length, hugeHtml.length);
  assert.equal(parsed.simulations[0].htmlContent, hugeHtml);
});

test('prepareSimulationSrcDoc wraps HTML fragments and injects viewport on full docs without viewport', () => {
  const fragmentOut = prepareSimulationSrcDoc('<canvas id="c"></canvas><script>console.log(1)</script>');
  assert.match(fragmentOut, /^<!doctype html>/i);
  assert.match(fragmentOut, /name="viewport"/);
  assert.match(fragmentOut, /<canvas id="c"><\/canvas>/);

  const fullDocOut = prepareSimulationSrcDoc('<!doctype html><html><head><title>Test</title></head><body>Hi</body></html>');
  assert.match(fullDocOut, /name="viewport"/);
  assert.match(fullDocOut, /<title>Test<\/title>/);
});

test('folder breadcrumbs, counts, and search filtering work across simulation hierarchy', () => {
  const folders: SimulationFolderRecord[] = [
    { id: 'f_root', name: 'Science', parentId: '', createdBy: 'A', createdAtMs: 1 },
    { id: 'f_sub', name: 'Optics', parentId: 'f_root', createdBy: 'A', createdAtMs: 2 },
  ];
  const sims: SimulationRecord[] = [
    {
      id: 's_1',
      title: 'Convex Lens Ray Diagram',
      subject: 'Physics',
      folderId: 'f_sub',
      htmlContent: '<p>Lens</p>',
      createdBy: 'A',
      createdAtMs: 10,
    },
  ];

  const trail = buildSimFolderBreadcrumbs('f_sub', folders);
  assert.deepEqual(
    trail.map((f) => f.id),
    ['f_root', 'f_sub']
  );
  assert.equal(countSimsInFolderTree('f_root', folders, sims), 1);

  const rootView = filterSimulationsForView(folders, sims, '', '');
  assert.equal(rootView.visibleFolders.length, 1);
  assert.equal(rootView.visibleSimulations.length, 0);

  const searchView = filterSimulationsForView(folders, sims, '', 'lens');
  assert.equal(searchView.visibleSimulations.length, 1);
});

test('Simulation sub-folder logos load from logo_sfld_<id> and stay out of sim_folders_v1 JSON', () => {
  const sampleLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const folders: SimulationFolderRecord[] = [
    {
      id: 'sfld_logo_1',
      name: 'Optics',
      parentId: '',
      description: 'Ray optics',
      logo: sampleLogo,
      createdBy: 'Admin',
      createdAtMs: 1000,
    },
  ];
  const patched = buildSimulationSettingsPatch(
    { logo_sfld_sfld_logo_1: sampleLogo },
    folders,
    []
  );
  assert.equal(String(patched.sim_folders_v1).includes('data:image/png'), false);
  const parsed = parseSimulationsFromSettings(patched);
  assert.equal(parsed.folders[0].logo, sampleLogo);
});
