/**
 * ============================================================================
 * RDS Library — Dedicated Simulation Backend (SimulationCode.gs)
 * ============================================================================
 *
 * এই কোডটি শুধুমাত্র একটি সিমুলেশন ফোল্ডারের জন্য সম্পূর্ণ আলাদা Apps Script।
 * এরকম যত খুশি আলাদা Google Sheet / Google Drive-এ আলাদা Apps Script বানিয়ে
 * হোম ট্যাবের প্রতিটি সিমুলেশন ফোল্ডারে আলাদা আলাদা লিংক দিতে পারবেন।
 * এতে মূল লাইব্রেরির Google Sheet-এর উপর কোনো চাপ পড়বে না এবং অনেক বেশি স্পিডে
 * আনলিমিটেড HTML সিমুলেশন জমা ও রান করা যাবে।
 *
 * সেটআপ করার নিয়ম (মাত্র ১ মিনিট):
 * ১. https://script.google.com-এ গিয়ে "New project" খুলুন।
 *    (চাইলে আগে একটি নতুন Google Sheet খুলে Extensions -> Apps Script-এও যেতে পারেন।)
 * ২. পুরোনো কোড মুছে এই পুরো কোডটি `Code.gs`-এ পেস্ট করে Save (Ctrl+S) করুন।
 * ৩. উপরের ফাংশন লিস্ট থেকে `setupSimulationSheet` সিলেক্ট করে একবার `Run` করুন।
 *    - অনুমতি চাইলে Allow / Authorize করুন।
 *    - এটি অটোমেটিক একটি নতুন Google Sheet তৈরি করবে ("RDS_Simulations_Database")
 *      এবং এর ভেতর `Simulations`, `SimulationChunks`, ও `SimFolders` ট্যাব বানাবে।
 *    - (Google Sheet-এর ভেতর থেকে Apps Script খুললে ওই শিটটিই ব্যবহার করবে।)
 * ৪. উপরের ডানদিকে `Deploy` -> `New deployment` ক্লিক করুন:
 *    - Select type: `Web app`
 *    - Description: `RDS Simulation Folder Backend v1`
 *    - Execute as: `Me`
 *    - Who has access: `Anyone`
 *    তারপর `Deploy` ক্লিক করুন।
 * ৫. পাওয়া **Web app URL** (`https://script.google.com/macros/s/.../exec`) কপি করে
 *    RDS Library অ্যাপের হোম ট্যাবে "সিমুলেশন ফোল্ডার" বানানোর সময় পেস্ট করুন!
 *
 * অ্যাডমিন অনুমতি কীভাবে কাজ করবে?
 * - আপনাকে এখানে আলাদা কোনো পাসওয়ার্ড সেট করতে হবে না।
 * - আপনি মূল লাইব্রেরি অ্যাপে অ্যাডমিন হিসেবে লগইন থাকলে এই সার্ভারটি নিজেই মূল
 *   লাইব্রেরির সাথে টোকেন মিলিয়ে আপনাকে অ্যাডমিন হিসেবে যাচাই করে নেবে।
 * - আর শিক্ষার্থী ও অতিথিরা কোনো লগইন ছাড়াই সব সিমুলেশন দেখতে ও চালাতে পারবে।
 * ============================================================================
 */

// আপনার মূল লাইব্রেরির Web App URL (শুধুমাত্র অ্যাডমিন টোকেন যাচাই করার জন্য)
var MAIN_LIBRARY_API_URL =
  'https://script.google.com/macros/s/AKfycbyaWBJZY-_NtvxdAug_UrB3OhJmyddTFJhPMBMOKZdn5SGZc_F5mpI7bmQt2BC9xk1o/exec';

// ঐচ্ছিক: নির্দিষ্ট কোনো Google Sheet-এর ID দিতে চাইলে এখানে লিখুন।
// ফাঁকা রাখলে setupSimulationSheet() বা প্রথম রানে অটোমেটিক নতুন শিট তৈরি হয়ে যাবে।
var SIM_SPREADSHEET_ID_OVERRIDE = '';

