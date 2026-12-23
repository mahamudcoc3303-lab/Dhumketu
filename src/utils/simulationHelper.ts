import {
  getSimSubFolderLogoKey,
  isValidSimLogoUrl,
  resolveLogoFromSettings,
} from './logoHelper';

export interface SimulationFolderRecord {
  id: string;
  name: string;
  parentId?: string;
  description?: string;
  logo?: string;
  createdBy: string;
  createdAtMs: number;
  isDemo?: boolean;
}

export interface SimulationRecord {
  id: string;
  title: string;
  subject: string;
  folderId?: string;
  description?: string;
  htmlContent: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs?: number;
  isDemo?: boolean;
  isLocalOnly?: boolean;
}

export interface SimulationIndexItem {
  id: string;
  title: string;
  subject: string;
  folderId: string;
  description: string;
  chunkCount: number;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const SIM_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]{4,80}$/,
  TITLE_MAX: 200,
  SUBJECT_MAX: 120,
  DESC_MAX: 600,
  FOLDER_NAME_MAX: 120,
  CHUNK_SIZE: 42000,
} as const;

export const SIM_SETTINGS_KEYS = {
  FOLDERS: 'sim_folders_v1',
  ITEMS: 'sim_items_v1',
  HTML_PREFIX: 'sim_html_',
} as const;

export function createSimulationId(prefix: 'sim' | 'sfld'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function buildSimFolderBreadcrumbs(
  currentFolderId: string,
  folders: SimulationFolderRecord[]
): SimulationFolderRecord[] {
  if (!currentFolderId) return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const trail: SimulationFolderRecord[] = [];
  const seen = new Set<string>();
  let cur = byId.get(currentFolderId);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    trail.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return trail;
}

export function collectSimDescendantFolderIds(
  rootFolderId: string,
  folders: SimulationFolderRecord[]
): Set<string> {
  const result = new Set<string>([rootFolderId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      if (f.parentId && result.has(f.parentId) && !result.has(f.id)) {
        result.add(f.id);
        added = true;
      }
    }
  }
  return result;
}

export function countSimsInFolderTree(
  folderId: string,
  folders: SimulationFolderRecord[],
  simulations: SimulationRecord[]
): number {
  const ids = collectSimDescendantFolderIds(folderId, folders);
  return simulations.filter((s) => s.folderId && ids.has(s.folderId)).length;
}

export function filterSimulationsForView(
  folders: SimulationFolderRecord[],
  simulations: SimulationRecord[],
  currentFolderId: string,
  searchQuery: string
): {
  visibleFolders: SimulationFolderRecord[];
  visibleSimulations: SimulationRecord[];
} {
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    return {
      visibleFolders: folders.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.description || '').toLowerCase().includes(q)
      ),
      visibleSimulations: simulations.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.subject.toLowerCase().includes(q) ||
          (s.description || '').toLowerCase().includes(q)
      ),
    };
  }

  const folderIds = new Set(folders.map((f) => f.id));
  const normalizeParent = (pid?: string) => (pid && folderIds.has(pid) ? pid : '');

  return {
    visibleFolders: folders.filter((f) => normalizeParent(f.parentId) === currentFolderId),
    visibleSimulations: simulations.filter((s) => normalizeParent(s.folderId) === currentFolderId),
  };
}

export function chunkSimulationHtml(html: string): string[] {
  const clean = String(html || '');
  if (!clean) return [];
  const chunks: string[] = [];
  for (let i = 0; i < clean.length; i += SIM_LIMITS.CHUNK_SIZE) {
    chunks.push(clean.slice(i, i + SIM_LIMITS.CHUNK_SIZE));
  }
  return chunks;
}

export function reassembleSimulationHtml(
  settings: Record<string, unknown>,
  simId: string,
  chunkCount: number
): string {
  const singleKey = `${SIM_SETTINGS_KEYS.HTML_PREFIX}${simId}`;
  const singleVal = settings[singleKey];
  if (chunkCount <= 1 && typeof singleVal === 'string' && singleVal.length > 0) {
    return singleVal;
  }

  let combined = '';
  const total = Math.max(1, chunkCount);
  for (let i = 0; i < total; i++) {
    const part = settings[`${singleKey}__${i}`];
    if (typeof part === 'string') {
      combined += part;
    }
  }
  if (!combined && typeof singleVal === 'string') {
    return singleVal;
  }
  return combined;
}

