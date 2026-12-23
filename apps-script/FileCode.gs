/**
 * ============================================================================
 * RDS Library — Dedicated File, PDF, Image & Media Backend (FileCode.gs)
 * ============================================================================
 *
 * এই কোডটি PDF ফোল্ডার, Image ফোল্ডার, Video ফোল্ডার ও সাধারণ File ফোল্ডারের জন্য
 * সম্পূর্ণ আলাদা Google Apps Script।
 * এরকম যত খুশি আলাদা Google Account / Google Drive / Google Sheet-এ আলাদা
 * Apps Script বানিয়ে হোম ট্যাবের প্রতিটি PDF / Image / Video / File ফোল্ডারে
 * আলাদা আলাদা লিংক দিতে পারবেন।
 * এতে মূল লাইব্রেরির Google Sheet ও Drive-এর উপর কোনো চাপ পড়বে না।
 *
 * সেটআপ করার নিয়ম (মাত্র ১ মিনিট):
 * ১. https://script.google.com-এ গিয়ে "New project" খুলুন।
 *    (চাইলে আগে একটি নতুন Google Sheet খুলে Extensions -> Apps Script-এও যেতে পারেন।)
 * ২. পুরোনো কোড মুছে এই পুরো কোডটি `Code.gs`-এ পেস্ট করে Save (Ctrl+S) করুন।
 * ৩. উপরের ফাংশন লিস্ট থেকে `setupFileSheet` সিলেক্ট করে একবার `Run` করুন।
 *    - অনুমতি চাইলে Allow / Authorize করুন।
 *    - এটি অটোমেটিক একটি Google Sheet ("RDS_Files_Database") এবং একটি Google Drive
 *      ফোল্ডার ("RDS_Library_Files") তৈরি করে সংযুক্ত করবে।
 * ৪. উপরের ডানদিকে `Deploy` -> `New deployment` ক্লিক করুন:
 *    - Select type: `Web app`
 *    - Description: `RDS File Folder Backend v1`
 *    - Execute as: `Me`
 *    - Who has access: `Anyone`
 *    তারপর `Deploy` ক্লিক করুন।
 * ৫. পাওয়া **Web app URL** (`https://script.google.com/macros/s/.../exec`) কপি করে
 *    RDS Library অ্যাপের হোম ট্যাবে PDF / Image / Video / File ফোল্ডার বানানোর সময় পেস্ট করুন!
 *
 * অ্যাডমিন অনুমতি কীভাবে কাজ করবে?
 * - এখানে আলাদা কোনো পাসওয়ার্ড সেট করতে হবে না।
 * - মূল লাইব্রেরি অ্যাপে অ্যাডমিন লগইন থাকলে এই সার্ভারটি নিজেই মূল লাইব্রেরির সাথে
 *   টোকেন যাচাই করে আপলোড/এডিট/ডিলিট অনুমতি দেবে।
 * - আর শিক্ষার্থী ও অতিথিরা কোনো লগইন ছাড়াই সব PDF, ছবি, ভিডিও ও ফাইল দেখতে ও ডাউনলোড করতে পারবে।
 * ============================================================================
 */

// আপনার মূল লাইব্রেরির Web App URL (শুধুমাত্র অ্যাডমিন টোকেন যাচাই করার জন্য)
var MAIN_LIBRARY_API_URL =
  'https://script.google.com/macros/s/AKfycbyaWBJZY-_NtvxdAug_UrB3OhJmyddTFJhPMBMOKZdn5SGZc_F5mpI7bmQt2BC9xk1o/exec';

// ঐচ্ছিক: নির্দিষ্ট Google Sheet ID বা Google Drive Folder ID দিতে চাইলে এখানে দিন।
// ফাঁকা রাখলে setupFileSheet() বা প্রথম রানে অটোমেটিক নতুন Sheet ও Drive Folder তৈরি হবে।
var FILE_SPREADSHEET_ID_OVERRIDE = '';
var FILE_DRIVE_FOLDER_ID_OVERRIDE = '';

var FILE_PROP_SHEET_ID = 'FILE_SPREADSHEET_ID';
var FILE_PROP_DRIVE_FOLDER_ID = 'FILE_DRIVE_FOLDER_ID';

