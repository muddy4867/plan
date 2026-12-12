// 간편기록 → 구글 시트 보내기 (출결 · 복무)
// 간편기록에서 저장한 기록을 아래 두 시트의 맨 아래에 한 줄씩 추가합니다.
// 이미 있는 줄은 고치거나 지우지 않고, 같은 기록은 두 번 넣지 않습니다.

var KEY = '여기에-암호';                                       // 간편기록에 넣을 암호 (바꾸면 앱에도 같은 암호를 넣으세요)
var ATT_ID = '1-XniGmYkf9y92RYKMHp4P3D9hOCXIKk2jDmI2SOaR88';  // 2026년 6학년 1반 출결관리
var DUTY_ID = '1NyzsTZOnqWkRXyR2GrkSI48gPabltlnUiEyuaoZZrb8'; // 2026 교사 복무관리

function doGet() {
  return ContentService.createTextOutput('간편기록 시트 연결 주소입니다. 간편기록 출결·복무 탭의 「시트 보내기」를 눌러 이 주소를 넣어 주세요.');
}

function doPost(e) {
  var out = { ok: false };
  try {
    var b = JSON.parse(e.postData.contents);
    if (b.key !== KEY) return json({ ok: false, error: 'key' });
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      out.missing = (b.att && b.att.length) ? addAtt(b.att) : [];
      if (b.duty && b.duty.length) addDuty(b.duty);
      out.ok = true;
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    out.error = String(err);
  }
  return json(out);
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// A열에 값이 있는 마지막 줄 (체크박스 칸 때문에 getLastRow 대신 A열만 봅니다)
function lastRow(sh) {
  var v = sh.getRange(1, 1, sh.getMaxRows(), 1).getValues();
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]).trim() !== '') return i + 1;
  return 1;
}

// 시트에 시간대가 비어 있으면 한국 시간으로
function zone(ss) {
  var tz = ss.getSpreadsheetTimeZone();
  return (typeof tz === 'string' && tz) ? tz : 'Asia/Seoul';
}

function ymd(v, tz) {
  return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v).trim();
}

function toDate(s) {
  var p = String(s).split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]);
}

function room(sh, row) {
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows());
}

// 출결: 「출결기록」에 추가 (날짜 · 번호 또는 학생 이름 · 출결 구분 · 결석신고서 · 비고)
// B열 제목에 「번호」가 있으면 번호를, 아니면 「명렬」에서 찾은 이름을 넣습니다
function addAtt(list) {
  var ss = SpreadsheetApp.openById(ATT_ID);
  var tz = zone(ss);
  var sh = ss.getSheetByName('출결기록');
  var roster = ss.getSheetByName('명렬');
  var map = {};
  if (roster && roster.getLastRow() >= 2) {
    roster.getRange(2, 1, roster.getLastRow() - 1, 2).getValues().forEach(function (r) {
      if (String(r[0]).trim() !== '' && String(r[1]).trim() !== '') map[String(r[0]).trim()] = String(r[1]).trim();
    });
  }
  var byNo = String(sh.getRange(1, 2).getValue()).indexOf('번호') >= 0;
  var last = lastRow(sh);
  var have = {};
  if (last >= 2) {
    sh.getRange(2, 1, last - 1, 3).getValues().forEach(function (r) {
      have[ymd(r[0], tz) + '|' + String(r[1]).trim() + '|' + String(r[2]).trim()] = true;
    });
  }
  var missing = [];
  list.forEach(function (x) {
    var no = String(x.who || '').replace(/번$/, '').trim();
    var name = byNo ? (/^\d+$/.test(no) ? Number(no) : no) : (map[no] || String(x.who || ''));
    if (!byNo && !map[no]) missing.push(x.who);
    var k = x.date + '|' + name + '|' + x.kind;
    if (have[k]) return;
    have[k] = true;
    last++;
    room(sh, last);
    sh.getRange(last, 1, 1, 3).setValues([[toDate(x.date), name, x.kind]]);
    sh.getRange(last, 1).setNumberFormat('yyyy-mm-dd');
    sh.getRange(last, 6).setValue(!!x.doc);
    sh.getRange(last, 7).setValue(x.memo || '');
  });
  return missing;
}

// 복무: 「시트1」에 추가 (ID · 구분 · 시작일 · 종료일 · 일수/시간 · 사유/행선지 · 나이스 상신 · 등록일시)
function addDuty(list) {
  var ss = SpreadsheetApp.openById(DUTY_ID);
  var tz = zone(ss);
  var sh = ss.getSheetByName('시트1') || ss.getSheets()[0];
  var last = lastRow(sh);
  var have = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) { have[String(r[0]).trim()] = true; });
  var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  list.forEach(function (x) {
    if (have[x.id]) return;
    have[x.id] = true;
    last++;
    room(sh, last);
    sh.getRange(last, 1, 1, 8).setValues([[x.id, x.type, x.date, x.date, '', x.what || '', x.nice ? '완료' : '미상신', today]]);
  });
}
