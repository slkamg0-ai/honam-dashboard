/**
 * HN28 현장사진 앱 — 사진 받는 곳 (Google Apps Script 웹 앱)
 *
 * 하는 일: 현장사진 앱(폰)이 보낸 사진을 내 드라이브
 *   Work/호남고속선/08_현장사진·드론/현장사진_업로드  폴더에 저장하고
 *   한 단계 위(08_현장사진·드론) 「_현장사진_전송기록」 시트에 한 줄씩 남긴다.
 *   (맥미니 photo_sort.sh 가 이 폴더를 30분마다 개소별로 분류한다)
 *
 * 처음 한 번만:
 *   1) 배포 → 새 배포 → 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 → 배포 (권한 허용)
 *   2) 위 함수 목록에서 「setup」을 고르고 ▶실행
 *   3) 「실행 로그」에 나온 직원용 연결 주소를 폰에서 한 번 열면 끝 (카톡으로 직원에게 보내도 됨)
 */

const PHOTO_VERSION = 'p1.2';
const UPLOAD_PATH = ['Work', '호남고속선', '08_현장사진·드론', '현장사진_업로드'];
const LOG_NAME = '_현장사진_전송기록';
const APP_URL = 'https://slkamg0-ai.github.io/honam-dashboard/photo/';
const MAX_BYTES = 20 * 1024 * 1024;

// ── 처음 한 번 실행: 폴더·기록 시트·접속 열쇠를 만든다 ──
function setup() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('PHOTO_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    props.setProperty('PHOTO_KEY', key);
  }
  const folder = uploadFolder_();
  logSheet_(folder);
  Logger.log('업로드 폴더: ' + folder.getUrl());
  let api = '';
  try { api = ScriptApp.getService().getUrl() || ''; } catch (e) { }
  if (!/\/exec$/.test(api)) {
    Logger.log('웹 앱 주소를 자동으로 못 읽었습니다. 배포 → 배포 관리에서 「웹 앱 URL」(…/exec)을 복사해 아래 주소 끝에 붙이세요.');
    Logger.log(APP_URL + '#k=' + key + '&api=');
    return;
  }
  Logger.log('직원용 연결 주소(이 주소를 폰에서 한 번 열면 연결 끝):');
  Logger.log(APP_URL + '#k=' + key + '&api=' + encodeURIComponent(api));
}

// 열쇠를 바꾸고 싶을 때(주소가 밖으로 샌 경우) 실행
function resetKey() {
  PropertiesService.getScriptProperties().deleteProperty('PHOTO_KEY');
  setup();
}

function doGet(e) {
  return json_({ ok: true, app: 'HN28 현장사진', version: PHOTO_VERSION, now: new Date().toISOString() });
}

// 화면은 사전 요청(CORS preflight)을 피하려고 text/plain 으로 JSON 을 보낸다.
function doPost(e) {
  let req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return json_({ ok: false, error: 'BAD_JSON', message: '요청 형식이 맞지 않습니다.' }); }
  try {
    const key = PropertiesService.getScriptProperties().getProperty('PHOTO_KEY');
    if (!key || String(req.key || '') !== key) {
      return json_({ ok: false, error: 'BAD_KEY', message: '연결 열쇠가 맞지 않습니다. 소장님께 새 연결 주소를 받아 주세요.' });
    }
    if (req.action === 'ping') return json_({ ok: true, version: PHOTO_VERSION });
    if (req.action === 'upload') return json_(upload_(req));
    return json_({ ok: false, error: 'BAD_ACTION', message: '알 수 없는 요청입니다.' });
  } catch (err) {
    return json_({ ok: false, error: 'SERVER', message: String(err && err.message || err) });
  }
}

function upload_(req) {
  const m = req.meta || {};
  const name = safeName_(req.name || ('사진_' + Date.now() + '.jpg'));
  const bytes = Utilities.base64Decode(String(req.b64 || ''));
  if (!bytes.length) return { ok: false, error: 'EMPTY', message: '사진 내용이 비어 있습니다.' };
  if (bytes.length > MAX_BYTES) return { ok: false, error: 'TOO_BIG', message: '사진이 너무 큽니다(20MB 초과).' };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const folder = uploadFolder_();
    // 같은 사진을 두 번 보낸 경우(응답을 못 받고 재전송) 새로 만들지 않는다
    const cache = CacheService.getScriptCache(), ck = m.uid ? 'uid_' + String(m.uid).slice(0, 60) : '';
    const seen = ck ? cache.get(ck) : null;
    if (seen) { const o = JSON.parse(seen); o.dup = true; o.ok = true; return o; }
    const blob = Utilities.newBlob(bytes, 'image/jpeg', name);
    const f = folder.createFile(blob);
    const desc = [m.site || '개소미상', m.cat || '', m.memo || '',
      '위도 ' + m.lat + ', 경도 ' + m.lon + ' (±' + m.acc + 'm)', m.shotAt || '', m.by || ''].filter(String).join(' | ');
    f.setDescription(desc);
    // 기록 시트에 못 써도 사진 저장은 성공으로 본다
    try {
      const sh = logSheet_(folder);
      sh.appendRow([new Date(), m.shotAt || '', m.site || '', m.siteName || '', m.dist === '' || m.dist == null ? '' : m.dist,
        m.cat || '', m.memo || '', m.lat, m.lon, m.acc, m.locSrc || '', m.by || '', name, f.getUrl()]);
    } catch (e) { console.warn('기록 시트 실패: ' + e); }
    const out = { ok: true, id: f.getId(), url: f.getUrl(), name: name };
    if (ck) cache.put(ck, JSON.stringify(out), 21600);
    return out;
  } finally {
    lock.releaseLock();
  }
}

function uploadFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('UPLOAD_FOLDER');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  let cur = DriveApp.getRootFolder();
  UPLOAD_PATH.forEach(function (n) {
    const it = cur.getFoldersByName(n);
    cur = it.hasNext() ? it.next() : cur.createFolder(n);
  });
  props.setProperty('UPLOAD_FOLDER', cur.getId());
  return cur;
}

function logSheet_(folder) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('LOG_SHEET');
  if (id) { try { return SpreadsheetApp.openById(id).getSheets()[0]; } catch (e) { } }
  const ss = SpreadsheetApp.create(LOG_NAME);
  DriveApp.getFileById(ss.getId()).moveTo(folder.getParents().hasNext() ? folder.getParents().next() : folder);
  const sh = ss.getSheets()[0];
  sh.setName('전송기록');
  sh.appendRow(['받은시각', '촬영시각', '개소', '위치', '개소까지m', '구분', '메모', '위도', '경도', '정확도m', '위치출처', '촬영자', '파일명', '링크']);
  sh.setFrozenRows(1);
  props.setProperty('LOG_SHEET', ss.getId());
  return sh;
}

function safeName_(s) {
  return String(s).replace(/[\\\/:*?"<>|\n\r]/g, '_').slice(0, 120);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
