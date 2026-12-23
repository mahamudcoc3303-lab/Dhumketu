/**
 * ============================================================================
 * RDS Library — সম্পূর্ণ আলাদা Exam & MCQ Backend (Code.gs)
 * ============================================================================
 *
 * এই কোডটি আপনার মূল লাইব্রেরি অ্যাপের Apps Script থেকে ১০০% আলাদা।
 * এটি দিয়ে আপনার মূল লাইব্রেরির Code.gs বা Google Sheet-এ কোনো হাত দিতে হবে না।
 *
 * সেটআপ করার নিয়ম (খুব সহজ):
 * ১. নতুন একটি Google Sheet খুলুন (অথবা https://script.google.com থেকে New project খুলুন)।
 *    - Sheet থেকে করলে: Extensions -> Apps Script-এ যান।
 *    - সরাসরি script.google.com থেকে করলে এটি অটোমেটিক "RDS_Exams_Database" নামে
 *      একটি নতুন Google Sheet তৈরি করে নেবে।
 * ২. এই পুরো কোডটি `Code.gs`-এ পেস্ট করে Save করুন।
 * ৩. উপরের ডানদিকে `Deploy` -> `New deployment` ক্লিক করুন:
 *    - Select type: `Web app`
 *    - Description: `RDS Exam Backend v1`
 *    - Execute as: `Me`
 *    - Who has access: `Anyone`
 *    তারপর `Deploy` ক্লিক করে অনুমতি (Authorize access) দিন।
 * ৪. পাওয়া **Web app URL** টি কপি করে আমাকে দিন (অথবা অ্যাপের পরীক্ষা ট্যাবে
 *    "Exam Server URL" বক্সে পেস্ট করুন)।
 *
 * অ্যাডমিন লগইন কীভাবে কাজ করবে?
 * - আপনাকে আলাদা কোনো ইউজার বা পাসওয়ার্ড সেট করতে হবে না!
 * - আপনি মূল লাইব্রেরি অ্যাপে অ্যাডমিন হিসেবে লগইন করলে, এই Exam সার্ভারটি নিজেই
 *   আপনার মূল লাইব্রেরির সার্ভারের সাথে টোকেন মিলিয়ে আপনাকে অ্যাডমিন হিসেবে চিনে নেবে।
 * - আর শিক্ষার্থীরা কোনো লগইন ছাড়াই সরাসরি পরীক্ষা দিতে পারবে।
 * ============================================================================
 */

// আপনার মূল লাইব্রেরির Web App URL (শুধুমাত্র অ্যাডমিন টোকেন যাচাই করার জন্য)
var MAIN_LIBRARY_API_URL =
  'https://script.google.com/macros/s/AKfycbyaWBJZY-_NtvxdAug_UrB3OhJmyddTFJhPMBMOKZdn5SGZc_F5mpI7bmQt2BC9xk1o/exec';

// ঐচ্ছিক: নির্দিষ্ট কোনো Google Sheet-এর ID দিতে চাইলে এখানে দিন (ফাঁকা রাখলে অটো কাজ করবে)
var EXAM_SPREADSHEET_ID = '';

var EXAM_SHEET_NAMES = {
  FOLDERS: 'ExamFolders',
  EXAMS: 'Exams',
  KEYS: 'ExamAnswerKeys',
  SUBMISSIONS: 'ExamSubmissions',
};

var FOLDER_HEADERS = [
  'id',
  'name',
  'parentId',
  'description',
  'status',
  'createdBy',
  'createdAtMs',
  'updatedAtMs',
];

var EXAM_HEADERS = [
  'id',
  'title',
  'subject',
  'folderId',
  'isSpecial',
  'sourceExamIdsJson',
  'description',
  'durationMinutes',
  'marksPerQuestion',
  'totalMarks',
  'questionCount',
  'resultMode',
  'resultPublished',
  'status',
  'questionsJson',
  'questionsJsonExtra',
  'questionsJsonExtra2',
  'createdBy',
  'createdAtMs',
  'updatedAtMs',
];

var KEY_HEADERS = [
  'examId',
  'createdBy',
  'answersJson',
  'explanationsJson',
  'createdAtMs',
  'updatedAtMs',
];

var SUB_HEADERS = [
  'id',
  'examId',
  'studentUid',
  'studentName',
  'studentClass',
  'studentRoll',
  'answersJson',
  'durationUsedSeconds',
  'maxMarks',
  'status',
  'score',
  'correctCount',
  'createdAtMs',
  'updatedAtMs',
];