var FILE_SHEET_NAMES = {
  FOLDERS: 'FileFolders',
  ITEMS: 'Files',
};

var FILE_FOLDER_HEADERS = [
  'id',
  'name',
  'parentId',
  'description',
  'createdBy',
  'createdAtMs',
  'updatedAtMs',
];

var FILE_ITEM_HEADERS = [
  'id',
  'title',
  'type',
  'folderId',
  'description',
  'mimeType',
  'fileName',
  'sizeBytes',
  'driveFileId',
  'viewUrl',
  'downloadUrl',
  'url',
  'createdBy',
  'createdAtMs',
  'updatedAtMs',
];

var MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // ~20 MB safe Apps Script POST limit

/**
 * এক ক্লিকে সেটআপ ফাংশন:
 * এটি সিলেক্ট করে Run করলে অটোমেটিক Google Sheet (RDS_Files_Database) এবং
 * Google Drive ফোল্ডার (RDS_Library_Files) তৈরি হয়ে যাবে।
 */
function setupFileSheet() {
  var ss = fileGetSpreadsheet_();
  fileEnsureAllSheets_(ss);
  var folder = fileGetDriveFolder_();
  Logger.log('File Sheet ready: ' + ss.getUrl());
  Logger.log('Drive Folder ready: ' + folder.getUrl());
  return {
    ok: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    driveFolderId: folder.getId(),
    driveFolderUrl: folder.getUrl(),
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
      var ssInfo = fileGetSpreadsheet_();
      fileEnsureAllSheets_(ssInfo);
      var folderInfo = fileGetDriveFolder_();
      return fileJsonOut_({
        ok: true,
        service: 'rds-file-backend',
        version: '1.0',
        sheetName: ssInfo.getName(),
        driveFolderName: folderInfo.getName(),
      });
    }

    var ss = fileGetSpreadsheet_();
    fileEnsureAllSheets_(ss);

    if (action === 'listAll') {
      return fileJsonOut_({
        ok: true,
        folders: fileReadFolders_(ss),
        items: fileReadItems_(ss),
      });
    }

    if (action === 'listFolders') {
      return fileJsonOut_({
        ok: true,
        folders: fileReadFolders_(ss),
      });
    }

    if (action === 'listItems') {
      return fileJsonOut_({
        ok: true,
        items: fileReadItems_(ss),
      });
    }

    if (action === 'getFile') {
      var id = String(params.id || '').trim();
      if (!fileIsValidId_(id)) {
        return fileJsonOut_({ ok: false, error: 'Invalid file id.' });
      }
      var item = fileGetItemById_(ss, id);
      if (!item) {
        return fileJsonOut_({ ok: false, error: 'File not found.' });
      }
      if (!item.driveFileId) {
        return fileJsonOut_({ ok: true, item: item });
      }
      var driveFile = DriveApp.getFileById(item.driveFileId);
      var size = driveFile.getSize();
      if (size > MAX_UPLOAD_BYTES) {
        return fileJsonOut_({
          ok: true,
          item: item,
          tooLargeForInline: true,
        });
      }
      var blob = driveFile.getBlob();
      return fileJsonOut_({
        ok: true,
        item: item,
        mimeType: blob.getContentType() || item.mimeType,
        fileName: driveFile.getName() || item.fileName,
        base64: Utilities.base64Encode(blob.getBytes()),
      });
    }

    return fileJsonOut_({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return fileJsonOut_({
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

    // সব পরিবর্তনমূলক কাজের জন্য মূল লাইব্রেরির অ্যাডমিন যাচাই বাধ্যতামূলক
    var currentUser = verifyFileAdmin_(token);
    if (!currentUser) {
      return fileJsonOut_({
        ok: false,
        error: 'আপনার session শেষ হয়েছে বা অ্যাডমিন অনুমতি নেই। অনুগ্রহ করে আবার login করুন।',
      });
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try {
      var ss = fileGetSpreadsheet_();
      fileEnsureAllSheets_(ss);

      if (action === 'saveFolder') {
        return fileHandleSaveFolder_(ss, body, currentUser);
      }
      if (action === 'deleteFolder') {
        return fileHandleDeleteFolder_(ss, body);
      }
      if (action === 'uploadFile') {
        return fileHandleUploadFile_(ss, body, currentUser);
      }
      if (action === 'saveLink') {
        return fileHandleSaveLink_(ss, body, currentUser);
      }
      if (action === 'updateItem') {
        return fileHandleUpdateItem_(ss, body);
      }
      if (action === 'deleteItem') {
        return fileHandleDeleteItem_(ss, body);
      }

      return fileJsonOut_({ ok: false, error: 'Unknown POST action: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return fileJsonOut_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/* ============================================================================
 * Action Handlers
 * ============================================================================ */

function fileHandleSaveFolder_(ss, body, currentUser) {
  var name = String(body.name || '').trim().slice(0, 120);
  if (!name) {
    return fileJsonOut_({ ok: false, error: 'Folder name is required.' });
  }
  var id = String(body.id || body.folderId || '').trim();
  if (!id || !fileIsValidId_(id)) {
    id = 'ffld_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }
  var parentId = String(body.parentId || '').trim();
  if (parentId && parentId === id) parentId = '';
  var description = String(body.description || '').trim().slice(0, 300);
  var now = Date.now();

  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.FOLDERS);
  var existingRow = fileFindRowByCol_(sheet, 1, id);
  var createdBy = currentUser.name || 'Admin';
  var createdAtMs = now;

  if (existingRow > 1) {
    var prev = sheet.getRange(existingRow, 1, 1, FILE_FOLDER_HEADERS.length).getValues()[0];
    createdBy = String(prev[4] || createdBy);
    createdAtMs = Number(prev[5] || now);
    var upd = sheet.getRange(existingRow, 1, 1, FILE_FOLDER_HEADERS.length);
    upd.setNumberFormat('@');
    upd.setValues([[
      id,
      fileSafeCell_(name),
      parentId,
      fileSafeCell_(description),
      fileSafeCell_(createdBy),
      String(createdAtMs),
      String(now),
    ]]);
  } else {
    var row = sheet.getLastRow() + 1;
    var ins = sheet.getRange(row, 1, 1, FILE_FOLDER_HEADERS.length);
    ins.setNumberFormat('@');
    ins.setValues([[
      id,
      fileSafeCell_(name),
      parentId,
      fileSafeCell_(description),
      fileSafeCell_(createdBy),
      String(createdAtMs),
      String(now),
    ]]);
  }

  return fileJsonOut_({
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

function fileHandleDeleteFolder_(ss, body) {
  var id = String(body.id || body.folderId || '').trim();
  if (!fileIsValidId_(id)) {
    return fileJsonOut_({ ok: false, error: 'Invalid folder id.' });
  }

  var folderSheet = ss.getSheetByName(FILE_SHEET_NAMES.FOLDERS);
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

  for (var j = 1; j < rows.length; j++) {
    if (String(rows[j][2] || '') === id && j + 1 !== targetRow) {
      folderSheet.getRange(j + 1, 3).setValue(fallbackParent);
    }
  }
  if (targetRow > 1) {
    folderSheet.deleteRow(targetRow);
  }

  var itemSheet = ss.getSheetByName(FILE_SHEET_NAMES.ITEMS);
  var itemRows = itemSheet.getDataRange().getValues();
  for (var k = 1; k < itemRows.length; k++) {
    if (String(itemRows[k][3] || '') === id) {
      itemSheet.getRange(k + 1, 4).setValue(fallbackParent);
    }
  }

  return fileJsonOut_({ ok: true, id: id });
}

function fileHandleUploadFile_(ss, body, currentUser) {
  var title = String(body.title || body.fileName || '').trim().slice(0, 200);
  var fileName = fileSanitizeFileName_(String(body.fileName || title || 'file'));
  var mimeType = String(body.mimeType || 'application/octet-stream').trim().slice(0, 120);
  var folderId = String(body.folderId || '').trim();
  var description = String(body.description || '').trim().slice(0, 600);
  var base64 = String(body.base64 || body.data || '').trim();

  var commaIdx = base64.indexOf(',');
  if (base64.indexOf('data:') === 0 && commaIdx !== -1) {
    base64 = base64.slice(commaIdx + 1);
  }

  if (!title || !base64) {
    return fileJsonOut_({ ok: false, error: 'File title and data are required.' });
  }

  var bytes = Utilities.base64Decode(base64);
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return fileJsonOut_({
      ok: false,
      error: 'File is too large for direct Apps Script upload (max ~20 MB). Upload to Google Drive and add as a Link.',
    });
  }

  var type = fileInferType_(body.type, mimeType, fileName);
  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var driveFolder = fileGetDriveFolder_();
  var driveFile = driveFolder.createFile(blob);

  try {
    driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Workspace policies may restrict public sharing; keep file saved
  }

  var driveFileId = driveFile.getId();
  var viewUrl = 'https://drive.google.com/file/d/' + driveFileId + '/view';
  var downloadUrl = 'https://drive.google.com/uc?export=download&id=' + driveFileId;
  var id = 'fil_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  var now = Date.now();
  var createdBy = currentUser.name || 'Admin';

  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.ITEMS);
  var row = sheet.getLastRow() + 1;
  var range = sheet.getRange(row, 1, 1, FILE_ITEM_HEADERS.length);
  range.setNumberFormat('@');
  range.setValues([[
    id,
    fileSafeCell_(title),
    type,
    folderId,
    fileSafeCell_(description),
    fileSafeCell_(mimeType),
    fileSafeCell_(fileName),
    String(bytes.length),
    driveFileId,
    viewUrl,
    downloadUrl,
    viewUrl,
    fileSafeCell_(createdBy),
    String(now),
    String(now),
  ]]);

  return fileJsonOut_({
    ok: true,
    id: id,
    item: {
      id: id,
      title: title,
      type: type,
      folderId: folderId,
      description: description,
      mimeType: mimeType,
      fileName: fileName,
      sizeBytes: bytes.length,
      driveFileId: driveFileId,
      viewUrl: viewUrl,
      downloadUrl: downloadUrl,
      url: viewUrl,
      createdBy: createdBy,
      createdAtMs: now,
      updatedAtMs: now,
    },
  });
}

function fileHandleSaveLink_(ss, body, currentUser) {
  var title = String(body.title || '').trim().slice(0, 200);
  var rawUrl = String(body.url || '').trim();
  if (!title || !fileIsSafeHttpUrl_(rawUrl)) {
    return fileJsonOut_({ ok: false, error: 'Valid title and https:// (or http://) URL are required.' });
  }
  var folderId = String(body.folderId || '').trim();
  var description = String(body.description || '').trim().slice(0, 600);
  var type = fileInferType_(body.type || 'link', '', rawUrl);
  var driveId = fileExtractDriveId_(rawUrl);
  var id = String(body.id || '').trim();
  if (!id || !fileIsValidId_(id)) {
    id = 'lnk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  }
  var now = Date.now();
  var createdBy = currentUser.name || 'Admin';

  var viewUrl = driveId ? 'https://drive.google.com/file/d/' + driveId + '/view' : rawUrl;
  var downloadUrl = driveId ? 'https://drive.google.com/uc?export=download&id=' + driveId : rawUrl;

  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.ITEMS);
  var row = sheet.getLastRow() + 1;
  var range = sheet.getRange(row, 1, 1, FILE_ITEM_HEADERS.length);
  range.setNumberFormat('@');
  range.setValues([[
    id,
    fileSafeCell_(title),
    type,
    folderId,
    fileSafeCell_(description),
    '',
    '',
    '0',
    driveId,
    viewUrl,
    downloadUrl,
    rawUrl,
    fileSafeCell_(createdBy),
    String(now),
    String(now),
  ]]);

  return fileJsonOut_({
    ok: true,
    id: id,
    item: {
      id: id,
      title: title,
      type: type,
      folderId: folderId,
      description: description,
      mimeType: '',
      fileName: '',
      sizeBytes: 0,
      driveFileId: driveId,
      viewUrl: viewUrl,
      downloadUrl: downloadUrl,
      url: rawUrl,
      createdBy: createdBy,
      createdAtMs: now,
      updatedAtMs: now,
    },
  });
}

function fileHandleUpdateItem_(ss, body) {
  var id = String(body.id || '').trim();
  if (!fileIsValidId_(id)) {
    return fileJsonOut_({ ok: false, error: 'Invalid item id.' });
  }
  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.ITEMS);
  var rowIdx = fileFindRowByCol_(sheet, 1, id);
  if (rowIdx < 2) {
    return fileJsonOut_({ ok: false, error: 'Item not found.' });
  }
  var prev = sheet.getRange(rowIdx, 1, 1, FILE_ITEM_HEADERS.length).getValues()[0];
  var title = body.title !== undefined ? String(body.title).trim().slice(0, 200) : String(prev[1] || '');
  var folderId = body.folderId !== undefined ? String(body.folderId).trim() : String(prev[3] || '');
  var description = body.description !== undefined ? String(body.description).trim().slice(0, 600) : String(prev[4] || '');
  var now = Date.now();

  if (!title) {
    return fileJsonOut_({ ok: false, error: 'Title is required.' });
  }

  prev[1] = fileSafeCell_(title);
  prev[3] = folderId;
  prev[4] = fileSafeCell_(description);
  prev[14] = String(now);

  var upd = sheet.getRange(rowIdx, 1, 1, FILE_ITEM_HEADERS.length);
  upd.setNumberFormat('@');
  upd.setValues([prev]);

  return fileJsonOut_({ ok: true, id: id });
}

function fileHandleDeleteItem_(ss, body) {
  var id = String(body.id || '').trim();
  if (!fileIsValidId_(id)) {
    return fileJsonOut_({ ok: false, error: 'Invalid item id.' });
  }
  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.ITEMS);
  var rowIdx = fileFindRowByCol_(sheet, 1, id);
  if (rowIdx > 1) {
    var prev = sheet.getRange(rowIdx, 1, 1, FILE_ITEM_HEADERS.length).getValues()[0];
    var driveFileId = String(prev[8] || '').trim();
    var isUploaded = id.indexOf('fil_') === 0;
    if (driveFileId && isUploaded) {
      try {
        DriveApp.getFileById(driveFileId).setTrashed(true);
      } catch (e) {
        // Ignore if already deleted
      }
    }
    sheet.deleteRow(rowIdx);
  }
  return fileJsonOut_({ ok: true, id: id });
}

/* ============================================================================
 * Spreadsheet & Drive Helpers
 * ============================================================================ */

function fileReadFolders_(ss) {
  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.FOLDERS);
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

function fileReadItems_(ss) {
  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.ITEMS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var rows = sheet.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var id = String(r[0] || '').trim();
    var title = String(r[1] || '').trim();
    if (!id || !title) continue;
    out.push(fileRowToItem_(r));
  }
  out.sort(function (a, b) {
    return (b.updatedAtMs || b.createdAtMs || 0) - (a.updatedAtMs || a.createdAtMs || 0);
  });
  return out;
}

function fileGetItemById_(ss, id) {
  var sheet = ss.getSheetByName(FILE_SHEET_NAMES.ITEMS);
  var rowIdx = fileFindRowByCol_(sheet, 1, id);
  if (rowIdx < 2) return null;
  var r = sheet.getRange(rowIdx, 1, 1, FILE_ITEM_HEADERS.length).getValues()[0];
  return fileRowToItem_(r);
}

function fileRowToItem_(r) {
  return {
    id: String(r[0] || '').trim(),
    title: String(r[1] || '').trim(),
    type: String(r[2] || 'file').trim(),
    folderId: String(r[3] || '').trim(),
    description: String(r[4] || ''),
    mimeType: String(r[5] || ''),
    fileName: String(r[6] || ''),
    sizeBytes: Number(r[7] || 0) || 0,
    driveFileId: String(r[8] || '').trim(),
    viewUrl: String(r[9] || ''),
    downloadUrl: String(r[10] || ''),
    url: String(r[11] || ''),
    createdBy: String(r[12] || 'Admin'),
    createdAtMs: Number(r[13] || 0) || Date.now(),
    updatedAtMs: Number(r[14] || r[13] || 0) || Date.now(),
  };
}

function fileGetSpreadsheet_() {
  if (FILE_SPREADSHEET_ID_OVERRIDE) {
    return SpreadsheetApp.openById(FILE_SPREADSHEET_ID_OVERRIDE);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  var props = PropertiesService.getScriptProperties();
  var savedId = String(props.getProperty(FILE_PROP_SHEET_ID) || '').trim();
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      // Recreate if deleted
    }
  }
  var created = SpreadsheetApp.create('RDS_Files_Database');
  props.setProperty(FILE_PROP_SHEET_ID, created.getId());
  return created;
}

function fileGetDriveFolder_() {
  if (FILE_DRIVE_FOLDER_ID_OVERRIDE) {
    return DriveApp.getFolderById(FILE_DRIVE_FOLDER_ID_OVERRIDE);
  }
  var props = PropertiesService.getScriptProperties();
  var savedId = String(props.getProperty(FILE_PROP_DRIVE_FOLDER_ID) || '').trim();
  if (savedId) {
    try {
      var existing = DriveApp.getFolderById(savedId);
      if (!existing.isTrashed()) {
        return existing;
      }
    } catch (e) {
      // Recreate if deleted
    }
  }
  var created = DriveApp.createFolder('RDS_Library_Files');
  props.setProperty(FILE_PROP_DRIVE_FOLDER_ID, created.getId());
  return created;
}

function fileEnsureAllSheets_(ss) {
  fileEnsureSheet_(ss, FILE_SHEET_NAMES.FOLDERS, FILE_FOLDER_HEADERS);
  fileEnsureSheet_(ss, FILE_SHEET_NAMES.ITEMS, FILE_ITEM_HEADERS);
}

function fileEnsureSheet_(ss, name, headers) {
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

function fileFindRowByCol_(sheet, colOneBased, value) {
  if (!sheet || sheet.getLastRow() < 2) return -1;
  var vals = sheet.getRange(2, colOneBased, sheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === String(value)) {
      return i + 2;
    }
  }
  return -1;
}

function fileInferType_(explicitType, mimeType, fileNameOrUrl) {
  var t = String(explicitType || '').toLowerCase().trim();
  if (t === 'pdf' || t === 'image' || t === 'video' || t === 'audio' || t === 'link' || t === 'file') {
    return t;
  }
  var m = String(mimeType || '').toLowerCase();
  var f = String(fileNameOrUrl || '').toLowerCase();
  if (m.indexOf('pdf') !== -1 || /\.pdf(\?|$)/.test(f)) return 'pdf';
  if (m.indexOf('image/') === 0 || /\.(png|jpe?g|webp|gif|bmp|svg)(\?|$)/.test(f)) return 'image';
  if (m.indexOf('video/') === 0 || /\.(mp4|webm|mov|mkv|m4v)(\?|$)/.test(f)) return 'video';
  if (m.indexOf('audio/') === 0 || /\.(mp3|wav|m4a|ogg|aac)(\?|$)/.test(f)) return 'audio';
  return 'file';
}

function fileExtractDriveId_(rawUrl) {
  var s = String(rawUrl || '');
  var m1 = s.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (m1 && m1[1]) return m1[1];
  var m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (m2 && m2[1] && s.indexOf('drive.google.com') !== -1) return m2[1];
  return '';
}

function fileSanitizeFileName_(name) {
  return String(name || 'file')
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .trim()
    .slice(0, 140) || 'file';
}

function fileIsValidId_(id) {
  return /^[a-zA-Z0-9_-]{4,80}$/.test(String(id || ''));
}

function fileIsSafeHttpUrl_(raw) {
  return /^https?:\/\/[^\s]+$/i.test(String(raw || '').trim());
}

function fileSafeCell_(text) {
  var s = String(text || '');
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function fileJsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/* ============================================================================
 * Admin Verification (Main Library Session Bridge + ScriptCache)
 * ============================================================================ */

function verifyFileAdmin_(token) {
  var cleanToken = String(token || '').trim();
  if (!cleanToken || cleanToken.length < 8 || cleanToken.length > 512) {
    return null;
  }

  var cache = CacheService.getScriptCache();
  var cacheKey = 'fileadm_' + fileSha256Hex_(cleanToken).slice(0, 48);
  var cached = cache.get(cacheKey);
  if (cached) {
    var parsedCached = fileSafeJsonParse_(cached, null);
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
    var data = fileSafeJsonParse_(res.getContentText(), null);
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

function fileSha256Hex_(text) {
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

function fileSafeJsonParse_(text, fallback) {
  try {
    return JSON.parse(String(text || ''));
  } catch (e) {
    return fallback;
  }
}