var SIM_PROP_SHEET_ID = 'SIM_SPREADSHEET_ID';
var SIM_CHUNK_SIZE = 42000;
var SIM_MAX_CHUNK_LEN = 49000; // Google Sheet-এর এক সেলের নিরাপদ সীমা (50,000 অক্ষর)

var SIM_SHEET_NAMES = {
  FOLDERS: 'SimFolders',
  SIMULATIONS: 'Simulations',
  CHUNKS: 'SimulationChunks',
};

var SIM_FOLDER_HEADERS = [
  'id',
  'name',
  'parentId',
  'description',
  'createdBy',
  'createdAtMs',
  'updatedAtMs',
];

var SIM_META_HEADERS = [
  'id',
  'title',
  'subject',
  'folderId',
  'description',
  'chunkCount',
  'htmlLength',
  'createdBy',
  'createdAtMs',
  'updatedAtMs',
];

var SIM_CHUNK_HEADERS = [
  'simId',
  'chunkIndex',
  'chunkData',
  'updatedAtMs',
];

/**
 * এক ক্লিকে সেটআপ ফাংশন:
 * Apps Script এডিটরে এটি সিলেক্ট করে Run করলে অটোমেটিক একটি Google Sheet তৈরি হবে
 * এবং সব প্রয়োজনীয় ট্যাব (SimFolders, Simulations, SimulationChunks) প্রস্তুত হবে।
 */
function setupSimulationSheet() {
  var ss = simGetSpreadsheet_();
  simEnsureAllSheets_(ss);
  var url = ss.getUrl();
  Logger.log('Simulation Sheet ready: ' + url);
  return {
    ok: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: url,
  };
}