export function parseSimulationsFromSettings(
  settings: Record<string, unknown> | null | undefined
): {
  folders: SimulationFolderRecord[];
  simulations: SimulationRecord[];
} {
  if (!settings || typeof settings !== 'object') {
    return { folders: [], simulations: [] };
  }

  let folders: SimulationFolderRecord[] = [];
  const rawFolders = settings[SIM_SETTINGS_KEYS.FOLDERS];
  if (typeof rawFolders === 'string' && rawFolders.trim()) {
    try {
      const parsed = JSON.parse(rawFolders) as unknown[];
      if (Array.isArray(parsed)) {
        folders = parsed
          .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
          .map((f) => {
            const id = String(f.id || '').slice(0, 80);
            const logoKey = getSimSubFolderLogoKey(id);
            const logo = Object.prototype.hasOwnProperty.call(settings, logoKey)
              ? resolveLogoFromSettings(settings, logoKey)
              : isValidSimLogoUrl(f.logo)
                ? f.logo.trim()
                : '';
            return {
              id,
              name: String(f.name || '').trim().slice(0, SIM_LIMITS.FOLDER_NAME_MAX),
              parentId: typeof f.parentId === 'string' ? f.parentId : '',
              description: typeof f.description === 'string' ? f.description.slice(0, 300) : '',
              logo,
              createdBy: String(f.createdBy || ''),
              createdAtMs: Number(f.createdAtMs || 0) || Date.now(),
            };
          })
          .filter((f) => Boolean(f.id && f.name));
      }
    } catch {
      folders = [];
    }
  }

  let simulations: SimulationRecord[] = [];
  const rawItems = settings[SIM_SETTINGS_KEYS.ITEMS];
  if (typeof rawItems === 'string' && rawItems.trim()) {
    try {
      const parsed = JSON.parse(rawItems) as unknown[];
      if (Array.isArray(parsed)) {
        simulations = parsed
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => {
            const id = String(item.id || '').slice(0, 80);
            const chunkCount = Math.max(1, Number(item.chunkCount || 1));
            const htmlContent = reassembleSimulationHtml(settings, id, chunkCount);
            return {
              id,
              title: String(item.title || '').trim().slice(0, SIM_LIMITS.TITLE_MAX),
              subject: String(item.subject || '').trim().slice(0, SIM_LIMITS.SUBJECT_MAX),
              folderId: typeof item.folderId === 'string' ? item.folderId : '',
              description:
                typeof item.description === 'string'
                  ? item.description.slice(0, SIM_LIMITS.DESC_MAX)
                  : '',
              htmlContent,
              createdBy: String(item.createdBy || ''),
              createdAtMs: Number(item.createdAtMs || 0) || Date.now(),
              updatedAtMs: Number(item.updatedAtMs || item.createdAtMs || 0) || Date.now(),
            };
          })
          .filter((s) => Boolean(s.id && s.title && s.htmlContent));
      }
    } catch {
      simulations = [];
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name));
  simulations.sort((a, b) => (b.updatedAtMs || b.createdAtMs || 0) - (a.updatedAtMs || a.createdAtMs || 0));

  return { folders, simulations };
}

