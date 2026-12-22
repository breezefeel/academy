/**
 * 기존 전문가과정 Apps Script에 붙이는 최소 스니펫.
 * 이 파일은 웹앱이 아니며, 저장소 밖 Apps Script 프로젝트에 복사해 사용합니다.
 *
 * 원칙:
 * - 기존 열 순서와 기존 append 로직은 그대로 둡니다.
 * - UTM 값은 헤더 이름으로 찾아 기록합니다. 열이 없으면 맨 끝에만 추가합니다.
 * - 방문 로그는 별도 탭 '유입방문'에만 쌓습니다.
 */

var ACADEMY_UTM_HEADERS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'utm_summary',
  'landing_page',
  'referrer',
  'first_utm_source',
  'first_utm_medium',
  'first_utm_campaign',
  'first_utm_content',
  'first_utm_term',
  'last_utm_source',
  'last_utm_medium',
  'last_utm_campaign',
  'last_utm_content',
  'last_utm_term'
];

function academyHeaderMap_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var name = String(headers[i] || '').trim();
    if (name) map[name] = i + 1;
  }
  return map;
}

function academyEnsureHeaders_(sheet, names) {
  var map = academyHeaderMap_(sheet);
  var lastCol = sheet.getLastColumn();
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    if (map[name]) continue;
    lastCol += 1;
    sheet.getRange(1, lastCol).setValue(name);
    map[name] = lastCol;
  }
  return map;
}

function academyWriteNamedFields_(sheet, row, data, names) {
  if (!sheet || !row || !data) return;
  var map = academyEnsureHeaders_(sheet, names);
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var col = map[name];
    if (!col) continue;
    var value = data[name];
    sheet.getRange(row, col).setValue(value == null ? '' : value);
  }
}

/**
 * submitAcademyApply에서 기존 행을 추가한 직후 호출하세요.
 * 예:
 *   var row = sheet.getLastRow();
 *   academyWriteUtmFields_(sheet, row, data);
 */
function academyWriteUtmFields_(sheet, row, data) {
  academyWriteNamedFields_(sheet, row, data || {}, ACADEMY_UTM_HEADERS);
}

/**
 * doPost(e)에서 action === 'logAcademyVisit' 일 때 호출하세요.
 * 개인정보 없이 방문 유입만 '유입방문' 탭에 남깁니다.
 */
function academyLogVisit_(data) {
  var ss = SpreadsheetApp.openById(CONFIG.SHEET_ID); // 기존 CONFIG.SHEET_ID를 그대로 사용
  var sheet = ss.getSheetByName('유입방문');
  if (!sheet) sheet = ss.insertSheet('유입방문');
  var headers = ['submittedAt', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_summary', 'landing_page', 'referrer', 'page', 'hash'];
  academyEnsureHeaders_(sheet, headers);
  var row = sheet.getLastRow() + 1;
  academyWriteNamedFields_(sheet, row, data || {}, headers);
  return { ok: true, result: 'success' };
}