/* ============================================================================
 * HTTP Entry Points: doGet & doPost
 * ============================================================================ */

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = String(params.action || '').trim();

    if (!action || action === 'ping') {
      var ssInfo = simGetSpreadsheet_();
      simEnsureAllSheets_(ssInfo);
      return simJsonOut_({
        ok: true,
        service: 'rds-simulation-backend',
        version: '1.0',
        sheetName: ssInfo.getName(),
      });
    }

    var ss = simGetSpreadsheet_();
    simEnsureAllSheets_(ss);

    if (action === 'listAll') {
      var includeHtml = String(params.includeHtml || '') === '1';
      return simJsonOut_({
        ok: true,
        folders: simReadFolders_(ss),
        simulations: simReadSimulations_(ss, includeHtml),
      });
    }

    if (action === 'listSimFolders') {
      return simJsonOut_({
        ok: true,
        folders: simReadFolders_(ss),
      });
    }

    if (action === 'listSimulations') {
      var withHtml = String(params.includeHtml || '') === '1';
      return simJsonOut_({
        ok: true,
        simulations: simReadSimulations_(ss, withHtml),
      });
    }

    if (action === 'getSimulation') {
      var simId = String(params.id || '').trim();
      if (!simIsValidId_(simId)) {
        return simJsonOut_({ ok: false, error: 'Invalid simulation id.' });
      }
      var sim = simGetSimulationById_(ss, simId, true);
      if (!sim) {
        return simJsonOut_({ ok: false, error: 'Simulation not found.' });
      }
      return simJsonOut_({ ok: true, simulation: sim });
    }

    return simJsonOut_({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return simJsonOut_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = String(body.action || '').trim();
    var token = String(body.token || '').trim();

    // সব পরিবর্তনমূলক (Save/Edit/Delete) কাজের জন্য মূল লাইব্রেরির অ্যাডমিন যাচাই বাধ্যতামূলক
    var currentUser = verifySimAdmin_(token);
    if (!currentUser) {
      return simJsonOut_({
        ok: false,
        error: 'আপনার session শেষ হয়েছে বা অ্যাডমিন অনুমতি নেই। অনুগ্রহ করে আবার login করুন।',
      });
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try {
      var ss = simGetSpreadsheet_();
      simEnsureAllSheets_(ss);

      if (action === 'saveSimFolder') {
        return simHandleSaveFolder_(ss, body, currentUser);
      }
      if (action === 'deleteSimFolder') {
        return simHandleDeleteFolder_(ss, body);
      }
      if (action === 'saveSimulation') {
        return simHandleSaveSimulation_(ss, body, currentUser);
      }
      if (action === 'saveSimulationChunk') {
        return simHandleSaveChunk_(ss, body);
      }
      if (action === 'finalizeSimulation') {
        return simHandleFinalizeSimulation_(ss, body, currentUser);
      }
      if (action === 'deleteSimulation') {
        return simHandleDeleteSimulation_(ss, body);
      }

      return simJsonOut_({ ok: false, error: 'Unknown POST action: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return simJsonOut_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/* ============================================================================
 * Action Handlers
 * ============================================================================ */

function simHandleSaveFolder_(ss, body, currentUser) {
  var name = String(body.name || '').trim().slice(0, 120);
  if (!name) {
    return simJsonOut_({ ok: false, error: 'Folder name is required.' });
  }
  var id = String(body.id || body.folderId || '').trim();
  if (!id || !simIsValidId_(id)) {
    id = 'sfld_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }
  var parentId = String(body.parentId || '').trim();
  if (parentId && parentId === id) parentId = '';
  var description = String(body.description || '').trim().slice(0, 300);
  var now = Date.now();

  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.FOLDERS);
  var existingRow = simFindRowByCol_(sheet, 1, id);
  var createdBy = currentUser.name || 'Admin';
  var createdAtMs = now;

  if (existingRow > 1) {
    var prev = sheet.getRange(existingRow, 1, 1, SIM_FOLDER_HEADERS.length).getValues()[0];
    createdBy = String(prev[4] || createdBy);
    createdAtMs = Number(prev[5] || now);
    var updRange = sheet.getRange(existingRow, 1, 1, SIM_FOLDER_HEADERS.length);
    updRange.setNumberFormat('@');
    updRange.setValues([[
      id,
      simSafeCell_(name),
      parentId,
      simSafeCell_(description),
      simSafeCell_(createdBy),
      String(createdAtMs),
      String(now),
    ]]);
  } else {
    var newRow = sheet.getLastRow() + 1;
    var insRange = sheet.getRange(newRow, 1, 1, SIM_FOLDER_HEADERS.length);
    insRange.setNumberFormat('@');
    insRange.setValues([[
      id,
      simSafeCell_(name),
      parentId,
      simSafeCell_(description),
      simSafeCell_(createdBy),
      String(createdAtMs),
      String(now),
    ]]);
  }

  return simJsonOut_({
    ok: true,
    id: id,
    folder: {
      id: id,
      name: name,
      parentId: parentId,
      description: description,
      createdBy: createdBy,
      createdAtMs: createdAtMs,
      updatedAtMs: now,
    },
  });
}

function simHandleDeleteFolder_(ss, body) {
  var id = String(body.id || body.folderId || '').trim();
  if (!simIsValidId_(id)) {
    return simJsonOut_({ ok: false, error: 'Invalid folder id.' });
  }

  var folderSheet = ss.getSheetByName(SIM_SHEET_NAMES.FOLDERS);
  var rows = folderSheet.getDataRange().getValues();
  var targetRow = -1;
  var fallbackParent = '';
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === id) {
      targetRow = i + 1;
      fallbackParent = String(rows[i][2] || '');
      break;
    }
  }

  // চাইল্ড ফোল্ডারগুলো প্যারেন্ট ফোল্ডারে তুলে নেওয়া
  for (var j = 1; j < rows.length; j++) {
    if (String(rows[j][2] || '') === id && j + 1 !== targetRow) {
      folderSheet.getRange(j + 1, 3).setValue(fallbackParent);
    }
  }

  if (targetRow > 1) {
    folderSheet.deleteRow(targetRow);
  }

  // এই ফোল্ডারের ভেতরের সিমুলেশনগুলো প্যারেন্ট ফোল্ডারে সরিয়ে নেওয়া
  var simSheet = ss.getSheetByName(SIM_SHEET_NAMES.SIMULATIONS);
  var simRows = simSheet.getDataRange().getValues();
  for (var k = 1; k < simRows.length; k++) {
    if (String(simRows[k][3] || '') === id) {
      simSheet.getRange(k + 1, 4).setValue(fallbackParent);
    }
  }

  return simJsonOut_({ ok: true, id: id });
}

function simHandleSaveSimulation_(ss, body, currentUser) {
  var title = String(body.title || '').trim().slice(0, 200);
  var subject = String(body.subject || 'Science').trim().slice(0, 120) || 'Science';
  var folderId = String(body.folderId || '').trim();
  var description = String(body.description || '').trim().slice(0, 600);
  var id = String(body.id || body.simId || '').trim();
  if (!id || !simIsValidId_(id)) {
    id = 'sim_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }

  var chunks = [];
  if (Array.isArray(body.chunks) && body.chunks.length > 0) {
    for (var i = 0; i < body.chunks.length; i++) {
      var part = String(body.chunks[i] || '');
      if (part.length > SIM_MAX_CHUNK_LEN) {
        return simJsonOut_({ ok: false, error: 'A chunk exceeds Google Sheets cell limit.' });
      }
      chunks.push(part);
    }
  } else if (typeof body.htmlContent === 'string' && body.htmlContent.trim()) {
    var cleanHtml = String(body.htmlContent);
    for (var p = 0; p < cleanHtml.length; p += SIM_CHUNK_SIZE) {
      chunks.push(cleanHtml.slice(p, p + SIM_CHUNK_SIZE));
    }
  }

  if (!title || chunks.length === 0) {
    return simJsonOut_({ ok: false, error: 'Simulation title and HTML code are required.' });
  }

  var totalLen = 0;
  for (var c = 0; c < chunks.length; c++) {
    totalLen += chunks[c].length;
  }
  var now = Date.now();

  simDeleteChunksForSim_(ss, id);
  var chunkSheet = ss.getSheetByName(SIM_SHEET_NAMES.CHUNKS);
  var chunkValues = [];
  for (var idx = 0; idx < chunks.length; idx++) {
    chunkValues.push([id, String(idx), chunks[idx], String(now)]);
  }
  var startRow = chunkSheet.getLastRow() + 1;
  var chunkRange = chunkSheet.getRange(startRow, 1, chunkValues.length, SIM_CHUNK_HEADERS.length);
  chunkRange.setNumberFormat('@');
  chunkRange.setValues(chunkValues);

  var savedMeta = simUpsertMeta_(ss, {
    id: id,
    title: title,
    subject: subject,
    folderId: folderId,
    description: description,
    chunkCount: chunks.length,
    htmlLength: totalLen,
    createdBy: currentUser.name || 'Admin',
    now: now,
  });

  return simJsonOut_({
    ok: true,
    id: id,
    simulation: savedMeta,
  });
}

// বড় HTML ফাইলের জন্য চাঙ্ক-বাই-চাঙ্ক আপলোড (আনলিমিটেড সাইজ)
function simHandleSaveChunk_(ss, body) {
  var id = String(body.id || body.simId || '').trim();
  if (!simIsValidId_(id)) {
    return simJsonOut_({ ok: false, error: 'Invalid simulation id.' });
  }
  var chunkIndex = Math.floor(Number(body.chunkIndex));
  if (!isFinite(chunkIndex) || chunkIndex < 0) {
    return simJsonOut_({ ok: false, error: 'Invalid chunk index.' });
  }
  var chunkData = String(body.chunkData || '');
  if (chunkData.length > SIM_MAX_CHUNK_LEN) {
    return simJsonOut_({ ok: false, error: 'Chunk exceeds cell limit.' });
  }

  // প্রথম চাঙ্ক এলে আগের পুরোনো চাঙ্ক মুছে ফেলা হয়
  if (body.reset === true) {
    simDeleteChunksForSim_(ss, id);
  }

  var chunkSheet = ss.getSheetByName(SIM_SHEET_NAMES.CHUNKS);
  var newRow = chunkSheet.getLastRow() + 1;
  var range = chunkSheet.getRange(newRow, 1, 1, SIM_CHUNK_HEADERS.length);
  range.setNumberFormat('@');
  range.setValues([[id, String(chunkIndex), chunkData, String(Date.now())]]);

  return simJsonOut_({ ok: true, id: id, chunkIndex: chunkIndex });
}

function simHandleFinalizeSimulation_(ss, body, currentUser) {
  var id = String(body.id || body.simId || '').trim();
  if (!simIsValidId_(id)) {
    return simJsonOut_({ ok: false, error: 'Invalid simulation id.' });
  }
  var title = String(body.title || '').trim().slice(0, 200);
  var subject = String(body.subject || 'Science').trim().slice(0, 120) || 'Science';
  var folderId = String(body.folderId || '').trim();
  var description = String(body.description || '').trim().slice(0, 600);
  var chunkCount = Math.max(1, Math.floor(Number(body.chunkCount || 1)));
  var htmlLength = Math.max(0, Math.floor(Number(body.htmlLength || 0)));

  if (!title) {
    return simJsonOut_({ ok: false, error: 'Simulation title is required.' });
  }

  var savedMeta = simUpsertMeta_(ss, {
    id: id,
    title: title,
    subject: subject,
    folderId: folderId,
    description: description,
    chunkCount: chunkCount,
    htmlLength: htmlLength,
    createdBy: currentUser.name || 'Admin',
    now: Date.now(),
  });

  return simJsonOut_({ ok: true, id: id, simulation: savedMeta });
}

function simHandleDeleteSimulation_(ss, body) {
  var id = String(body.id || body.simId || '').trim();
  if (!simIsValidId_(id)) {
    return simJsonOut_({ ok: false, error: 'Invalid simulation id.' });
  }

  simDeleteChunksForSim_(ss, id);
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.SIMULATIONS);
  var rowIdx = simFindRowByCol_(sheet, 1, id);
  if (rowIdx > 1) {
    sheet.deleteRow(rowIdx);
  }
  return simJsonOut_({ ok: true, id: id });
}

/* ============================================================================
 * Spreadsheet & Data Helpers
 * ============================================================================ */

function simUpsertMeta_(ss, info) {
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.SIMULATIONS);
  var existingRow = simFindRowByCol_(sheet, 1, info.id);
  var createdBy = info.createdBy || 'Admin';
  var createdAtMs = info.now;

  if (existingRow > 1) {
    var prev = sheet.getRange(existingRow, 1, 1, SIM_META_HEADERS.length).getValues()[0];
    createdBy = String(prev[7] || createdBy);
    createdAtMs = Number(prev[8] || info.now);
    var updRange = sheet.getRange(existingRow, 1, 1, SIM_META_HEADERS.length);
    updRange.setNumberFormat('@');
    updRange.setValues([[
      info.id,
      simSafeCell_(info.title),
      simSafeCell_(info.subject),
      info.folderId,
      simSafeCell_(info.description),
      String(info.chunkCount),
      String(info.htmlLength),
      simSafeCell_(createdBy),
      String(createdAtMs),
      String(info.now),
    ]]);
  } else {
    var newRow = sheet.getLastRow() + 1;
    var insRange = sheet.getRange(newRow, 1, 1, SIM_META_HEADERS.length);
    insRange.setNumberFormat('@');
    insRange.setValues([[
      info.id,
      simSafeCell_(info.title),
      simSafeCell_(info.subject),
      info.folderId,
      simSafeCell_(info.description),
      String(info.chunkCount),
      String(info.htmlLength),
      simSafeCell_(createdBy),
      String(createdAtMs),
      String(info.now),
    ]]);
  }

  return {
    id: info.id,
    title: info.title,
    subject: info.subject,
    folderId: info.folderId,
    description: info.description,
    chunkCount: info.chunkCount,
    htmlLength: info.htmlLength,
    createdBy: createdBy,
    createdAtMs: createdAtMs,
    updatedAtMs: info.now,
  };
}

function simReadFolders_(ss) {
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.FOLDERS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var rows = sheet.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var id = String(r[0] || '').trim();
    var name = String(r[1] || '').trim();
    if (!id || !name) continue;
    out.push({
      id: id,
      name: name,
      parentId: String(r[2] || '').trim(),
      description: String(r[3] || ''),
      createdBy: String(r[4] || 'Admin'),
      createdAtMs: Number(r[5] || 0) || Date.now(),
      updatedAtMs: Number(r[6] || r[5] || 0) || Date.now(),
    });
  }
  out.sort(function (a, b) {
    return a.name.localeCompare(b.name);
  });
  return out;
}

function simReadSimulations_(ss, includeHtml) {
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.SIMULATIONS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var rows = sheet.getDataRange().getValues();
  var chunkMap = includeHtml ? simReadAllChunksMap_(ss) : {};
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var id = String(r[0] || '').trim();
    var title = String(r[1] || '').trim();
    if (!id || !title) continue;
    var obj = {
      id: id,
      title: title,
      subject: String(r[2] || 'Science'),
      folderId: String(r[3] || '').trim(),
      description: String(r[4] || ''),
      chunkCount: Math.max(1, Number(r[5] || 1)),
      htmlLength: Math.max(0, Number(r[6] || 0)),
      createdBy: String(r[7] || 'Admin'),
      createdAtMs: Number(r[8] || 0) || Date.now(),
      updatedAtMs: Number(r[9] || r[8] || 0) || Date.now(),
    };
    if (includeHtml) {
      obj.htmlContent = simJoinChunks_(chunkMap[id] || []);
    }
    out.push(obj);
  }
  out.sort(function (a, b) {
    return (b.updatedAtMs || b.createdAtMs || 0) - (a.updatedAtMs || a.createdAtMs || 0);
  });
  return out;
}

function simGetSimulationById_(ss, simId, includeHtml) {
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.SIMULATIONS);
  if (!sheet || sheet.getLastRow() < 2) return null;
  var rowIdx = simFindRowByCol_(sheet, 1, simId);
  if (rowIdx < 2) return null;
  var r = sheet.getRange(rowIdx, 1, 1, SIM_META_HEADERS.length).getValues()[0];
  var sim = {
    id: String(r[0] || '').trim(),
    title: String(r[1] || '').trim(),
    subject: String(r[2] || 'Science'),
    folderId: String(r[3] || '').trim(),
    description: String(r[4] || ''),
    chunkCount: Math.max(1, Number(r[5] || 1)),
    htmlLength: Math.max(0, Number(r[6] || 0)),
    createdBy: String(r[7] || 'Admin'),
    createdAtMs: Number(r[8] || 0) || Date.now(),
    updatedAtMs: Number(r[9] || r[8] || 0) || Date.now(),
  };
  if (includeHtml) {
    sim.htmlContent = simReadHtmlForSim_(ss, simId);
  }
  return sim;
}