/* ============================================================================
 * HTTP Entry Points: doGet & doPost
 * ============================================================================ */

function setupExamSheet() {
  var ss = examGetSpreadsheet_();
  examEnsureSheet_(EXAM_SHEET_NAMES.FOLDERS, FOLDER_HEADERS);
  examEnsureSheet_(EXAM_SHEET_NAMES.EXAMS, EXAM_HEADERS);
  examEnsureSheet_(EXAM_SHEET_NAMES.KEYS, KEY_HEADERS);
  examEnsureSheet_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS);
  Logger.log('Exam Sheet ready: ' + ss.getUrl());
  return {
    ok: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
  };
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = String(params.action || '').trim();
    var token = String(params.token || '').trim();

    if (!action || action === 'ping') {
      var ssInfo = examGetSpreadsheet_();
      examEnsureSheet_(EXAM_SHEET_NAMES.FOLDERS, FOLDER_HEADERS);
      examEnsureSheet_(EXAM_SHEET_NAMES.EXAMS, EXAM_HEADERS);
      examEnsureSheet_(EXAM_SHEET_NAMES.KEYS, KEY_HEADERS);
      examEnsureSheet_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS);
      return examJsonOut_({
        ok: true,
        service: 'rds-exam-backend',
        version: '1.0',
        sheetName: ssInfo.getName(),
      });
    }

    var currentUser = token ? verifyExamAdmin_(token) : null;
    return handleExamGet_(action, params, currentUser);
  } catch (err) {
    return examJsonOut_({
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

    // শিক্ষার্থীরা লগইন ছাড়াই পরীক্ষা জমা ও নিজের রেজাল্ট দেখতে পারবে
    if (action === 'submitExam' || action === 'getExamSubmissionsBatch') {
      return handleExamPost_(action, body, null);
    }

    // বাকি সব অ্যাডমিন কাজের জন্য মূল লাইব্রেরির অ্যাডমিন টোকেন যাচাই করা হবে
    var currentUser = verifyExamAdmin_(token);
    if (!currentUser) {
      return examJsonOut_({
        ok: false,
        error: 'আপনার session শেষ হয়েছে বা অ্যাডমিন অনুমতি নেই। অনুগ্রহ করে আবার login করুন।',
      });
    }

    return handleExamPost_(action, body, currentUser);
  } catch (err) {
    return examJsonOut_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/* ============================================================================
 * Admin Verification (Main Library Session Bridge + ScriptCache)
 * ============================================================================ */

function verifyExamAdmin_(token) {
  var cleanToken = String(token || '').trim();
  if (!cleanToken || cleanToken.length < 8 || cleanToken.length > 512) {
    return null;
  }

  var cache = CacheService.getScriptCache();
  var cacheKey = 'adm_' + examSha256Hex_(cleanToken).slice(0, 48);
  var cached = cache.get(cacheKey);
  if (cached) {
    var parsedCached = examSafeJsonParse_(cached, null);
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
    var data = examSafeJsonParse_(res.getContentText(), null);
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

function examSha256Hex_(text) {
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

/* ============================================================================
 * Spreadsheet & Helper Functions
 * ============================================================================ */

function examJsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function examGetSpreadsheet_() {
  if (EXAM_SPREADSHEET_ID) {
    return SpreadsheetApp.openById(EXAM_SPREADSHEET_ID);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('AUTO_EXAM_SHEET_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      // Fallback to creating a new one below if deleted
    }
  }
  var created = SpreadsheetApp.create('RDS_Exams_Database');
  props.setProperty('AUTO_EXAM_SHEET_ID', created.getId());
  return created;
}

function examEnsureSheet_(name, headers) {
  var ss = examGetSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function examReadRows_(sheetName, headers) {
  var sheet = examEnsureSheet_(sheetName, headers);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var lastCol = Math.max(sheet.getLastColumn(), headers.length);
  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headerRow = values[0];
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var rowObj = { _rowIndex: r + 1 };
    var hasId = false;
    for (var c = 0; c < headerRow.length; c++) {
      var key = String(headerRow[c] || '').trim();
      if (!key) continue;
      rowObj[key] = values[r][c];
      if (key === 'id' && String(values[r][c] || '').trim() !== '') {
        hasId = true;
      }
    }
    if (hasId || rowObj.examId) {
      rows.push(rowObj);
    }
  }
  return rows;
}

function examUpsertRow_(sheetName, headers, matchCol, matchVal, dataObj) {
  var sheet = examEnsureSheet_(sheetName, headers);
  var lastRow = sheet.getLastRow();
  var headerRow = sheet
    .getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length))
    .getValues()[0];
  var colMap = {};
  for (var c = 0; c < headerRow.length; c++) {
    var k = String(headerRow[c] || '').trim();
    if (k) colMap[k] = c + 1;
  }

  for (var h = 0; h < headers.length; h++) {
    if (!colMap[headers[h]]) {
      var nextCol = headerRow.length + 1;
      sheet.getRange(1, nextCol).setValue(headers[h]);
      colMap[headers[h]] = nextCol;
      headerRow.push(headers[h]);
    }
  }

  var targetRowIndex = -1;
  var matchColIdx = colMap[matchCol];
  if (lastRow > 1 && matchColIdx) {
    var colVals = sheet.getRange(2, matchColIdx, lastRow - 1, 1).getValues();
    for (var i = 0; i < colVals.length; i++) {
      if (String(colVals[i][0] || '') === String(matchVal)) {
        targetRowIndex = i + 2;
        break;
      }
    }
  }

  var totalCols = headerRow.length;
  var rowValues = new Array(totalCols);
  if (targetRowIndex > 0) {
    rowValues = sheet.getRange(targetRowIndex, 1, 1, totalCols).getValues()[0];
  } else {
    for (var z = 0; z < totalCols; z++) rowValues[z] = '';
  }

  for (var field in dataObj) {
    if (Object.prototype.hasOwnProperty.call(dataObj, field) && colMap[field]) {
      rowValues[colMap[field] - 1] = dataObj[field];
    }
  }

  if (targetRowIndex > 0) {
    sheet.getRange(targetRowIndex, 1, 1, totalCols).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function examDeleteRowsByCol_(sheetName, headers, matchCol, matchVal) {
  var sheet = examEnsureSheet_(sheetName, headers);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  var headerRow = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var matchColIdx = -1;
  for (var c = 0; c < headerRow.length; c++) {
    if (String(headerRow[c] || '').trim() === matchCol) {
      matchColIdx = c + 1;
      break;
    }
  }
  if (matchColIdx < 1) return;
  var colVals = sheet.getRange(2, matchColIdx, lastRow - 1, 1).getValues();
  for (var i = colVals.length - 1; i >= 0; i--) {
    if (String(colVals[i][0] || '') === String(matchVal)) {
      sheet.deleteRow(i + 2);
    }
  }
}

function examSafeJsonParse_(str, fallback) {
  if (!str) return fallback;
  try {
    return JSON.parse(String(str));
  } catch (e) {
    return fallback;
  }
}

function examValidateId_(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

/* ============================================================================
 * Domain Formatters & Grading
 * ============================================================================ */

function examFormatFolder_(row) {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    parentId: String(row.parentId || ''),
    description: String(row.description || ''),
    status: String(row.status || 'active') === 'hidden' ? 'hidden' : 'active',
    createdBy: String(row.createdBy || ''),
    createdAtMs: Number(row.createdAtMs || 0) || Date.now(),
  };
}

function examSanitizeImageUrl_(rawUrl) {
  var val = String(rawUrl || '').trim();
  if (!val) return '';
  if (/^https:\/\/[^\s<>"']+$/i.test(val) && val.length <= 2000) {
    return val;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(val) && val.length <= 45000) {
    return val;
  }
  return '';
}

function examFormatExam_(row) {
  var qStr =
    String(row.questionsJson || '') +
    String(row.questionsJsonExtra || '') +
    String(row.questionsJsonExtra2 || '');
  var rawQs = examSafeJsonParse_(qStr, []);
  var publicQs = [];
  for (var i = 0; i < rawQs.length; i++) {
    var q = rawQs[i];
    if (!q || !q.text) continue;
    var qObj = {
      id: String(q.id || 'q_' + (i + 1)),
      text: String(q.text || ''),
      options: Array.isArray(q.options) ? q.options : [],
    };
    var imgUrl = examSanitizeImageUrl_(q.imageUrl);
    if (imgUrl) {
      qObj.imageUrl = imgUrl;
    }
    publicQs.push(qObj);
  }
  return {
    id: String(row.id || ''),
    title: String(row.title || ''),
    subject: String(row.subject || ''),
    folderId: String(row.folderId || ''),
    isSpecial: String(row.isSpecial) === 'true' || row.isSpecial === true,
    sourceExamIds: examSafeJsonParse_(row.sourceExamIdsJson, []),
    description: String(row.description || ''),
    durationMinutes: Number(row.durationMinutes || 15),
    marksPerQuestion: Number(row.marksPerQuestion || 1),
    totalMarks: Number(row.totalMarks || 0),
    questionCount: Number(row.questionCount || publicQs.length),
    resultMode: String(row.resultMode || 'immediate') === 'delayed' ? 'delayed' : 'immediate',
    resultPublished: String(row.resultPublished) === 'true' || row.resultPublished === true,
    status: String(row.status || 'published'),
    questions: publicQs,
    createdBy: String(row.createdBy || ''),
    createdAtMs: Number(row.createdAtMs || 0) || Date.now(),
  };
}

function examFormatSubmission_(row) {
  var status = String(row.status || 'submitted') === 'graded' ? 'graded' : 'submitted';
  var out = {
    id: String(row.id || ''),
    examId: String(row.examId || ''),
    studentUid: String(row.studentUid || ''),
    studentName: String(row.studentName || ''),
    studentClass: String(row.studentClass || ''),
    studentRoll: String(row.studentRoll || ''),
    answers: examSafeJsonParse_(row.answersJson, []),
    durationUsedSeconds: Number(row.durationUsedSeconds || 0),
    maxMarks: Number(row.maxMarks || 0),
    status: status,
    createdAtMs: Number(row.createdAtMs || 0) || Date.now(),
  };
  if (row.score !== '' && row.score !== undefined && row.score !== null) {
    out.score = Number(row.score);
  }
  if (row.correctCount !== '' && row.correctCount !== undefined && row.correctCount !== null) {
    out.correctCount = Number(row.correctCount);
  }
  return out;
}

function examFindExamRow_(examId) {
  var rows = examReadRows_(EXAM_SHEET_NAMES.EXAMS, EXAM_HEADERS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(examId)) return rows[i];
  }
  return null;
}

function examFindKeyRow_(examId) {
  var rows = examReadRows_(EXAM_SHEET_NAMES.KEYS, KEY_HEADERS);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].examId) === String(examId)) return rows[i];
  }
  return null;
}

function examGradeAnswers_(questionCount, chosenAnswers, correctAnswers, marksPerQuestion) {
  var correctCount = 0;
  for (var i = 0; i < questionCount; i++) {
    var chosen = Number(chosenAnswers[i]);
    var right = Number(correctAnswers[i]);
    if (Number(chosen) >= 0 && chosen === right) {
      correctCount++;
    }
  }
  var score = Math.round(correctCount * marksPerQuestion * 100) / 100;
  return { correctCount: correctCount, score: score };
}

/* ============================================================================
 * Exam GET & POST Handlers
 * ============================================================================ */

function handleExamGet_(action, params, currentUser) {
  var isAdmin = Boolean(currentUser);

  if (action === 'listExamData' || action === 'listExamFolders' || action === 'listExams') {
    var folderRows = examReadRows_(EXAM_SHEET_NAMES.FOLDERS, FOLDER_HEADERS);
    var folders = [];
    for (var f = 0; f < folderRows.length; f++) {
      var fld = examFormatFolder_(folderRows[f]);
      if (isAdmin || fld.status === 'active') folders.push(fld);
    }

    var examRows = examReadRows_(EXAM_SHEET_NAMES.EXAMS, EXAM_HEADERS);
    var exams = [];
    for (var e = 0; e < examRows.length; e++) {
      var ex = examFormatExam_(examRows[e]);
      if (isAdmin || ex.status === 'published') exams.push(ex);
    }

    if (action === 'listExamFolders') return examJsonOut_({ ok: true, folders: folders });
    if (action === 'listExams') return examJsonOut_({ ok: true, exams: exams });
    return examJsonOut_({ ok: true, folders: folders, exams: exams });
  }

  if (action === 'getExamAnswerKey') {
    var examId = String(params.examId || '').trim();
    if (!examValidateId_(examId)) {
      return examJsonOut_({ ok: false, error: 'Invalid examId' });
    }
    var examRow = examFindExamRow_(examId);
    if (!examRow) {
      return examJsonOut_({ ok: false, error: 'Exam not found' });
    }
    var exam = examFormatExam_(examRow);
    if (!isAdmin && (!exam.resultPublished || exam.status !== 'published')) {
      return examJsonOut_({ ok: false, error: 'Results are not published yet.' });
    }
    var keyRow = examFindKeyRow_(examId);
    if (!keyRow) {
      return examJsonOut_({ ok: true, answerKey: null });
    }
    return examJsonOut_({
      ok: true,
      answerKey: {
        examId: examId,
        createdBy: String(keyRow.createdBy || ''),
        answers: examSafeJsonParse_(keyRow.answersJson, []),
        explanations: examSafeJsonParse_(keyRow.explanationsJson, []),
      },
    });
  }

  if (action === 'getExamSubmission') {
    var subExamId = String(params.examId || '').trim();
    var submissionId = String(params.submissionId || '').trim();
    if (!examValidateId_(subExamId) || !examValidateId_(submissionId)) {
      return examJsonOut_({ ok: false, error: 'Invalid parameters' });
    }
    var subRows = examReadRows_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS);
    for (var s = 0; s < subRows.length; s++) {
      if (
        String(subRows[s].examId) === subExamId &&
        String(subRows[s].id) === submissionId
      ) {
        return examJsonOut_({ ok: true, submission: examFormatSubmission_(subRows[s]) });
      }
    }
    return examJsonOut_({ ok: true, submission: null });
  }

  if (action === 'listExamSubmissions') {
    if (!isAdmin) {
      return examJsonOut_({ ok: false, error: 'Admin login required.' });
    }
    var targetExamId = String(params.examId || '').trim();
    if (!examValidateId_(targetExamId)) {
      return examJsonOut_({ ok: false, error: 'Invalid examId' });
    }
    var allSubs = examReadRows_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS);
    var out = [];
    for (var i = 0; i < allSubs.length; i++) {
      if (String(allSubs[i].examId) === targetExamId) {
        out.push(examFormatSubmission_(allSubs[i]));
      }
    }
    return examJsonOut_({ ok: true, submissions: out });
  }

  return examJsonOut_({ ok: false, error: 'Unknown exam GET action: ' + action });
}