export function buildSimulationSettingsPatch(
  currentSettings: Record<string, unknown>,
  folders: SimulationFolderRecord[],
  simulations: SimulationRecord[]
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...currentSettings };

  // Clear all previous sim_html_* entries first so stale/removed chunks never linger
  for (const key of Object.keys(next)) {
    if (key.startsWith(SIM_SETTINGS_KEYS.HTML_PREFIX)) {
      next[key] = '';
    }
  }

  const cleanFolders = folders
    .filter((f) => !f.isDemo && f.id && f.name.trim())
    .map((f) => ({
      id: f.id,
      name: f.name.trim().slice(0, SIM_LIMITS.FOLDER_NAME_MAX),
      parentId: f.parentId || '',
      description: (f.description || '').trim().slice(0, 300),
      createdBy: f.createdBy || '',
      createdAtMs: Number(f.createdAtMs || Date.now()),
    }));

  const indexItems: SimulationIndexItem[] = [];
  for (const sim of simulations) {
    if (sim.isDemo || sim.isLocalOnly || !sim.id || !sim.title.trim() || !sim.htmlContent.trim()) {
      continue;
    }
    const chunks = chunkSimulationHtml(sim.htmlContent);
    if (chunks.length === 0) continue;

    const baseKey = `${SIM_SETTINGS_KEYS.HTML_PREFIX}${sim.id}`;
    if (chunks.length === 1) {
      next[baseKey] = chunks[0];
    } else {
      chunks.forEach((chunk, idx) => {
        next[`${baseKey}__${idx}`] = chunk;
      });
    }

    indexItems.push({
      id: sim.id,
      title: sim.title.trim().slice(0, SIM_LIMITS.TITLE_MAX),
      subject: sim.subject.trim().slice(0, SIM_LIMITS.SUBJECT_MAX) || 'Science',
      folderId: sim.folderId || '',
      description: (sim.description || '').trim().slice(0, SIM_LIMITS.DESC_MAX),
      chunkCount: chunks.length,
      createdBy: sim.createdBy || '',
      createdAtMs: Number(sim.createdAtMs || Date.now()),
      updatedAtMs: Number(sim.updatedAtMs || Date.now()),
    });
  }

  next[SIM_SETTINGS_KEYS.FOLDERS] = JSON.stringify(cleanFolders);
  next[SIM_SETTINGS_KEYS.ITEMS] = JSON.stringify(indexItems);
  return next;
}