function simReadAllChunksMap_(ss) {
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.CHUNKS);
  var map = {};
  if (!sheet || sheet.getLastRow() < 2) return map;
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var simId = String(rows[i][0] || '').trim();
    if (!simId) continue;
    var idx = Number(rows[i][1] || 0);
    var data = String(rows[i][2] || '');
    if (!map[simId]) map[simId] = [];
    map[simId].push({ idx: idx, data: data });
  }
  return map;
}

function simReadHtmlForSim_(ss, simId) {
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.CHUNKS);
  if (!sheet || sheet.getLastRow() < 2) return '';
  var rows = sheet.getDataRange().getValues();
  var parts = [];
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === simId) {
      parts.push({
        idx: Number(rows[i][1] || 0),
        data: String(rows[i][2] || ''),
      });
    }
  }
  return simJoinChunks_(parts);
}

function simJoinChunks_(parts) {
  if (!parts || parts.length === 0) return '';
  parts.sort(function (a, b) {
    return a.idx - b.idx;
  });
  var html = '';
  for (var i = 0; i < parts.length; i++) {
    html += parts[i].data;
  }
  return html;
}

function simDeleteChunksForSim_(ss, simId) {
  var sheet = ss.getSheetByName(SIM_SHEET_NAMES.CHUNKS);
  if (!sheet || sheet.getLastRow() < 2) return;
  var rows = sheet.getDataRange().getValues();
  // নিচ থেকে উপরে delete করলে row index বদলায় না
  for (var i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][0] || '').trim() === simId) {
      sheet.deleteRow(i + 1);
    }
  }
}