function handleExamPost_(action, body, currentUser) {
  var isAdmin = Boolean(currentUser);

  if (action === 'getExamSubmissionsBatch') {
    var items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
    if (items.length === 0) return examJsonOut_({ ok: true, submissions: [] });
    var wanted = {};
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item && examValidateId_(item.examId) && examValidateId_(item.submissionId)) {
        wanted[item.examId + '::' + item.submissionId] = true;
      }
    }
    var allSubs = examReadRows_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS);
    var matched = [];
    for (var j = 0; j < allSubs.length; j++) {
      var k = String(allSubs[j].examId) + '::' + String(allSubs[j].id);
      if (wanted[k]) matched.push(examFormatSubmission_(allSubs[j]));
    }
    return examJsonOut_({ ok: true, submissions: matched });
  }

  if (action === 'submitExam') {
    var examId = String(body.examId || '').trim();
    var submissionId = String(body.submissionId || '').trim();
    var studentUid = String(body.studentUid || '').trim();
    var studentName = String(body.studentName || '').trim().slice(0, 120);
    var studentClass = String(body.studentClass || '').trim().slice(0, 60);
    var studentRoll = String(body.studentRoll || '').trim().slice(0, 40);
    var durationUsedSeconds = Math.max(
      0,
      Math.min(86400, Math.round(Number(body.durationUsedSeconds) || 0))
    );

    if (!examValidateId_(examId) || !examValidateId_(submissionId)) {
      return examJsonOut_({ ok: false, error: 'Invalid exam or submission ID.' });
    }
    if (!studentName || !studentClass || !studentRoll) {
      return examJsonOut_({ ok: false, error: 'Student Name, Class, and Roll are required.' });
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var examRow = examFindExamRow_(examId);
      if (!examRow) {
        return examJsonOut_({ ok: false, error: 'Exam not found.' });
      }
      var exam = examFormatExam_(examRow);
      if (exam.status !== 'published') {
        return examJsonOut_({ ok: false, error: 'This exam is not open for submissions.' });
      }

      var rawAnswers = Array.isArray(body.answers) ? body.answers : [];
      var sanitizedAnswers = [];
      for (var q = 0; q < exam.questions.length; q++) {
        var val = Number(rawAnswers[q]);
        sanitizedAnswers.push(val >= 0 && val < 6 && Math.floor(val) === val ? val : -1);
      }

      var now = Date.now();
      var status = 'submitted';
      var scoreVal = '';
      var correctVal = '';
      var responseKey = null;

      if (exam.resultPublished) {
        var keyRow = examFindKeyRow_(examId);
        if (keyRow) {
          var keyAnswers = examSafeJsonParse_(keyRow.answersJson, []);
          var keyExps = examSafeJsonParse_(keyRow.explanationsJson, []);
          var graded = examGradeAnswers_(
            exam.questions.length,
            sanitizedAnswers,
            keyAnswers,
            exam.marksPerQuestion
          );
          status = 'graded';
          scoreVal = graded.score;
          correctVal = graded.correctCount;
          responseKey = {
            examId: examId,
            createdBy: String(keyRow.createdBy || ''),
            answers: keyAnswers,
            explanations: keyExps,
          };
        }
      }

      examUpsertRow_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS, 'id', submissionId, {
        id: submissionId,
        examId: examId,
        studentUid: studentUid || submissionId,
        studentName: studentName,
        studentClass: studentClass,
        studentRoll: studentRoll,
        answersJson: JSON.stringify(sanitizedAnswers),
        durationUsedSeconds: durationUsedSeconds,
        maxMarks: exam.totalMarks,
        status: status,
        score: scoreVal,
        correctCount: correctVal,
        createdAtMs: now,
        updatedAtMs: now,
      });

      var submissionOut = {
        id: submissionId,
        examId: examId,
        studentUid: studentUid || submissionId,
        studentName: studentName,
        studentClass: studentClass,
        studentRoll: studentRoll,
        answers: sanitizedAnswers,
        durationUsedSeconds: durationUsedSeconds,
        maxMarks: exam.totalMarks,
        status: status,
        createdAtMs: now,
      };
      if (status === 'graded') {
        submissionOut.score = Number(scoreVal);
        submissionOut.correctCount = Number(correctVal);
      }

      return examJsonOut_({
        ok: true,
        submission: submissionOut,
        answerKey: responseKey,
      });
    } finally {
      lock.releaseLock();
    }
  }

  if (!isAdmin) {
    return examJsonOut_({ ok: false, error: 'Admin login required.' });
  }

  var adminId = String((currentUser && (currentUser.id || currentUser.phone || currentUser.name)) || 'admin');

  if (action === 'saveExamFolder') {
    var folderId = String(body.folderId || body.newFolderId || '').trim();
    var name = String(body.name || '').trim().slice(0, 120);
    if (!examValidateId_(folderId) || !name) {
      return examJsonOut_({ ok: false, error: 'Valid folder ID and name are required.' });
    }
    var lockFolder = LockService.getScriptLock();
    lockFolder.waitLock(15000);
    try {
      var nowFld = Date.now();
      var existingFolders = examReadRows_(EXAM_SHEET_NAMES.FOLDERS, FOLDER_HEADERS);
      var existingCreated = nowFld;
      var existingCreator = adminId;
      for (var fi = 0; fi < existingFolders.length; fi++) {
        if (String(existingFolders[fi].id) === folderId) {
          existingCreated = Number(existingFolders[fi].createdAtMs || nowFld);
          existingCreator = String(existingFolders[fi].createdBy || adminId);
          break;
        }
      }
      examUpsertRow_(EXAM_SHEET_NAMES.FOLDERS, FOLDER_HEADERS, 'id', folderId, {
        id: folderId,
        name: name,
        parentId: String(body.parentId || '').trim(),
        description: String(body.description || '').trim().slice(0, 300),
        status: body.status === 'hidden' ? 'hidden' : 'active',
        createdBy: existingCreator,
        createdAtMs: existingCreated,
        updatedAtMs: nowFld,
      });
      return examJsonOut_({ ok: true, folderId: folderId });
    } finally {
      lockFolder.releaseLock();
    }
  }

  if (action === 'deleteExamFolder') {
    var delFldId = String(body.folderId || '').trim();
    if (!examValidateId_(delFldId)) {
      return examJsonOut_({ ok: false, error: 'Invalid folderId' });
    }
    var lockDelFld = LockService.getScriptLock();
    lockDelFld.waitLock(15000);
    try {
      examDeleteRowsByCol_(EXAM_SHEET_NAMES.FOLDERS, FOLDER_HEADERS, 'id', delFldId);
      return examJsonOut_({ ok: true });
    } finally {
      lockDelFld.releaseLock();
    }
  }

  if (action === 'uploadExamImage') {
    var dataUrl = String(body.dataUrl || '').trim();
    var match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return examJsonOut_({ ok: false, error: 'Invalid image format.' });
    }
    var mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    var ext = mimeType.split('/')[1] || 'jpg';
    var bytes = Utilities.base64Decode(match[2]);
    if (bytes.length > 5 * 1024 * 1024) {
      return examJsonOut_({ ok: false, error: 'Image size exceeds 5MB limit.' });
    }

    var props = PropertiesService.getScriptProperties();
    var folderId = props.getProperty('EXAM_IMAGES_FOLDER_ID');
    var folder = null;
    if (folderId) {
      try {
        folder = DriveApp.getFolderById(folderId);
      } catch (e) {
        folder = null;
      }
    }
    if (!folder) {
      var existing = DriveApp.getFoldersByName('RDS_Exam_Images');
      folder = existing.hasNext() ? existing.next() : DriveApp.createFolder('RDS_Exam_Images');
      props.setProperty('EXAM_IMAGES_FOLDER_ID', folder.getId());
    }

    var safeExamId = String(body.examId || 'exam').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'exam';
    var safeQId = String(body.questionId || 'q').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'q';
    var fileName = safeExamId + '_' + safeQId + '_' + Date.now() + '.' + ext;
    var blob = Utilities.newBlob(bytes, mimeType, fileName);
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    var hostedUrl = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1200';
    return examJsonOut_({ ok: true, fileId: file.getId(), imageUrl: hostedUrl });
  }

  if (action === 'saveExam') {
    var saveExamId = String(body.examId || body.newExamId || '').trim();
    var title = String(body.title || '').trim().slice(0, 200);
    var subject = String(body.subject || '').trim().slice(0, 120);
    var rawQs = Array.isArray(body.questions) ? body.questions.slice(0, 200) : [];
    if (!examValidateId_(saveExamId) || !title || !subject || rawQs.length === 0) {
      return examJsonOut_({ ok: false, error: 'Title, subject, and at least 1 question are required.' });
    }

    var publicQs = [];
    var answersArr = [];
    var explanationsArr = [];
    for (var qi = 0; qi < rawQs.length; qi++) {
      var qItem = rawQs[qi];
      if (!qItem || !qItem.text) continue;
      var opts = Array.isArray(qItem.options)
        ? qItem.options
            .map(function (o) {
              return String(o || '').trim().slice(0, 500);
            })
            .filter(Boolean)
            .slice(0, 6)
        : [];
      if (opts.length < 2) continue;
      var cIdx = Number(qItem.correctIndex);
      if (Math.floor(cIdx) !== cIdx || cIdx < 0 || cIdx >= opts.length) cIdx = 0;

      var qObjToSave = {
        id: String(qItem.id || 'q_' + (publicQs.length + 1)).slice(0, 64),
        text: String(qItem.text).trim().slice(0, 2000),
        options: opts,
      };
      var cleanImgUrl = examSanitizeImageUrl_(qItem.imageUrl);
      if (cleanImgUrl) {
        qObjToSave.imageUrl = cleanImgUrl;
      }
      publicQs.push(qObjToSave);
      answersArr.push(cIdx);
      explanationsArr.push(String(qItem.explanation || '').trim().slice(0, 500));
    }

    if (publicQs.length === 0) {
      return examJsonOut_({ ok: false, error: 'At least 1 valid MCQ question is required.' });
    }

    var durationMinutes = Math.min(600, Math.max(1, Math.round(Number(body.durationMinutes) || 15)));
    var marksPerQuestion = Math.min(100, Math.max(0.25, Number(body.marksPerQuestion) || 1));
    var totalMarks = Math.round(publicQs.length * marksPerQuestion * 100) / 100;
    var resultMode = body.resultMode === 'delayed' ? 'delayed' : 'immediate';
    var examStatus = body.status === 'draft' || body.status === 'closed' ? body.status : 'published';

    var qJsonFull = JSON.stringify(publicQs);
    var qJsonPart1 = qJsonFull.slice(0, 45000);
    var qJsonPart2 = qJsonFull.slice(45000, 90000);
    var qJsonPart3 = qJsonFull.slice(90000, 135000);

    var lockSave = LockService.getScriptLock();
    lockSave.waitLock(15000);
    try {
      var nowEx = Date.now();
      var prevRow = examFindExamRow_(saveExamId);
      var createdMs = prevRow ? Number(prevRow.createdAtMs || nowEx) : nowEx;
      var createdBy = prevRow ? String(prevRow.createdBy || adminId) : adminId;
      var wasAlreadyPublished =
        prevRow &&
        String(prevRow.resultMode || '') === 'delayed' &&
        (String(prevRow.resultPublished) === 'true' || prevRow.resultPublished === true);
      var resultPublished = resultMode === 'immediate' || wasAlreadyPublished;

      examUpsertRow_(EXAM_SHEET_NAMES.EXAMS, EXAM_HEADERS, 'id', saveExamId, {
        id: saveExamId,
        title: title,
        subject: subject,
        folderId: String(body.folderId || '').trim(),
        isSpecial: body.isSpecial ? 'true' : 'false',
        sourceExamIdsJson: JSON.stringify(
          Array.isArray(body.sourceExamIds) ? body.sourceExamIds.slice(0, 50) : []
        ),
        description: String(body.description || '').trim().slice(0, 1000),
        durationMinutes: durationMinutes,
        marksPerQuestion: marksPerQuestion,
        totalMarks: totalMarks,
        questionCount: publicQs.length,
        resultMode: resultMode,
        resultPublished: resultPublished ? 'true' : 'false',
        status: examStatus,
        questionsJson: qJsonPart1,
        questionsJsonExtra: qJsonPart2,
        questionsJsonExtra2: qJsonPart3,
        createdBy: createdBy,
        createdAtMs: createdMs,
        updatedAtMs: nowEx,
      });

      examUpsertRow_(EXAM_SHEET_NAMES.KEYS, KEY_HEADERS, 'examId', saveExamId, {
        examId: saveExamId,
        createdBy: createdBy,
        answersJson: JSON.stringify(answersArr),
        explanationsJson: JSON.stringify(explanationsArr),
        createdAtMs: createdMs,
        updatedAtMs: nowEx,
      });

      return examJsonOut_({ ok: true, examId: saveExamId, supportsQuestionImages: true });
    } finally {
      lockSave.releaseLock();
    }
  }

  if (action === 'deleteExam') {
    var delExamId = String(body.examId || '').trim();
    if (!examValidateId_(delExamId)) {
      return examJsonOut_({ ok: false, error: 'Invalid examId' });
    }
    var lockDelEx = LockService.getScriptLock();
    lockDelEx.waitLock(15000);
    try {
      examDeleteRowsByCol_(EXAM_SHEET_NAMES.EXAMS, EXAM_HEADERS, 'id', delExamId);
      examDeleteRowsByCol_(EXAM_SHEET_NAMES.KEYS, KEY_HEADERS, 'examId', delExamId);
      examDeleteRowsByCol_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS, 'examId', delExamId);
      return examJsonOut_({ ok: true });
    } finally {
      lockDelEx.releaseLock();
    }
  }

  if (action === 'publishExamResults') {
    var pubExamId = String(body.examId || '').trim();
    if (!examValidateId_(pubExamId)) {
      return examJsonOut_({ ok: false, error: 'Invalid examId' });
    }
    var lockPub = LockService.getScriptLock();
    lockPub.waitLock(20000);
    try {
      var pubExamRow = examFindExamRow_(pubExamId);
      if (!pubExamRow) {
        return examJsonOut_({ ok: false, error: 'Exam not found' });
      }
      var pubExam = examFormatExam_(pubExamRow);
      var pubKeyRow = examFindKeyRow_(pubExamId);
      if (!pubKeyRow) {
        return examJsonOut_({ ok: false, error: 'Answer key missing for this exam.' });
      }
      var pubKeyAnswers = examSafeJsonParse_(pubKeyRow.answersJson, []);

      var allSubRows = examReadRows_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS);
      var gradedCount = 0;
      var nowPub = Date.now();
      for (var si = 0; si < allSubRows.length; si++) {
        var subRow = allSubRows[si];
        if (String(subRow.examId) !== pubExamId) continue;
        var chosen = examSafeJsonParse_(subRow.answersJson, []);
        var g = examGradeAnswers_(
          pubExam.questions.length,
          chosen,
          pubKeyAnswers,
          pubExam.marksPerQuestion
        );
        examUpsertRow_(EXAM_SHEET_NAMES.SUBMISSIONS, SUB_HEADERS, 'id', String(subRow.id), {
          status: 'graded',
          score: g.score,
          correctCount: g.correctCount,
          updatedAtMs: nowPub,
        });
        gradedCount++;
      }

      examUpsertRow_(EXAM_SHEET_NAMES.EXAMS, EXAM_HEADERS, 'id', pubExamId, {
        resultPublished: 'true',
        updatedAtMs: nowPub,
      });

      return examJsonOut_({ ok: true, gradedCount: gradedCount });
    } finally {
      lockPub.releaseLock();
    }
  }

  return examJsonOut_({ ok: false, error: 'Unknown exam POST action: ' + action });
}