export function prepareSimulationSrcDoc(rawHtml: string, theme: 'light' | 'dark' = 'light'): string {
  const trimmed = String(rawHtml || '').trim();
  if (!trimmed) {
    return '<!doctype html><html><body style="font-family:sans-serif;padding:24px;color:#64748b;">No HTML content provided.</body></html>';
  }

  const hasHtmlWrapper = /<!doctype\s+html|<html[\s>]/i.test(trimmed);
  if (hasHtmlWrapper) {
    if (!/<meta[^>]+name=["']viewport["']/i.test(trimmed) && /<head[\s>]/i.test(trimmed)) {
      return trimmed.replace(
        /<head(\s[^>]*)?>/i,
        (match) => `${match}\n<meta name="viewport" content="width=device-width, initial-scale=1.0">`
      );
    }
    return trimmed;
  }

  const bg = theme === 'dark' ? '#0f172a' : '#f8fafc';
  const fg = theme === 'dark' ? '#f1f5f9' : '#0f172a';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; min-height: 100%; background: ${bg}; color: ${fg}; font-family: system-ui, -apple-system, sans-serif; }
</style>
</head>
<body>
${trimmed}
</body>
</html>`;
}

export const STARTER_HTML_TEMPLATE = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
    .lab { max-width: 780px; margin: 0 auto; display: grid; gap: 14px; }
    .stage { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; }
    canvas { width: 100%; height: 240px; display: block; border-radius: 8px; background: #0f172a; }
    .controls { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; display: grid; gap: 10px; }
    label { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; }
    input[type="range"] { width: 100%; accent-color: #1d4ed8; }
  </style>
</head>
<body>
  <div class="lab">
    <div class="stage">
      <canvas id="waveCanvas" width="720" height="240"></canvas>
    </div>
    <div class="controls">
      <label>Amplitude <span id="ampVal">45 px</span></label>
      <input id="amp" type="range" min="10" max="90" value="45" />
      <label>Frequency <span id="freqVal">2.0 Hz</span></label>
      <input id="freq" type="range" min="0.5" max="5" step="0.1" value="2" />
    </div>
  </div>
  <script>
    const canvas = document.getElementById('waveCanvas');
    const ctx = canvas.getContext('2d');
    const ampEl = document.getElementById('amp');
    const freqEl = document.getElementById('freq');
    let phase = 0;
    function draw() {
      const A = Number(ampEl.value);
      const f = Number(freqEl.value);
      document.getElementById('ampVal').textContent = A + ' px';
      document.getElementById('freqVal').textContent = f.toFixed(1) + ' Hz';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= canvas.width; x += 4) {
        const y = canvas.height / 2 + Math.sin((x / 90) * f + phase) * A;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      phase += 0.04 * f;
      requestAnimationFrame(draw);
    }
    draw();
  </script>
</body>
</html>`;

export const SAMPLE_DEMO_SIM_FOLDERS: SimulationFolderRecord[] = [
  {
    id: 'demo_sim_fld_physics',
    name: 'পদার্থবিজ্ঞান ল্যাব (Physics Demo)',
    parentId: '',
    description: 'ইন্টারেক্টিভ ফিজিক্স সিমুলেশন — HTML দিয়ে তৈরি ডেমো উদাহরণ',
    createdBy: 'System Demo',
    createdAtMs: 1700000000000,
    isDemo: true,
  },
];

export const SAMPLE_DEMO_SIMULATIONS: SimulationRecord[] = [
  {
    id: 'demo_sim_pendulum',
    title: 'সরল দোলক ও শক্তির রূপান্তর (Simple Pendulum Lab)',
    subject: 'Physics',
    folderId: 'demo_sim_fld_physics',
    description: 'দৈর্ঘ্য ও অভিকর্ষজ ত্বরণ পরিবর্তন করে সরল দোলকের গতি, পর্যায়কাল (T) এবং গতিশক্তি-বিভবশক্তি দেখুন।',
    createdBy: 'System Demo',
    createdAtMs: 1700000001000,
    updatedAtMs: 1700000001000,
    isDemo: true,
    htmlContent: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14px; font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; }
  .wrap { max-width: 960px; margin: 0 auto; display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; }
  @media (max-width: 720px) { .wrap { grid-template-columns: 1fr; } }
  .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
  canvas { width: 100%; height: 320px; display: block; border-radius: 10px; background: #0f172a; }
  .ctrl { display: grid; gap: 12px; align-content: start; }
  .row { display: grid; gap: 5px; }
  .lbl { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; color: #334155; }
  .val { font-variant-numeric: tabular-nums; color: #0284c7; font-family: ui-monospace, monospace; }
  input[type="range"] { width: 100%; accent-color: #0284c7; }
  select { width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; background: #fff; }
  .btns { display: flex; gap: 8px; flex-wrap: wrap; }
  button { flex: 1; min-height: 38px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f1f5f9; color: #0f172a; font-weight: 600; cursor: pointer; font-size: 13px; }
  button.primary { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
  .metrics { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 4px; }
  .metric { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; }
  .metric-k { font-size: 11px; color: #64748b; }
  .metric-v { font-size: 15px; font-weight: 700; font-variant-numeric: tabular-nums; font-family: ui-monospace, monospace; margin-top: 2px; }
  .bar-wrap { display: grid; gap: 6px; margin-top: 4px; }
  .bar-track { height: 10px; border-radius: 99px; background: #e2e8f0; overflow: hidden; }
  .bar-fill-ke { height: 100%; background: #059669; transition: width 40ms linear; }
  .bar-fill-pe { height: 100%; background: #0284c7; transition: width 40ms linear; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <canvas id="c" width="600" height="360"></canvas>
  </div>
  <div class="card ctrl">
    <div class="row">
      <div class="lbl"><span>Length (L)</span><span class="val" id="lenOut">1.6 m</span></div>
      <input id="len" type="range" min="0.5" max="2.5" step="0.1" value="1.6" />
    </div>
    <div class="row">
      <div class="lbl"><span>Initial Angle (θ₀)</span><span class="val" id="angOut">35°</span></div>
      <input id="ang" type="range" min="5" max="75" step="1" value="35" />
    </div>
    <div class="row">
      <div class="lbl"><span>Gravity (g)</span><span class="val" id="gravOut">9.81 m/s²</span></div>
      <select id="grav">
        <option value="9.81">Earth (9.81 m/s²)</option>
        <option value="1.62">Moon (1.62 m/s²)</option>
        <option value="3.72">Mars (3.72 m/s²)</option>
        <option value="24.79">Jupiter (24.79 m/s²)</option>
      </select>
    </div>
    <div class="btns">
      <button class="primary" id="playBtn">Pause</button>
      <button id="resetBtn">Reset</button>
    </div>
    <div class="metrics">
      <div class="metric"><div class="metric-k">Period T = 2π√(L/g)</div><div class="metric-v" id="periodOut">2.54 s</div></div>
      <div class="metric"><div class="metric-k">Current Angle</div><div class="metric-v" id="curAngOut">35.0°</div></div>
    </div>
    <div class="bar-wrap">
      <div class="lbl"><span>Kinetic Energy (KE)</span><span class="val" id="keOut">0%</span></div>
      <div class="bar-track"><div class="bar-fill-ke" id="keBar" style="width:0%"></div></div>
      <div class="lbl"><span>Potential Energy (PE)</span><span class="val" id="peOut">100%</span></div>
      <div class="bar-track"><div class="bar-fill-pe" id="peBar" style="width:100%"></div></div>
    </div>
  </div>
</div>
<script>
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const lenEl = document.getElementById('len');
  const angEl = document.getElementById('ang');
  const gravEl = document.getElementById('grav');
  const playBtn = document.getElementById('playBtn');
  const resetBtn = document.getElementById('resetBtn');

  let running = true;
  let theta = (Number(angEl.value) * Math.PI) / 180;
  let omega = 0;
  let trail = [];

  function resetSim() {
    theta = (Number(angEl.value) * Math.PI) / 180;
    omega = 0;
    trail = [];
  }

  angEl.addEventListener('input', resetSim);
  playBtn.addEventListener('click', () => {
    running = !running;
    playBtn.textContent = running ? 'Pause' : 'Play';
  });
  resetBtn.addEventListener('click', resetSim);

  function frame() {
    const L = Number(lenEl.value);
    const g = Number(gravEl.value);
    const theta0 = (Number(angEl.value) * Math.PI) / 180;
    document.getElementById('lenOut').textContent = L.toFixed(1) + ' m';
    document.getElementById('angOut').textContent = angEl.value + '°';
    document.getElementById('gravOut').textContent = g.toFixed(2) + ' m/s²';
    const T = 2 * Math.PI * Math.sqrt(L / g);
    document.getElementById('periodOut').textContent = T.toFixed(2) + ' s';

    if (running) {
      const dt = 0.016;
      const steps = 4;
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        const alpha = -(g / L) * Math.sin(theta);
        omega += alpha * h;
        theta += omega * h;
      }
    }

    const curDeg = (theta * 180) / Math.PI;
    document.getElementById('curAngOut').textContent = curDeg.toFixed(1) + '°';

    const maxH = L * (1 - Math.cos(theta0));
    const curH = L * (1 - Math.cos(theta));
    const peFrac = maxH > 0.0001 ? Math.min(1, Math.max(0, curH / maxH)) : 0;
    const keFrac = Math.max(0, 1 - peFrac);
    document.getElementById('peOut').textContent = Math.round(peFrac * 100) + '%';
    document.getElementById('keOut').textContent = Math.round(keFrac * 100) + '%';
    document.getElementById('peBar').style.width = (peFrac * 100) + '%';
    document.getElementById('keBar').style.width = (keFrac * 100) + '%';

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pivotX = canvas.width / 2;
    const pivotY = 44;
    const pxLen = 85 + L * 82;
    const bobX = pivotX + pxLen * Math.sin(theta);
    const bobY = pivotY + pxLen * Math.cos(theta);

    trail.push({ x: bobX, y: bobY });
    if (trail.length > 45) trail.shift();

    // Grid & support
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, canvas.height - 20);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(pivotX - 60, pivotY - 8, 120, 8);

    // Motion arc trail
    if (trail.length > 1) {
      ctx.strokeStyle = 'rgba(56,189,248,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
    }

    // Rod
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    // Pivot
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Bob
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(bobX, bobY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    requestAnimationFrame(frame);
  }
  frame();
</script>
</body>
</html>`,
  },
  {
    id: 'demo_sim_projectile',
    title: 'প্রাস ও গতিপথ সিমুলেটর (Projectile Motion Explorer)',
    subject: 'Physics',
    folderId: 'demo_sim_fld_physics',
    description: 'নিক্ষেপণ কোণ ও বেগ পরিবর্তন করে সর্বাধিক উচ্চতা, পাল্লা (Range) এবং বিচরণকাল পরীক্ষা করুন।',
    createdBy: 'System Demo',
    createdAtMs: 1700000002000,
    updatedAtMs: 1700000002000,
    isDemo: true,
    htmlContent: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14px; font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; }
  .wrap { max-width: 960px; margin: 0 auto; display: grid; grid-template-columns: 1.5fr 1fr; gap: 14px; }
  @media (max-width: 720px) { .wrap { grid-template-columns: 1fr; } }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
  canvas { width: 100%; height: 310px; display: block; border-radius: 10px; background: #0f172a; }
  .ctrl { display: grid; gap: 11px; align-content: start; }
  .lbl { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; color: #334155; margin-bottom: 4px; }
  .val { font-variant-numeric: tabular-nums; color: #0284c7; font-family: ui-monospace, monospace; }
  input[type="range"] { width: 100%; accent-color: #1d4ed8; }
  .btns { display: flex; gap: 8px; }
  button { flex: 1; min-height: 38px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f1f5f9; font-weight: 600; cursor: pointer; font-size: 13px; }
  button.primary { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .stat { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; }
  .stat-k { font-size: 11px; color: #64748b; }
  .stat-v { font-size: 14px; font-weight: 700; font-family: ui-monospace, monospace; margin-top: 2px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card"><canvas id="c" width="640" height="340"></canvas></div>
  <div class="card ctrl">
    <div>
      <div class="lbl"><span>Initial Velocity (v₀)</span><span class="val" id="vOut">32 m/s</span></div>
      <input id="vel" type="range" min="10" max="50" step="1" value="32" />
    </div>
    <div>
      <div class="lbl"><span>Launch Angle (θ)</span><span class="val" id="aOut">45°</span></div>
      <input id="ang" type="range" min="10" max="85" step="1" value="45" />
    </div>
    <div class="btns">
      <button class="primary" id="fireBtn">Launch</button>
      <button id="clearBtn">Clear</button>
    </div>
    <div class="grid">
      <div class="stat"><div class="stat-k">Range (R)</div><div class="stat-v" id="rangeOut">0 m</div></div>
      <div class="stat"><div class="stat-k">Max Height</div><div class="stat-v" id="heightOut">0 m</div></div>
      <div class="stat"><div class="stat-k">Flight Time</div><div class="stat-v" id="timeOut">0 s</div></div>
    </div>
  </div>
</div>
<script>
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const velEl = document.getElementById('vel');
  const angEl = document.getElementById('ang');
  const g = 9.81;
  const scale = 2.1;
  const originX = 36;
  const groundY = canvas.height - 32;
  let active = null;
  let history = [];

  function updateStats() {
    const v = Number(velEl.value);
    const rad = (Number(angEl.value) * Math.PI) / 180;
    document.getElementById('vOut').textContent = v + ' m/s';
    document.getElementById('aOut').textContent = angEl.value + '°';
    const tTotal = (2 * v * Math.sin(rad)) / g;
    const hMax = (v * v * Math.sin(rad) * Math.sin(rad)) / (2 * g);
    const range = (v * v * Math.sin(2 * rad)) / g;
    document.getElementById('rangeOut').textContent = range.toFixed(1) + ' m';
    document.getElementById('heightOut').textContent = hMax.toFixed(1) + ' m';
    document.getElementById('timeOut').textContent = tTotal.toFixed(2) + ' s';
  }

  function fire() {
    const v = Number(velEl.value);
    const rad = (Number(angEl.value) * Math.PI) / 180;
    active = { v, rad, t: 0, pts: [] };
  }

  velEl.addEventListener('input', updateStats);
  angEl.addEventListener('input', updateStats);
  document.getElementById('fireBtn').addEventListener('click', fire);
  document.getElementById('clearBtn').addEventListener('click', () => { history = []; active = null; });

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Ground & grid
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    for (let x = originX; x < canvas.width; x += 50) {
      ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x, groundY); ctx.stroke();
    }
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(12, groundY); ctx.lineTo(canvas.width - 12, groundY); ctx.stroke();

    // Aim vector
    const rad = (Number(angEl.value) * Math.PI) / 180;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(originX, groundY);
    ctx.lineTo(originX + Math.cos(rad) * 44, groundY - Math.sin(rad) * 44);
    ctx.stroke();

    history.forEach((pts) => {
      ctx.strokeStyle = 'rgba(56,189,248,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
    });

    if (active) {
      active.t += 0.04;
      const x = active.v * Math.cos(active.rad) * active.t;
      const y = active.v * Math.sin(active.rad) * active.t - 0.5 * g * active.t * active.t;
      const px = originX + x * scale;
      const py = groundY - y * scale;
      if (y < 0 && active.t > 0.08) {
        history.push(active.pts);
        if (history.length > 5) history.shift();
        active = null;
      } else {
        active.pts.push({ x: px, y: py });
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        active.pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    requestAnimationFrame(draw);
  }
  updateStats();
  fire();
  draw();
</script>
</body>
</html>`,
  },
];