function simFindRowByCol_(sheet, colOneBased, value) {
  if (!sheet || sheet.getLastRow() < 2) return -1;
  var vals = sheet.getRange(2, colOneBased, sheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === String(value)) {
      return i + 2;
    }
  }
  return -1;
}

function simGetSpreadsheet_() {
  if (SIM_SPREADSHEET_ID_OVERRIDE) {
    return SpreadsheetApp.openById(SIM_SPREADSHEET_ID_OVERRIDE);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  var props = PropertiesService.getScriptProperties();
  var savedId = String(props.getProperty(SIM_PROP_SHEET_ID) || '').trim();
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      // পুরোনো শিট মুছে গেলে নতুন শিট তৈরি করা হবে
    }
  }
  var created = SpreadsheetApp.create('RDS_Simulations_Database');
  props.setProperty(SIM_PROP_SHEET_ID, created.getId());
  return created;
}

function simEnsureAllSheets_(ss) {
  simEnsureSheet_(ss, SIM_SHEET_NAMES.FOLDERS, SIM_FOLDER_HEADERS);
  simEnsureSheet_(ss, SIM_SHEET_NAMES.SIMULATIONS, SIM_META_HEADERS);
  simEnsureSheet_(ss, SIM_SHEET_NAMES.CHUNKS, SIM_CHUNK_HEADERS);
}

function simEnsureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function simIsValidId_(id) {
  return /^[a-zA-Z0-9_-]{4,80}$/.test(String(id || ''));
}

function simSafeCell_(text) {
  var s = String(text || '');
  // Google Sheet ফর্মুলা ইনজেকশন থেকে বাঁচাতে মেটাডেটা সেফ রাখা
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function simJsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/* ============================================================================
 * Admin Verification (Main Library Session Bridge + ScriptCache)
 * ============================================================================ */

function verifySimAdmin_(token) {
  var cleanToken = String(token || '').trim();
  if (!cleanToken || cleanToken.length < 8 || cleanToken.length > 512) {
    return null;
  }

  var cache = CacheService.getScriptCache();
  var cacheKey = 'simadm_' + simSha256Hex_(cleanToken).slice(0, 48);
  var cached = cache.get(cacheKey);
  if (cached) {
    var parsedCached = simSafeJsonParse_(cached, null);
    if (parsedCached && parsedCached.id) {
      return parsedCached;
    }
  }

  if (!MAIN_LIBRARY_API_URL) {
    return null;
  }

  var url =
    MAIN_LIBRARY_API_URL +
    (MAIN_LIBRARY_API_URL.indexOf('?') !== -1 ? '&' : '?') +
    'action=me&token=' +
    encodeURIComponent(cleanToken);

  try {
    var res = UrlFetchApp.fetch(url, {
      method: 'get',
      muteHttpExceptions: true,
      followRedirects: true,
    });
    if (res.getResponseCode() !== 200) {
      return null;
    }
    var data = simSafeJsonParse_(res.getContentText(), null);
    if (data && data.ok === true && data.user && data.user.id) {
      var adminObj = {
        id: String(data.user.id),
        name: String(data.user.name || 'Admin'),
        phone: String(data.user.phone || ''),
        role: String(data.user.role || 'admin'),
      };
      cache.put(cacheKey, JSON.stringify(adminObj), 120);
      return adminObj;
    }
  } catch (err) {
    return null;
  }

  return null;
}

function simSha256Hex_(text) {
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(text),
    Utilities.Charset.UTF_8
  );
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] < 0 ? bytes[i] + 256 : bytes[i]).toString(16);
    hex += b.length === 1 ? '0' + b : b;
  }
  return hex;
}

function simSafeJsonParse_(text, fallback) {
  try {
    return JSON.parse(String(text || ''));
  } catch (e) {
    return fallback;
  }
}
