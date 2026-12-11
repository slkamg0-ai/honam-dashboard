/**
 * HN28 현장 ERP v2 — 서버 (Apps Script)  1단계 로그인·직원 관리 / 2단계 경비 입력·결재·문서번호·영수증 / 3단계 월 마감·누락분 / 4단계 작업일보
 *  v2.47: 「현장사진 앱」 — 로그인한 직원에게 현장사진 앱 연결 주소를 내준다(photoLink). 주소 등록·변경은 현장소장만(savePhotoLink, 스크립트 속성 PHOTO_LINK)
 *  v2.46: 속도 — 한 요청 안에서 DB 스프레드시트·시트를 한 번만 열고 다시 씀(getDb_·ensureSheet_ 기억). 동작·시트 구조는 그대로
 *  v2.43: 경비 「전결」(일괄승인) — 1만원 미만 경비는 결재함에서 여러 건을 한 번에 검토완료·승인 처리(bulkApproveExpenses). 금액 기준(EXP_JEOLGYEOL_LIMIT)은 서버가 다시 확인하고, 자기 경비·소장전결 등 기존 권한 규칙은 그대로 지킨다
 *  v2.42: 「차량운행일지」 — 업무용 개인차량 주유비 지원 기록(listMileage/saveMileage/deleteMileage), 단가 설정(리터당단가÷기준연비, 현장소장만 saveMileCfg), 월마감(closeMileMonth/reopenMileMonth·mileMonthSummary). 시트 '차량운행'·'차량단가설정'·'차량마감' 새로 추가(기존 시트는 그대로)
 *  v2.40: 한글 공문 양식의 발신 명의를 다시 「대표이사 박해림」으로(현장소장 지시 2026-11-27) — 양식 v4(v3에서 발신 명의만 바꾼 것)로 교체
 *  v2.39: 한글 공문 양식을 현장소장이 확정한 최종 양식(v3, 호남-공문-2026-102를 바탕으로 내용만 비운 것)으로 바꿈 — 발신 명의·「귀 단」 문구가 양식에 들어 있어 DOCNO_FIXED는 비움
 *  v2.38: 공문 번호 받기에 붙임(첨부 자료 제목) 칸 — 받은 한글 공문의 붙임 줄에 제목이 적힌다(setDocNoAttach로 나중에 고침). 홈 「업무 메뉴」를 맨 위로
 *  v2.37: 한글 공문 양식의 맨 아래 발신 명의를 「대표이사 박해림」에서 「현장대리인 임석인」으로 바꿔 넣는다(DOCNO_FIXED — 양식 파일은 그대로 둔다)
 *  v2.36: 공문 번호를 받으면 번호·시행일자·수신·제목이 들어간 한글(hwpx) 대외 공문 양식을 내려받는다(docNoTemplate — 양식은 드라이브에서 읽어 로그인한 직원에게만 보냄, 글자 넣기는 화면 hwpx.js)
 *  v2.35: 「공문 번호 받기」 — 한글로 따로 쓰는 대외 공문의 번호만 순서대로 발급(takeDocNo), CPMS 번호·발송일 기록(sentDocNo), 공문 대장(listDocNo). 문서 시트 맨 뒤 「번호만발급」「CPMS번호」「발송일」 열
 *  v2.34: 「작업계획·일정」 — 주간계획 시트를 그대로 쓰는 계획 화면(listPlan), 여러 줄 한 번에·고치기·갑자기 생긴 일정(「긴급」 열). 소장 작업일지는 메뉴에서 뺌(자료·서버 기능은 그대로)
 *  v2.33: 기준 자료 — 제출서류 기한 알림(대시보드)·개소별 내역/수량/도면 쪽 조회·공종/품셈 검색·설계변경 이력·내역·수량 확인·안전보건대장 이행 확인. 기준 시트는 읽기만, 입력 칸만 쓴다
 *  v2.32: 경비 빠른 입력 — 영수증만 올리기(quickReceipt)·사진 따로 올리기(addReceipt)·거래처 기억(expHints)·내 초안(listExpenses drafts). 경비 시트 맨 뒤에 「자동입력」「자동메모」 열 추가
 *  v2.28: 작업일보 출력(opsReport) — 감리단 보고 양식 PDF, 일일·기간·월간
 *  v2.31: v2.30 출력본(갑지+본문+붙임 PDF 병합) 기능 삭제 — 현장소장 지시(잘 작동하지 않음)
 *  v2.29: 확정 문서 「다시 작성(개정)」(reviseDoc) — 같은 번호로 작성중으로 되돌리고 이전 확정본·갑지·봉인·첨부는 _구버전 폴더와 개정 이력에 남긴다
 *
 * 화면(GitHub Pages)이 보낸 요청에 JSON으로 답한다. 데이터는 구글 시트(HN28_ERP_DB)에만 둔다.
 *  - 모든 요청은 POST(text/plain, JSON 본문). GET 은 ping 만 허용한다(주소창에 PIN 이 남지 않게).
 *  - PIN 은 해시로만 저장한다. 5회 연속 실패하면 15분 잠긴다.
 *  - 로그인하지 않으면 아무 데이터도 주지 않는다. 권한은 서버에서 확인한다.
 *
 * 처음 한 번: 함수 선택에서 setup 을 실행 → 실행 로그에 직원별 임시 PIN 이 나온다.
 * 배포: 배포 > 배포 관리 > (기존 배포) 수정 > 새 버전  (주소는 그대로 유지된다)
 */

const DB_NAME = 'HN28_ERP_DB';
const SHEET_USERS = '직원';
const SHEET_AUDIT = '감사로그';
const USER_HEADERS = ['로그인ID', '이름', '역할', 'PIN해시', '솔트', '사용', '임시PIN', '실패횟수', '잠금해제', '수정일시', '직책', '담당업무'];
const COL = { id: 0, name: 1, role: 2, hash: 3, salt: 4, active: 5, temp: 6, fails: 7, lockUntil: 8, updated: 9, title: 10, duty: 11 };
const ROLES = ['현장소장', '공무', '공사'];
const MANAGER_ROLE = '현장소장';
const DUTY_MAX = 5; // 한 사람이 맡는 담당업무 수(맨 앞이 주담당)
const SHEET_EXP = '경비';
const SHEET_SEQ = '번호';
const SHEET_CLOSE = '마감';
const SHEET_OPS = '작업일보';
const SHEET_HQ = '본사제출';
const SESSION_TTL_SEC = 21600; // 6시간 (CacheService 최대)
const MAX_FAILS = 5;
const LOCK_MIN = 15;
const INITIAL_STAFF = [
  { id: '임석인', name: '임석인', role: '현장소장' },
  { id: '강종민', name: '강종민', role: '공무' },
  { id: '곽호진', name: '곽호진', role: '공사' },
  { id: '박진우', name: '박진우', role: '공사' }
];

// ───────────────────────────── 시작 설정 ─────────────────────────────

/** 처음 한 번(또는 직원 시트를 다시 만들 때) 직접 실행. 새로 만든 직원의 임시 PIN 을 실행 로그에 보여 준다. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PEPPER')) props.setProperty('PEPPER', Utilities.getUuid() + Utilities.getUuid());
  const ss = getDb_();
  const sh = ensureUsersSheet_(ss);
  ensureSheet_(ss, SHEET_AUDIT, ['시각', '로그인ID', '동작', '결과']);
  ensureExpSheet_(ss); ensureSheet_(ss, SHEET_SEQ, ['키', '마지막번호']); ensureCloseSheet_(ss); ensureOpsSheet_(ss); ensureHqSheet_(ss); ensureDocSheet_(ss);
  ensureMileSheet_(ss); ensureMileCfgSheet_(ss); ensureMileCloseSheet_(ss);
  receiptRoot_(); // 영수증 폴더를 만들면서 드라이브 권한 승인을 받는다
  const rows = readUsers_(sh);
  const made = [];
  INITIAL_STAFF.forEach(function (s) {
    if (rows.some(function (r) { return r[COL.id] === s.id; })) return;
    const temp = makeTempPin_();
    appendUser_(sh, s.id, s.name, s.role, temp);
    made.push(s.id + ' (' + s.role + ') 임시 PIN: ' + temp);
  });
  seedDocs_(); // 직원이 만들어진 뒤에 한 번만(기존 문서대장 품의 3건)
  Logger.log('DB: ' + ss.getUrl());
  Logger.log('영수증 폴더: ' + receiptRoot_().getUrl());
  Logger.log(made.length ? '새로 만든 직원 ' + made.length + '명\n' + made.join('\n') : '새로 만든 직원 없음(이미 모두 있음)');
}

// ───────────────────────────── 요청 처리 ─────────────────────────────

function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'ping');
  if (action === 'plan') return json_(publicPlan_());
  if (action !== 'ping') return json_({ ok: false, error: 'POST_ONLY', message: '이 요청은 POST 로만 보낼 수 있습니다.' });
  return json_(ping_());
}

// 브라우저 사전 요청(CORS preflight)을 피하려고 화면은 text/plain 으로 보낸다.
function doPost(e) {
  let req = {};
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return json_({ ok: false, error: 'BAD_JSON', message: '요청 형식이 맞지 않습니다.' }); }
  return json_(route_(req));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ping_() { return { ok: true, now: new Date().toISOString(), tz: Session.getScriptTimeZone(), version: 'v2.47' }; }

function route_(req) {
  const t0 = Date.now();
  let out;
  try {
    switch (String(req.action || '')) {
      case 'ping': out = ping_(); break;
      case 'login': out = login_(req); break;
      case 'whoami': out = whoami_(req); break;
      case 'photoLink': out = photoLink_(req); break;
      case 'savePhotoLink': out = savePhotoLink_(req); break;
      case 'logout': out = logout_(req); break;
      case 'changePin': out = changePin_(req); break;
      case 'listUsers': out = listUsers_(req); break;
      case 'saveUser': out = saveUser_(req); break;
      case 'getOrg': out = getOrg_(req); break;
      case 'saveOrg': out = saveOrg_(req); break;
      case 'getMaster': out = getMaster_(req); break;
      case 'listExpenses': out = listExpenses_(req); break;
      case 'saveExpense': out = saveExpense_(req); break;
      case 'submitExpense': out = submitExpense_(req); break;
      case 'reviewExpense': out = reviewExpense_(req); break;
      case 'approveExpense': out = approveExpense_(req); break;
      case 'bulkApproveExpenses': out = bulkApproveExpenses_(req); break;
      case 'deleteExpense': out = deleteExpense_(req); break;
      case 'getReceipt': out = getReceipt_(req); break;
      case 'quickReceipt': out = quickReceipt_(req); break;
      case 'addReceipt': out = addReceipt_(req); break;
      case 'expHints': out = expHints_(req); break;
      case 'closeMonth': out = closeMonth_(req); break;
      case 'reopenMonth': out = reopenMonth_(req); break;
      case 'hqMonth': out = hqMonth_(req); break;
      case 'listOps': out = listOps_(req); break;
      case 'saveOps': out = saveOps_(req); break;
      case 'submitOps': out = submitOps_(req); break;
      case 'confirmOps': out = confirmOps_(req); break;
      case 'deleteOps': out = deleteOps_(req); break;
      case 'opsReport': out = opsReport_(req); break;
      case 'listDocs': out = listDocs_(req); break;
      case 'saveDoc': out = saveDoc_(req); break;
      case 'submitDoc': out = submitDoc_(req); break;
      case 'reviewDoc': out = reviewDoc_(req); break;
      case 'approveDoc': out = approveDoc_(req); break;
      case 'voidDoc': out = voidDoc_(req); break;
      case 'replyDoc': out = replyDoc_(req); break;
      case 'linkDoc': out = linkDoc_(req); break;
      case 'hqDoc': out = hqDoc_(req); break;
      case 'gapjiDoc': out = gapjiDoc_(req); break;
      case 'uploadDocFile': out = uploadDocFile_(req); break;
      case 'deleteDocFile': out = deleteDocFile_(req); break;
      case 'getDocFile': out = getDocFile_(req); break;
      case 'verifyDoc': out = verifyDoc_(req); break;
      case 'reviseDoc': out = reviseDoc_(req); break;
      case 'mailPreview': out = mailPreview_(req); break;
      case 'sendHqMail': out = sendHqMail_(req); break;
      case 'dashboard': out = dashboard_(req); break;
      case 'getStamps': out = getStamps_(req); break;
      case 'getMyStamp': out = getMyStamp_(req); break;
      case 'saveMyStamp': out = saveMyStamp_(req); break;
      case 'deleteMyStamp': out = deleteMyStamp_(req); break;
      case 'listDrafts': out = listDrafts_(req); break;
      case 'importDraft': out = importDraft_(req); break;
      case 'discardDraft': out = discardDraft_(req); break;
      case 'listTasks': out = listTasks_(req); break;
      case 'saveWeek': out = saveWeek_(req); break;
      case 'delWeek': out = delWeek_(req); break;
      case 'listPlan': out = listPlan_(req); break;
      case 'listDocNo': out = listDocNo_(req); break;
      case 'takeDocNo': out = takeDocNo_(req); break;
      case 'sentDocNo': out = sentDocNo_(req); break;
      case 'docNoTemplate': out = docNoTemplate_(req); break;
      case 'setDocNoAttach': out = setDocNoAttach_(req); break;
      case 'saveTask': out = saveTask_(req); break;
      case 'doneTask': out = doneTask_(req); break;
      case 'reopenTask': out = reopenTask_(req); break;
      case 'cancelTask': out = cancelTask_(req); break;
      case 'approvalQueue': out = approvalQueue_(req); break;
      case 'doneAuto': out = doneAuto_(req); break;
      case 'listJournal': out = listJournal_(req); break;
      case 'getJournal': out = getJournal_(req); break;
      case 'saveJournal': out = saveJournal_(req); break;
      case 'deleteJournal': out = deleteJournal_(req); break;
      case 'siteInfo': out = siteInfo_(req); break;
      case 'siteDrawing': out = siteDrawing_(req); break;
      case 'refDocs': out = refDocs_(req); break;
      case 'refDocDone': out = refDocDone_(req); break;
      case 'refSite': out = refSite_(req); break;
      case 'refSearch': out = refSearch_(req); break;
      case 'chgList': out = chgList_(req); break;
      case 'chgSave': out = chgSave_(req); break;
      case 'chgStatus': out = chgStatus_(req); break;
      case 'linkList': out = linkList_(req); break;
      case 'linkConfirm': out = linkConfirm_(req); break;
      case 'hazList': out = hazList_(req); break;
      case 'hazSave': out = hazSave_(req); break;
      case 'mileCfg': out = mileCfgPublic_(req); break;
      case 'saveMileCfg': out = saveMileCfg_(req); break;
      case 'listMileage': out = listMileage_(req); break;
      case 'saveMileage': out = saveMileage_(req); break;
      case 'deleteMileage': out = deleteMileage_(req); break;
      case 'mileMonthSummary': out = mileMonthSummary_(req); break;
      case 'closeMileMonth': out = closeMileMonth_(req); break;
      case 'reopenMileMonth': out = reopenMileMonth_(req); break;
      default: out = fail_('UNKNOWN_ACTION', '알 수 없는 요청입니다.');
    }
  } catch (err) {
    out = fail_('SERVER_ERROR', '서버 오류: ' + String(err && err.message || err));
  }
  out.serverMs = Date.now() - t0;
  return out;
}

function fail_(code, message, extra) {
  const o = { ok: false, error: code, message: message };
  if (extra) for (const k in extra) o[k] = extra[k];
  return o;
}

// ───────────────────────────── 로그인 ─────────────────────────────

function login_(req) {
  const id = String(req.loginId || '').trim();
  const pin = String(req.pin || '').trim();
  if (!id || !pin) return fail_('PARAM', '로그인 ID와 PIN을 모두 입력해 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureUsersSheet_(getDb_());
    const found = findUser_(sh, id);
    const GENERIC = '로그인 ID 또는 PIN이 맞지 않습니다.';
    if (!found) { audit_(id, '로그인', '실패(없는 ID)'); return fail_('INVALID', GENERIC); }
    const r = found.row;
    if (r[COL.active] !== 'Y') { audit_(id, '로그인', '실패(중지된 계정)'); return fail_('DISABLED', '사용이 중지된 계정입니다. 현장소장에게 문의하세요.'); }
    const now = Date.now();
    const lockUntil = Number(r[COL.lockUntil]) || 0;
    if (lockUntil > now) {
      const left = Math.ceil((lockUntil - now) / 60000);
      audit_(id, '로그인', '거절(잠김)');
      return fail_('LOCKED', 'PIN을 5번 틀려 잠겼습니다. ' + left + '분 뒤에 다시 시도하거나 현장소장에게 PIN 초기화를 요청하세요.');
    }
    if (hashPin_(pin, r[COL.salt]) !== r[COL.hash]) {
      const fails = (Number(r[COL.fails]) || 0) + 1;
      if (fails >= MAX_FAILS) {
        r[COL.fails] = 0; r[COL.lockUntil] = now + LOCK_MIN * 60000;
        writeUser_(sh, found.rowNo, r);
        audit_(id, '로그인', '실패→잠금');
        return fail_('LOCKED', 'PIN을 5번 틀려 ' + LOCK_MIN + '분간 잠겼습니다.');
      }
      r[COL.fails] = fails;
      writeUser_(sh, found.rowNo, r);
      audit_(id, '로그인', '실패(' + fails + '/' + MAX_FAILS + ')');
      return fail_('INVALID', GENERIC + ' (' + fails + '/' + MAX_FAILS + '회 실패)');
    }
    r[COL.fails] = 0; r[COL.lockUntil] = 0;
    writeUser_(sh, found.rowNo, r);
    const must = r[COL.temp] === 'Y';
    const token = newSession_(r, must);
    audit_(id, '로그인', must ? '성공(임시PIN)' : '성공');
    return { ok: true, token: token, mustChangePin: must, user: publicUser_(r), orgSetup: orgSetupDone_() };
  } finally {
    lock.releaseLock();
  }
}

function whoami_(req) {
  const s = getSession_(req.token);
  if (!s) return fail_('AUTH', '로그인이 필요하거나 시간이 지나 만료되었습니다.');
  // 이름·직책·담당업무는 직원 시트에서 바로 읽는다(조직표를 고치면 다시 로그인하지 않아도 바뀐다)
  const found = findUser_(ensureUsersSheet_(getDb_()), s.id);
  const u = found ? publicUser_(found.row) : { loginId: s.id, name: s.name, role: s.role, title: '', duty: '', duties: [] };
  return { ok: true, mustChangePin: !!s.must, user: { loginId: s.id, name: u.name, role: s.role, title: u.title, duty: u.duty, duties: u.duties }, orgSetup: orgSetupDone_() };
}

// ── v2.47 현장사진 앱 연결 주소 ──
const PHOTO_APP_PREFIX = 'https://slkamg0-ai.github.io/honam-dashboard/photo/#';
function photoLink_(req) {
  const s = getSession_(req.token);
  if (!s) return fail_('AUTH', '로그인이 필요하거나 시간이 지나 만료되었습니다.');
  const link = PropertiesService.getScriptProperties().getProperty('PHOTO_LINK') || '';
  return { ok: true, link: link, canSet: s.role === MANAGER_ROLE };
}
function savePhotoLink_(req) {
  const s = getSession_(req.token);
  if (!s) return fail_('AUTH', '로그인이 필요하거나 시간이 지나 만료되었습니다.');
  if (s.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 사진앱 연결 주소를 등록할 수 있습니다.');
  const link = String(req.link || '').trim();
  if (link && !(link.indexOf(PHOTO_APP_PREFIX) === 0 && /[#&]k=[^&]+/.test(link) && /[#&]api=https?(%3A|:)/.test(link))) {
    return fail_('PARAM', '현장사진 Apps Script의 setup 로그에 나온 주소(…/photo/#k=…&api=…)를 그대로 붙여넣어 주세요.');
  }
  if (link) PropertiesService.getScriptProperties().setProperty('PHOTO_LINK', link);
  else PropertiesService.getScriptProperties().deleteProperty('PHOTO_LINK');
  return { ok: true, link: link };
}

function logout_(req) {
  if (req.token) CacheService.getScriptCache().remove('S_' + req.token);
  return { ok: true };
}

function changePin_(req) {
  const s = getSession_(req.token);
  if (!s) return fail_('AUTH', '로그인이 필요하거나 시간이 지나 만료되었습니다.');
  const oldPin = String(req.oldPin || '').trim();
  const newPin = String(req.newPin || '').trim();
  const bad = pinProblem_(newPin);
  if (bad) return fail_('PIN_RULE', bad);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureUsersSheet_(getDb_());
    const found = findUser_(sh, s.id);
    if (!found) return fail_('AUTH', '계정을 찾을 수 없습니다.');
    const r = found.row;
    if (!s.must && hashPin_(oldPin, r[COL.salt]) !== r[COL.hash]) return fail_('INVALID_OLD_PIN', '현재 PIN이 맞지 않습니다.');
    if (hashPin_(newPin, r[COL.salt]) === r[COL.hash]) return fail_('PIN_RULE', '현재 PIN과 다른 PIN을 입력해 주세요.');
    r[COL.salt] = Utilities.getUuid();
    r[COL.hash] = hashPin_(newPin, r[COL.salt]);
    r[COL.temp] = 'N';
    writeUser_(sh, found.rowNo, r);
    bumpEpoch_(s.id);
    const token = newSession_(r, false); // 이전 세션은 무효, 새 세션 발급
    audit_(s.id, 'PIN변경', '성공');
    return { ok: true, token: token, user: publicUser_(r), orgSetup: orgSetupDone_() };
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── 직원 관리 (현장소장만) ─────────────────────────────

function requireManager_(req) {
  const s = getSession_(req.token);
  if (!s) return { err: fail_('AUTH', '로그인이 필요하거나 시간이 지나 만료되었습니다.') };
  if (s.must) return { err: fail_('MUST_CHANGE_PIN', '먼저 PIN을 변경해 주세요.') };
  if (s.role !== MANAGER_ROLE) return { err: fail_('FORBIDDEN', '현장소장만 직원을 관리할 수 있습니다.') };
  return { s: s };
}

function listUsers_(req) {
  const g = requireManager_(req); if (g.err) return g.err;
  const sh = ensureUsersSheet_(getDb_());
  const now = Date.now();
  return {
    ok: true,
    users: readUsers_(sh).map(function (r) {
      const u = publicUser_(r);
      u.locked = (Number(r[COL.lockUntil]) || 0) > now;
      u.mustChangePin = r[COL.temp] === 'Y';
      u.updated = String(r[COL.updated] || '');
      return u;
    })
  };
}

/** req: { token, loginId, create?:true, name?, role?, active?:bool, resetPin?:true } */
function saveUser_(req) {
  const g = requireManager_(req); if (g.err) return g.err;
  const me = g.s;
  const id = String(req.loginId || '').trim();
  if (!id) return fail_('PARAM', '로그인 ID를 입력해 주세요.');
  if (/[\s,;]/.test(id) || id.length > 20) return fail_('PARAM', '로그인 ID는 공백 없이 20자 이내로 입력해 주세요.');
  if (req.role !== undefined && ROLES.indexOf(String(req.role)) < 0) return fail_('PARAM', '역할은 ' + ROLES.join('/') + ' 중 하나여야 합니다.');
  const of = orgFields_(req.title, req.duty); if (of.err) return of.err;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureUsersSheet_(getDb_());
    const found = findUser_(sh, id);
    if (req.create) {
      if (found) return fail_('EXISTS', '이미 있는 로그인 ID입니다.');
      const name = String(req.name || '').trim();
      if (!name) return fail_('PARAM', '이름을 입력해 주세요.');
      const role = String(req.role || '공사');
      const temp = makeTempPin_();
      appendUser_(sh, id, name, role, temp, of.title, of.duty);
      audit_(me.id, '직원추가', id + ' / ' + role);
      return { ok: true, tempPin: temp };
    }
    if (!found) return fail_('NOT_FOUND', '없는 직원입니다.');
    const r = found.row;
    let tempPin;
    let changed = [];
    if (req.name !== undefined && String(req.name).trim()) { r[COL.name] = String(req.name).trim(); changed.push('이름'); }
    if (req.role !== undefined && String(req.role) !== r[COL.role]) {
      if (id === me.id) return fail_('SELF', '본인의 역할은 바꿀 수 없습니다.');
      r[COL.role] = String(req.role); changed.push('역할'); bumpEpoch_(id);
    }
    if (of.title !== undefined && of.title !== String(r[COL.title] || '')) { r[COL.title] = of.title; changed.push('직책'); }
    if (of.duty !== undefined && of.duty !== String(r[COL.duty] || '')) { r[COL.duty] = of.duty; changed.push('담당업무'); }
    if (req.active !== undefined) {
      const want = req.active ? 'Y' : 'N';
      if (want !== r[COL.active]) {
        if (id === me.id) return fail_('SELF', '본인 계정은 중지할 수 없습니다.');
        r[COL.active] = want; changed.push(want === 'Y' ? '사용재개' : '사용중지'); bumpEpoch_(id);
      }
    }
    if (req.resetPin) {
      tempPin = makeTempPin_();
      r[COL.salt] = Utilities.getUuid();
      r[COL.hash] = hashPin_(tempPin, r[COL.salt]);
      r[COL.temp] = 'Y'; r[COL.fails] = 0; r[COL.lockUntil] = 0;
      changed.push('PIN초기화'); bumpEpoch_(id);
    }
    writeUser_(sh, found.rowNo, r);
    audit_(me.id, '직원수정', id + ' / ' + (changed.join(',') || '변경없음'));
    const out = { ok: true };
    if (tempPin) out.tempPin = tempPin;
    return out;
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── 조직표 (직책·담당업무) ─────────────────────────────
// 권한(역할: 현장소장/공무/공사)은 '무엇을 누를 수 있는지'만 정한다. 직책·담당업무는 '누가 무슨 일을 맡았는지'를 적는 칸으로,
// 현장소장이 조직표에서 직접 입력하고 화면 전체(상단 이름, 직원 목록, 업무 지시 대상 선택)에 그대로 쓰인다.

function orgSetupDone_() { return !!PropertiesService.getScriptProperties().getProperty('ORG_SETUP'); }

/** 로그인한 누구나 볼 수 있다: 쓰는 사람 전원의 이름·권한·직책·담당업무. */
function getOrg_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const members = readUsers_(ensureUsersSheet_(getDb_())).filter(function (r) { return r[COL.active] === 'Y'; }).map(function (r) {
    const u = publicUser_(r);
    return { loginId: u.loginId, name: u.name, role: u.role, title: u.title, duty: u.duty, duties: u.duties };
  });
  // 현장소장이 맨 위, 그다음은 시트에 적힌 순서
  members.sort(function (a, b) { return (b.role === MANAGER_ROLE ? 1 : 0) - (a.role === MANAGER_ROLE ? 1 : 0); });
  return { ok: true, members: members, orgSetup: orgSetupDone_(), canEdit: g.s.role === MANAGER_ROLE };
}

/** req: { token, members:[{loginId, title, duty}] } — 현장소장만. 한 번에 모두 저장하고 '조직표 설정 완료'로 표시한다. */
function saveOrg_(req) {
  const g = requireManager_(req); if (g.err) return g.err;
  const list = req.members;
  if (!Array.isArray(list) || !list.length) return fail_('PARAM', '저장할 구성원이 없습니다.');
  if (list.length > 50) return fail_('PARAM', '구성원이 너무 많습니다.');
  const parsed = [];
  const seen = {};
  for (let i = 0; i < list.length; i++) {
    const m = list[i] || {};
    const id = String(m.loginId || '').trim();
    if (!id) return fail_('PARAM', '로그인 ID가 빠진 구성원이 있습니다.');
    if (seen[id]) return fail_('PARAM', '같은 구성원이 두 번 들어 있습니다. (' + id + ')');
    seen[id] = true;
    const of = orgFields_(m.title === undefined ? '' : m.title, m.duty === undefined ? '' : m.duty);
    if (of.err) return of.err;
    parsed.push({ id: id, title: of.title, duty: of.duty });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureUsersSheet_(getDb_());
    const rows = readUsers_(sh);
    const at = {};
    rows.forEach(function (r, i) { at[String(r[COL.id])] = i; });
    for (let i = 0; i < parsed.length; i++) if (at[parsed[i].id] === undefined) return fail_('NOT_FOUND', '없는 직원입니다. (' + parsed[i].id + ')');
    let n = 0;
    parsed.forEach(function (p) {
      const r = rows[at[p.id]];
      if (String(r[COL.title] || '') === p.title && String(r[COL.duty] || '') === p.duty) return;
      r[COL.title] = p.title; r[COL.duty] = p.duty;
      writeUser_(sh, at[p.id] + 2, r);
      n++;
    });
    PropertiesService.getScriptProperties().setProperty('ORG_SETUP', nowStr_());
    audit_(g.s.id, '조직표저장', n + '명 변경');
    return { ok: true, changed: n };
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── 세션 ─────────────────────────────

function newSession_(r, must) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const s = { id: r[COL.id], name: r[COL.name], role: r[COL.role], must: !!must, epoch: getEpoch_(r[COL.id]) };
  CacheService.getScriptCache().put('S_' + token, JSON.stringify(s), SESSION_TTL_SEC);
  return token;
}

function getSession_(token) {
  if (!token || typeof token !== 'string' || token.length < 40) return null;
  const raw = CacheService.getScriptCache().get('S_' + token);
  if (!raw) return null;
  let s; try { s = JSON.parse(raw); } catch (e) { return null; }
  if (s.epoch !== getEpoch_(s.id)) return null; // PIN 변경·역할 변경·중지 등으로 무효화된 세션
  return s;
}

function getEpoch_(id) { return Number(PropertiesService.getScriptProperties().getProperty('EPOCH_' + id)) || 0; }
function bumpEpoch_(id) { PropertiesService.getScriptProperties().setProperty('EPOCH_' + id, String(getEpoch_(id) + 1)); }

// ───────────────────────────── PIN ─────────────────────────────

function hashPin_(pin, salt) {
  const pepper = PropertiesService.getScriptProperties().getProperty('PEPPER') || '';
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(pin) + ':' + salt + ':' + pepper, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { const v = (b < 0 ? b + 256 : b).toString(16); return v.length === 1 ? '0' + v : v; }).join('');
}

/** 규칙에 어긋나면 이유를, 괜찮으면 빈 문자열을 돌려준다. */
function pinProblem_(pin) {
  if (!/^\d{4,6}$/.test(pin)) return 'PIN은 숫자 4~6자리여야 합니다.';
  if (/^(\d)\1+$/.test(pin)) return '같은 숫자를 반복한 PIN은 쓸 수 없습니다.';
  let up = true, down = true;
  for (let i = 1; i < pin.length; i++) {
    if (Number(pin[i]) !== Number(pin[i - 1]) + 1) up = false;
    if (Number(pin[i]) !== Number(pin[i - 1]) - 1) down = false;
  }
  if (up || down) return '1234, 4321처럼 연속된 숫자 PIN은 쓸 수 없습니다.';
  return '';
}

function makeTempPin_() {
  for (let i = 0; i < 50; i++) {
    const p = String(Math.floor(Math.random() * 900000) + 100000);
    if (!pinProblem_(p)) return p;
  }
  return '739154';
}

// ───────────────────────────── 시트(DB) ─────────────────────────────

// v2.46: 한 요청(실행) 안에서는 DB 스프레드시트를 한 번만 열고, 시트도 이름별로 한 번만 찾는다.
//  (예전에는 getDb_()를 부를 때마다 PropertiesService 읽기 + openById 를 새로 해서, 시트 여러 개를 쓰는 요청이 그만큼 느렸다)
//  전역 변수는 요청이 끝나면 사라지므로 다른 사람의 요청·다음 요청과 섞이지 않는다.
var DB_MEMO_ = null, SHEET_MEMO_ = {};
function getDb_() {
  if (DB_MEMO_) return DB_MEMO_;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DB_ID');
  if (id) { try { DB_MEMO_ = SpreadsheetApp.openById(id); return DB_MEMO_; } catch (e) { /* 지워졌으면 새로 만든다 */ } }
  const ss = SpreadsheetApp.create(DB_NAME);
  props.setProperty('DB_ID', ss.getId());
  DB_MEMO_ = ss; SHEET_MEMO_ = {};
  return ss;
}

function ensureSheet_(ss, name, headers) {
  const memo = ss === DB_MEMO_;
  if (memo && SHEET_MEMO_[name]) return SHEET_MEMO_[name];
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(headers); }
  if (memo) SHEET_MEMO_[name] = sh;
  return sh;
}

function ensureUsersSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_USERS);
  if (!sh) {
    sh = ss.insertSheet(SHEET_USERS);
    sh.getRange(1, 1, sh.getMaxRows(), USER_HEADERS.length).setNumberFormat('@'); // 전부 텍스트(해시가 숫자로 바뀌는 것을 막는다)
    sh.getRange(1, 1, 1, USER_HEADERS.length).setValues([USER_HEADERS]);
    userSheetChecked_ = true;
  } else if (!userSheetChecked_) {
    // 직책·담당업무 칸이 생긴 버전으로 올라오면 머리글과 열을 덧붙인다 (기존 직원 자료는 건드리지 않는다)
    const have = sh.getLastColumn();
    if (have < USER_HEADERS.length) {
      if (sh.getMaxColumns() < USER_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), USER_HEADERS.length - sh.getMaxColumns());
      const n = USER_HEADERS.length - have;
      sh.getRange(1, have + 1, sh.getMaxRows(), n).setNumberFormat('@');
      sh.getRange(1, have + 1, 1, n).setValues([USER_HEADERS.slice(have)]);
    }
    userSheetChecked_ = true;
  }
  return sh;
}
let userSheetChecked_ = false;

function readUsers_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, USER_HEADERS.length).getValues().map(function (r) { return r.map(function (v) { return v === null || v === undefined ? '' : (typeof v === 'number' ? v : String(v)); }); });
}

function findUser_(sh, id) {
  const rows = readUsers_(sh);
  for (let i = 0; i < rows.length; i++) if (String(rows[i][COL.id]) === id) return { rowNo: i + 2, row: rows[i] };
  return null;
}

function writeUser_(sh, rowNo, r) {
  r[COL.updated] = nowStr_();
  sh.getRange(rowNo, 1, 1, USER_HEADERS.length).setValues([r]);
}

function appendUser_(sh, id, name, role, tempPin, title, duty) {
  const salt = Utilities.getUuid();
  const row = [id, name, role, hashPin_(tempPin, salt), salt, 'Y', 'Y', 0, 0, nowStr_(), title || '', duty || ''];
  const next = sh.getLastRow() + 1;
  sh.getRange(next, 1, 1, USER_HEADERS.length).setNumberFormat('@');
  sh.getRange(next, 1, 1, USER_HEADERS.length).setValues([row]);
}

function publicUser_(r) {
  const duties = splitDuty_(r[COL.duty]);
  return { loginId: r[COL.id], name: r[COL.name], role: r[COL.role], active: r[COL.active] === 'Y', title: String(r[COL.title] || ''), duty: duties.join(', '), duties: duties };
}

/** 담당업무 글자("품질, 공사" · "품질/공사" 등)를 칸 목록으로 나눈다. 맨 앞이 주담당. */
function splitDuty_(v) {
  const out = [];
  String(v === undefined || v === null ? '' : v).split(/[,，、·\/;\n]+/).forEach(function (t) {
    t = t.replace(/\s+/g, ' ').trim();
    if (t && out.indexOf(t) < 0) out.push(t);
  });
  return out;
}

/** 직책·담당업무 입력 점검. 문제가 있으면 {err}, 없으면 {title, duty}(정리된 값). 입력이 없으면 해당 항목은 undefined. */
function orgFields_(title, duty) {
  const o = {};
  if (title !== undefined) {
    const t = String(title).replace(/\s+/g, ' ').trim();
    if (t.length > 20) return { err: fail_('PARAM', '직책은 20자 이내로 입력해 주세요.') };
    o.title = cleanText_(t);
  }
  if (duty !== undefined) {
    const d = splitDuty_(duty);
    if (d.length > DUTY_MAX) return { err: fail_('PARAM', '담당업무는 ' + DUTY_MAX + '가지까지 입력할 수 있습니다.') };
    for (let i = 0; i < d.length; i++) if (d[i].length > 12) return { err: fail_('PARAM', '담당업무 한 항목은 12자 이내로 입력해 주세요. (' + d[i] + ')') };
    o.duty = cleanText_(d.join(','));
  }
  return o;
}

function nowStr_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }

function audit_(id, action, result) {
  try {
    const sh = ensureSheet_(getDb_(), SHEET_AUDIT, ['시각', '로그인ID', '동작', '결과']);
    sh.appendRow([nowStr_(), id, action, result]);
  } catch (e) { /* 기록 실패가 로그인을 막지 않게 한다 */ }
}

// ═════════════════════════════ 2단계: 경비 ═════════════════════════════

const EXP_CATEGORIES = ['복리후생비(식대/간식)', '차량유지비(유류대/통행료)', '현장소모품(잡자재/공구)', '안전관리비(안전용품/TBM)', '여비교통비(숙박/출장)', '사무실운영비(통신/임대/공과금)', '업무추진비(회의/대관업무)', '기타현장경비'];
const EXP_PAY = ['법인카드', '현장전도금(현금/이체)', '개인카드(추후정산)', '세금계산서(외상)'];
const EXP_BUDGET = ['직접노무비', '장비사용료', '주요자재대', '가설재대', '외주공사비', '현장운영경비', '안전관리비', '품질관리비', '기타경비'];
const EXP_CAT_BUDGET = { '안전관리비(안전용품/TBM)': '안전관리비', '현장소모품(잡자재/공구)': '주요자재대' };
const EXP_DEFAULT_BUDGET = '현장운영경비';
// 실행예산(공급가액). 이전 ERP의 「호남고속선_실행예산.xlsx」 비목별 집계(계약금액 78%, 선공제 13항목 반영)를 그대로 옮긴 값. 간접노무비(상주 인력 급여) 4.8억은 경비 입력 대상이 아니라 제외.
const EXEC_BUDGET = [
  { label: '직접노무비', items: ['직접노무비'], budget: 2197913952 },
  { label: '주요자재대', items: ['주요자재대'], budget: 668175302 },
  { label: '장비·가설재·외주', items: ['장비사용료', '가설재대', '외주공사비'], budget: 625657852 },
  { label: '현장운영경비', items: ['현장운영경비'], budget: 110880000 },
  { label: '안전관리비', items: ['안전관리비'], budget: 155634276 },
  { label: '품질관리비', items: ['품질관리비'], budget: 55517837 },
  { label: '기타경비', items: ['기타경비'], budget: 91737863 }
];
// 개소 마스터(협업/master/개소_마스터.csv, 2026-11-06). 0 = 공통(개소 없음). 24번은 결번.
const SITES = [
  [27, 'S27', '전라선', '109k310', '비탈면완화'], [26, 'S26', '호남고속선', '83k138~473 (익산)', 'U형수로 이어올리기'],
  [1, 'S01', '호남고속선', '122k077 화룡터널 종점', 'U형수로'], [2, 'S02', '호남고속선', '150k653 달성터널 종점', 'U형수로'],
  [3, 'S03', '호남고속선', '151k023 죽청터널 시점', 'U형수로'], [4, 'S04', '호남고속선', '152k413 죽청터널 종점', 'U형수로'],
  [5, 'S05', '호남고속선', '152k784 성덕1터널 시점', '소단측구'], [6, 'S06', '호남고속선', '152k923 성덕1터널 종점', 'U형수로+격자블록'],
  [7, 'S07', '호남고속선', '153k113 성덕2터널 시점', 'U형수로'], [8, 'S08', '호남고속선', '153k213 성덕2터널 종점', 'U형수로'],
  [9, 'S09', '호남고속선', '156k968 송현제1 시점', 'U형수로+격자블록'], [10, 'S10', '호남고속선', '159k610 송현제3 종점', '격자블록'],
  [11, 'S11', '호남고속선', '162k368 용흥터널 시점', '격자블록'], [12, 'S12', '호남고속선', '162k673 용흥터널 종점', '격자블록'],
  [13, 'S13', '호남고속선', '172k058 마령터널 종점', '격자블록'], [14, 'S14', '호남고속선', '175k338 고룡터널 종점', '격자블록'],
  [15, 'S15', '호남선', '70k130', 'U형수로+게비온+말뚝식옹벽'], [16, 'S16', '광주선', '2k710~2k800', 'U형수로+게비온+울타리'],
  [17, 'S17', '전라선', '35k890', 'U형수로+낙석방지망+쏘일시멘트'], [18, 'S18', '전라선', '154k300', 'J형수로+토석류방호책'],
  [19, 'S19', '광양제철선', '4k920~5k000', '낙석방지책'], [20, 'S20', '광양제철선', '8k950~9k020', 'U형수로+옹벽인상'],
  [21, 'S21', '광양제철선', '10k680~10k800', 'U형수로+격자블록'], [22, 'S22', '광양제철선', '14k015', 'U형수로+낙석방지책'],
  [23, 'S23', '광양제철선', '15k390', 'U형수로+격자블록'], [25, 'S25', '경전선', '135k741', 'U형수로+격자블록']
];
const ST = { DRAFT: '작성중', REVIEW: '검토대기', APPROVAL: '승인대기', DONE: '승인', REJECT: '반려', DEL: '삭제' };
const EXP_JEOLGYEOL_LIMIT = 10000; // v2.43: 전결(일괄승인) 기준 — 이 금액 미만 경비는 결재함에서 여러 건을 한 번에 처리할 수 있다
function expIsJeolgyeol_(o) { const n = Number(o.total) || 0; return n > 0 && n < EXP_JEOLGYEOL_LIMIT; }
const EXP_FIELDS = [['id', 'ID'], ['docNo', '문서번호'], ['date', '사용일'], ['category', '비목'], ['pay', '결제수단'], ['site', '개소'], ['budget', '예산항목'],
  ['vendor', '거래처'], ['memo', '적요'], ['total', '합계'], ['supply', '공급가'], ['vat', '부가세'], ['authorId', '작성자ID'], ['author', '작성자'], ['status', '상태'],
  ['receipts', '영수증'], ['noReceipt', '영수증없음사유'], ['late', '누락분'], ['claimMonth', '청구월'], ['reviewer', '검토자'], ['reviewedAt', '검토일시'],
  ['approver', '승인자'], ['approvedAt', '승인일시'], ['reason', '반려사유'], ['created', '작성일시'], ['updated', '수정일시'],
  ['auto', '자동입력'], ['autoNote', '자동메모']]; // v2.32: 맨 뒤에만 추가. 자동입력 = 판독대기 / 판독완료 / 확인필요 / 빈칸
const EXP_AUTO = { WAIT: '판독대기', DONE: '판독완료', CHECK: '확인필요' };
const EXP_QUICK_MAX = 40; // 한 사람이 판독을 기다리게 둘 수 있는 사진 초안 수
const EXP_HEADERS = EXP_FIELDS.map(function (f) { return f[1]; });
const MAX_RECEIPTS = 3;
const MAX_RECEIPT_B64 = 2200000; // 약 1.6MB (화면에서 이미 줄여서 보낸다)

function expAuth_(req) {
  const s = getSession_(req.token);
  if (!s) return { err: fail_('AUTH', '로그인이 필요하거나 시간이 지나 만료되었습니다.') };
  if (s.must) return { err: fail_('MUST_CHANGE_PIN', '먼저 PIN을 변경해 주세요.') };
  return { s: s };
}

function getMaster_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  return {
    ok: true, categories: EXP_CATEGORIES, payMethods: EXP_PAY, budgetItems: EXP_BUDGET, catBudget: EXP_CAT_BUDGET, defaultBudget: EXP_DEFAULT_BUDGET,
    sites: SITES.map(function (r) { const p = opsPlan_()[r[0]] || ['', '']; return { no: r[0], code: r[1], route: r[2], location: r[3], work: r[4], planStart: p[0], planEnd: p[1] }; }),
    holidays: opsHolidays_(), opsWeather: OPS_WEATHER, opsKinds: OPS_KINDS,
    execBudget: EXEC_BUDGET, closed: closedMonths_(true), manager: siteManagerName_(),
    maxReceipts: MAX_RECEIPTS, today: nowStr_().slice(0, 10), quick: true, ref: true, plan: true
  };
}

// ── 경비 시트 ──
function ensureExpSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_EXP);
  if (!sh) {
    sh = ss.insertSheet(SHEET_EXP);
    if (sh.getMaxColumns() < EXP_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), EXP_HEADERS.length - sh.getMaxColumns());
    sh.getRange(1, 1, sh.getMaxRows(), EXP_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, EXP_HEADERS.length).setValues([EXP_HEADERS]);
  }
  expGrowSheet_(sh);
  return sh;
}

/** 옛 경비 시트에 새 열(자동입력·자동메모)의 머리글만 맨 뒤에 덧붙인다. 기존 열과 행은 건드리지 않는다. */
function expGrowSheet_(sh) {
  const need = EXP_HEADERS.length;
  if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
  const from = need - 1; // 자동입력 열(끝에서 두 번째)
  const head = sh.getRange(1, from, 1, 2).getValues()[0];
  if (String(head[0] || '') === EXP_HEADERS[from - 1] && String(head[1] || '') === EXP_HEADERS[from]) return;
  if (String(head[0] || '') || String(head[1] || '')) return; // 다른 글자가 있으면 덮어쓰지 않는다
  sh.getRange(1, from, sh.getMaxRows(), 2).setNumberFormat('@');
  sh.getRange(1, from, 1, 2).setValues([[EXP_HEADERS[from - 1], EXP_HEADERS[from]]]);
}

function expRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, EXP_HEADERS.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    EXP_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] === null || r[k] === undefined ? '' : String(r[k]); });
    return o;
  });
}

function expWrite_(sh, o, rowNo) {
  o.updated = nowStr_();
  const arr = EXP_FIELDS.map(function (f) { return o[f[0]] === undefined || o[f[0]] === null ? '' : String(o[f[0]]); });
  const row = rowNo || (sh.getLastRow() + 1);
  sh.getRange(row, 1, 1, EXP_HEADERS.length).setNumberFormat('@');
  sh.getRange(row, 1, 1, EXP_HEADERS.length).setValues([arr]);
  o._row = row;
}

function expFind_(sh, id) {
  const rows = expRows_(sh);
  for (let i = 0; i < rows.length; i++) if (rows[i].id === id && rows[i].status !== ST.DEL) return rows[i];
  return null;
}

function expReceiptsOf_(o) { try { const a = JSON.parse(o.receipts || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }

function expPublic_(o) {
  return {
    id: o.id, docNo: o.docNo, date: o.date, category: o.category, pay: o.pay, site: Number(o.site) || 0, budget: o.budget, vendor: o.vendor, memo: o.memo,
    total: Number(o.total) || 0, supply: Number(o.supply) || 0, vat: Number(o.vat) || 0, authorId: o.authorId, author: o.author, status: o.status,
    receipts: expReceiptsOf_(o).map(function (r) { return { n: r.n, name: r.name, size: r.size }; }), noReceipt: o.noReceipt, late: o.late === 'Y', claimMonth: o.claimMonth,
    reviewer: o.reviewer, reviewedAt: o.reviewedAt, approver: o.approver, approvedAt: o.approvedAt, reason: o.reason, created: o.created, updated: o.updated,
    auto: o.auto || '', autoNote: o.autoNote || '', jeolgyeol: expIsJeolgyeol_(o)
  };
}

/** 엑셀에 적을 현장소장 이름(사용 중인 현장소장 계정 중 첫 사람). */
function siteManagerName_() {
  const rows = readUsers_(ensureUsersSheet_(getDb_()));
  for (let i = 0; i < rows.length; i++) if (rows[i][COL.role] === MANAGER_ROLE && rows[i][COL.active] === 'Y') return String(rows[i][COL.name]);
  return '';
}

function expClaimMonth_(o) { return o.claimMonth || String(o.date || '').slice(0, 7); }

/** 현장소장 계정의 로그인ID 목록(사용 중지 포함). 현장소장이 쓴 경비는 현장소장만 검토한다. */
function managerIds_() {
  const out = {};
  readUsers_(ensureUsersSheet_(getDb_())).forEach(function (r) { if (r[COL.role] === MANAGER_ROLE) out[String(r[COL.id])] = true; });
  return out;
}
function expByManager_(o, ids) { return !!(ids || managerIds_())[String(o.authorId)]; }

// ── 월 마감 ──
const CLOSE_HEADERS = ['연월', '상태', '처리자', '처리일시', '건수', '합계', '사유'];

function ensureCloseSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_CLOSE);
  if (!sh) {
    sh = ss.insertSheet(SHEET_CLOSE);
    sh.getRange(1, 1, sh.getMaxRows(), CLOSE_HEADERS.length).setNumberFormat('@'); // 2026-11 이 날짜로 바뀌지 않게 글자로 둔다
    sh.getRange(1, 1, 1, CLOSE_HEADERS.length).setValues([CLOSE_HEADERS]);
  }
  return sh;
}

/** 연월별 가장 마지막 줄이 '마감'인 달만 마감된 달이다(해제하면 다음 줄에 '해제'가 쌓인다). */
function closedMonths_(withHq) {
  const sh = ensureCloseSheet_(getDb_());
  const last = sh.getLastRow();
  if (last < 2) return [];
  const latest = {};
  sh.getRange(2, 1, last - 1, CLOSE_HEADERS.length).getValues().forEach(function (r) { latest[String(r[0])] = r; });
  const hq = withHq ? hqStates_() : {};
  return Object.keys(latest).sort().filter(function (ym) { return String(latest[ym][1]) === '마감'; }).map(function (ym) {
    const r = latest[ym];
    return { ym: ym, by: String(r[2]), at: String(r[3]), count: Number(r[4]) || 0, total: Number(r[5]) || 0, hq: withHq ? (hq[ym] || hqNone_()) : undefined };
  });
}

// ── 본사 제출·확인 표시 (본사 결재는 메일·전화로 하므로 시스템은 기록만 한다) ──
const HQ_HEADERS = ['연월', '단계', '처리자', '처리일시', '메모'];
const HQ_STEPS = ['제출', '확인', '취소'];
function ensureHqSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_HQ);
  if (!sh) {
    sh = ss.insertSheet(SHEET_HQ);
    sh.getRange(1, 1, sh.getMaxRows(), HQ_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, HQ_HEADERS.length).setValues([HQ_HEADERS]);
  }
  return sh;
}
function hqNone_() { return { state: '', by: '', at: '', note: '', submitAt: '', submitBy: '' }; }
/** 연월별 가장 마지막 줄이 현재 상태다. 제출·확인이면 그 상태, 취소(또는 줄 없음)면 빈 상태. */
function hqStates_() {
  const sh = ensureHqSheet_(getDb_());
  const last = sh.getLastRow(), out = {};
  if (last < 2) return out;
  const by = {};
  sh.getRange(2, 1, last - 1, HQ_HEADERS.length).getValues().forEach(function (r) { (by[String(r[0])] = by[String(r[0])] || []).push(r); });
  Object.keys(by).forEach(function (ym) {
    const rows = by[ym], r = rows[rows.length - 1], st = String(r[1]);
    if (st === '취소') { out[ym] = hqNone_(); return; }
    let sub = null;
    for (let i = rows.length - 1; i >= 0; i--) { if (String(rows[i][1]) === '취소') break; if (String(rows[i][1]) === '제출') { sub = rows[i]; break; } }
    out[ym] = { state: st, by: String(r[2]), at: String(r[3]), note: String(r[4]), submitAt: sub ? String(sub[3]) : '', submitBy: sub ? String(sub[2]) : '' };
  });
  return out;
}
function hqState_(ym) { return hqStates_()[ym] || hqNone_(); }

function isClosed_(list, ym) { return list.some(function (c) { return c.ym === ym; }); }

function nextYm_(ym) {
  let y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) + 1;
  if (m > 12) { m = 1; y += 1; }
  return y + '-' + pad_(m, 2);
}

/** 마감된 달의 영수증은 마감을 풀지 않고 다음에 열려 있는 달에 「누락분」으로 청구한다. */
function lateClaimMonth_(dateYm, list) {
  let ym = nowStr_().slice(0, 7);
  const nx = nextYm_(dateYm);
  if (ym < nx) ym = nx;
  for (let i = 0; i < 36 && isClosed_(list, ym); i++) ym = nextYm_(ym);
  return ym;
}

// ── 번호 ──
/** 키별 일련번호. 쓰기 잠금 안에서만 부른다. */
function nextSeq_(key) {
  const sh = ensureSheet_(getDb_(), SHEET_SEQ, ['키', '마지막번호']);
  const last = sh.getLastRow();
  let n = 0, rowNo = 0;
  if (last >= 2) {
    const v = sh.getRange(2, 1, last - 1, 2).getValues();
    for (let i = 0; i < v.length; i++) if (String(v[i][0]) === key) { n = Number(v[i][1]) || 0; rowNo = i + 2; }
  }
  n += 1;
  if (rowNo) sh.getRange(rowNo, 2).setValues([[n]]);
  else sh.appendRow([key, n]);
  return n;
}

function pad_(n, w) { let t = String(n); while (t.length < w) t = '0' + t; return t; }

/** 문서번호: 호남-경비-2026-001 (구분별로 해마다 001부터) */
function nextDocNo_(kind) {
  const y = nowStr_().slice(0, 4);
  return '호남-' + kind + '-' + y + '-' + pad_(nextSeq_('DOC:' + kind + ':' + y), 3);
}

// ── 입력 확인 ──
function intOrNull_(v) {
  if (typeof v === 'number') return (isFinite(v) && Math.floor(v) === v) ? v : null;
  if (typeof v === 'string' && /^\d{1,12}$/.test(v.trim())) return Number(v.trim());
  return null;
}

function validDate_(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)), dd = Number(d.slice(8, 10));
  if (m < 1 || m > 12 || dd < 1) return false;
  const dim = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  return dd <= dim;
}

function cleanText_(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max); }

/** 경비 항목 확인. 문제가 있으면 {err}, 없으면 {v}. 화면도 같은 규칙으로 먼저 확인한다. */
function expValidate_(p) {
  const v = {};
  v.date = cleanText_(p.date, 10);
  if (!validDate_(v.date)) return { err: fail_('PARAM', '사용일을 올바르게 입력해 주세요.') };
  if (v.date > nowStr_().slice(0, 10)) return { err: fail_('PARAM', '오늘 이후 날짜는 입력할 수 없습니다.') };
  if (v.date < '2026-01-01') return { err: fail_('PARAM', '사용일이 너무 오래되었습니다. 날짜를 확인해 주세요.') };
  v.category = String(p.category || '');
  if (EXP_CATEGORIES.indexOf(v.category) < 0) return { err: fail_('PARAM', '비목을 선택해 주세요.') };
  v.pay = String(p.pay || '');
  if (EXP_PAY.indexOf(v.pay) < 0) return { err: fail_('PARAM', '결제수단을 선택해 주세요.') };
  const site = intOrNull_(p.site === undefined || p.site === '' ? 0 : p.site);
  if (site === null || (site !== 0 && !SITES.some(function (r) { return r[0] === site; }))) return { err: fail_('PARAM', '개소를 선택해 주세요. (개소 없는 비용은 「공통」)') };
  v.site = site;
  v.budget = cleanText_(p.budget, 20) || EXP_CAT_BUDGET[v.category] || EXP_DEFAULT_BUDGET;
  if (EXP_BUDGET.indexOf(v.budget) < 0) return { err: fail_('PARAM', '예산 항목을 선택해 주세요.') };
  v.vendor = cleanText_(p.vendor, 60);
  if (v.vendor.length < 1) return { err: fail_('PARAM', '사용처(거래처)를 입력해 주세요.') };
  v.memo = cleanText_(p.memo, 200);
  if (v.memo.length < 2) return { err: fail_('PARAM', '적요(지출 내용·목적)를 입력해 주세요.') };
  const total = intOrNull_(p.total);
  if (total === null || total < 1 || total > 1000000000) return { err: fail_('PARAM', '합계 금액은 1원 이상 10억원 이하의 숫자여야 합니다.') };
  v.total = total;
  let vat = (p.vat === undefined || p.vat === null || p.vat === '') ? null : intOrNull_(p.vat);
  let supply = (p.supply === undefined || p.supply === null || p.supply === '') ? null : intOrNull_(p.supply);
  if (vat === null && supply === null) { supply = Math.round(total / 1.1); vat = total - supply; }
  else if (vat === null) vat = total - supply;
  else if (supply === null) supply = total - vat;
  if (vat === null || supply === null || vat < 0 || supply < 0 || supply + vat !== total) return { err: fail_('PARAM', '공급가액과 부가세를 더하면 합계 금액과 같아야 합니다.') };
  v.supply = supply; v.vat = vat;
  v.noReceipt = cleanText_(p.noReceipt, 100);
  return { v: v };
}

// ── 영수증(드라이브) ──
function receiptRoot_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('RECEIPT_ROOT');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* 지워졌으면 새로 만든다 */ } }
  const f = DriveApp.createFolder('HN28_영수증');
  props.setProperty('RECEIPT_ROOT', f.getId());
  return f;
}

function receiptFolder_(ym) {
  const root = receiptRoot_();
  const it = root.getFoldersByName(ym);
  return it.hasNext() ? it.next() : root.createFolder(ym);
}

function imageKind_(b) {
  const u = function (i) { return (b[i] === undefined ? -1 : (b[i] & 255)); };
  if (u(0) === 0xFF && u(1) === 0xD8 && u(2) === 0xFF) return { mime: 'image/jpeg', ext: 'jpg' };
  if (u(0) === 0x89 && u(1) === 0x50 && u(2) === 0x4E && u(3) === 0x47) return { mime: 'image/png', ext: 'png' };
  if (u(0) === 0x52 && u(1) === 0x49 && u(2) === 0x46 && u(3) === 0x46 && u(8) === 0x57 && u(9) === 0x45 && u(10) === 0x42 && u(11) === 0x50) return { mime: 'image/webp', ext: 'webp' };
  return null;
}

/** 새 영수증 사진을 미리 확인한다(저장 전). 문제가 있으면 {err}, 없으면 {items:[{bytes,kind}]}. */
function receiptsPrecheck_(list) {
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const r = list[i] || {};
    const data = String(r.data || '');
    if (!data || data.length > MAX_RECEIPT_B64 || !/^[A-Za-z0-9+\/=]+$/.test(data)) return { err: fail_('RECEIPT', '영수증 사진이 너무 크거나 형식이 맞지 않습니다. 다시 찍어 주세요.') };
    let bytes;
    try { bytes = Utilities.base64Decode(data); } catch (e) { return { err: fail_('RECEIPT', '영수증 사진을 읽지 못했습니다.') }; }
    const kind = imageKind_(bytes);
    if (!kind) return { err: fail_('RECEIPT', '사진(JPG·PNG·WEBP) 파일만 올릴 수 있습니다.') };
    items.push({ bytes: bytes, kind: kind });
  }
  return { items: items };
}

function receiptsSave_(o, items) {
  const have = expReceiptsOf_(o);
  const folder = receiptFolder_(String(o.date).slice(0, 7));
  let n = have.reduce(function (m, r) { return Math.max(m, Number(r.n) || 0); }, 0);
  items.forEach(function (it) {
    n += 1;
    const name = o.id + '_' + n + '.' + it.kind.ext;
    const f = folder.createFile(Utilities.newBlob(it.bytes, it.kind.mime, name));
    have.push({ fid: f.getId(), name: name, size: it.bytes.length, n: n });
  });
  o.receipts = JSON.stringify(have);
}

// ── 목록 ──
function listExpenses_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const sh = ensureExpSheet_(getDb_());
  const rows = expRows_(sh).filter(function (o) { return o.status !== ST.DEL; });
  let out;
  if (req.queue) out = rows.filter(function (o) { return o.status === ST.REVIEW || o.status === ST.APPROVAL; });
  else if (req.drafts) out = rows.filter(function (o) { return o.authorId === g.s.id && (o.status === ST.DRAFT || o.status === ST.REJECT); }); // 내 초안(달 구분 없음)
  else if (/^\d{4}-\d{2}$/.test(String(req.upTo || ''))) { // 착공일부터 이 달까지 승인된 경비(실행예산 누계용)
    out = rows.filter(function (o) { return o.status === ST.DONE && expClaimMonth_(o) <= String(req.upTo); });
  } else {
    const ym = /^\d{4}-\d{2}$/.test(String(req.month || '')) ? String(req.month) : nowStr_().slice(0, 7);
    out = rows.filter(function (o) { return expClaimMonth_(o) === ym; });
  }
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
  return { ok: true, items: out.map(expPublic_), closed: closedMonths_(true) };
}

// ── 저장(새로 쓰기·고치기) ──
function saveExpense_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const chk = expValidate_(req); if (chk.err) return chk.err;
  const v = chk.v;
  const add = Array.isArray(req.newReceipts) ? req.newReceipts : [];
  const drop = Array.isArray(req.removeReceipts) ? req.removeReceipts.map(Number) : [];
  if (add.length > MAX_RECEIPTS) return fail_('RECEIPT', '영수증 사진은 최대 ' + MAX_RECEIPTS + '장까지 올릴 수 있습니다.');
  const pre = receiptsPrecheck_(add); if (pre.err) return pre.err;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    let o = null;
    if (req.id) {
      o = expFind_(sh, String(req.id));
      if (!o) return fail_('NOT_FOUND', '없는 경비입니다.');
      if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 경비만 고칠 수 있습니다.');
      if (o.status !== ST.DRAFT && o.status !== ST.REJECT) return fail_('STATE', '이미 제출된 경비는 고칠 수 없습니다. 반려된 뒤에 고칠 수 있습니다.');
    }
    if (!req.force) {
      const dup = expRows_(sh).filter(function (x) { return x.status !== ST.DEL && (!o || x.id !== o.id) && x.date === v.date && x.vendor === v.vendor && Number(x.total) === v.total; });
      if (dup.length) return fail_('DUP', '같은 날짜·사용처·금액의 경비가 이미 있습니다. (' + (dup[0].docNo || dup[0].id) + ') 그래도 저장하려면 확인해 주세요.', { dup: dup.map(function (x) { return x.docNo || x.id; }) });
    }
    if (!o) {
      o = { id: 'EXP-' + nowStr_().slice(0, 7).replace('-', '') + '-' + pad_(nextSeq_('EXP:' + nowStr_().slice(0, 7)), 4), docNo: '', status: ST.DRAFT, authorId: me.id, author: me.name, receipts: '[]', late: '', claimMonth: '', reviewer: '', reviewedAt: '', approver: '', approvedAt: '', reason: '', created: nowStr_() };
    }
    const keep = expReceiptsOf_(o).filter(function (r) { return drop.indexOf(Number(r.n)) < 0; });
    if (keep.length + pre.items.length > MAX_RECEIPTS) return fail_('RECEIPT', '영수증 사진은 최대 ' + MAX_RECEIPTS + '장까지 올릴 수 있습니다.');
    o.receipts = JSON.stringify(keep);
    o.date = v.date; o.category = v.category; o.pay = v.pay; o.site = String(v.site); o.budget = v.budget; o.vendor = v.vendor; o.memo = v.memo;
    o.total = String(v.total); o.supply = String(v.supply); o.vat = String(v.vat); o.noReceipt = v.noReceipt;
    o.auto = ''; // 사람이 내용을 확인하고 저장했다
    if (pre.items.length) receiptsSave_(o, pre.items);
    const isNew = !o._row;
    expWrite_(sh, o, o._row);
    audit_(me.id, isNew ? '경비작성' : '경비수정', o.id + (o.docNo ? ' / ' + o.docNo : ''));
    return { ok: true, item: expPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── v2.32: 경비 빠른 입력 ─────────────────────────────
/** 영수증 사진 한 장으로 「작성중」 초안을 만든다. 내용은 비워 두고 자동입력=판독대기로 둔다(예약 작업이 읽어 채운다). */
function quickReceipt_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const pre = receiptsPrecheck_([req.photo || {}]); if (pre.err) return pre.err;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    const waiting = expRows_(sh).filter(function (x) { return x.status === ST.DRAFT && x.authorId === me.id && x.auto === EXP_AUTO.WAIT; }).length;
    if (waiting >= EXP_QUICK_MAX) return fail_('LIMIT', '판독을 기다리는 사진이 ' + EXP_QUICK_MAX + '장 있습니다. 먼저 「내 초안」을 정리해 주세요.');
    const now = nowStr_();
    const o = { id: 'EXP-' + now.slice(0, 7).replace('-', '') + '-' + pad_(nextSeq_('EXP:' + now.slice(0, 7)), 4), docNo: '', date: now.slice(0, 10), category: '', pay: '', site: '0', budget: '',
      vendor: '', memo: '', total: '0', supply: '0', vat: '0', status: ST.DRAFT, authorId: me.id, author: me.name, receipts: '[]', noReceipt: '', late: '', claimMonth: '',
      reviewer: '', reviewedAt: '', approver: '', approvedAt: '', reason: '', created: now, auto: EXP_AUTO.WAIT, autoNote: '' };
    receiptsSave_(o, pre.items);
    expWrite_(sh, o);
    audit_(me.id, '경비사진등록', o.id);
    return { ok: true, item: expPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** 이미 저장한 내 초안(작성중·반려)에 사진 한 장을 덧붙인다. 화면이 내용을 먼저 저장하고 사진은 뒤에서 올릴 때 쓴다. */
function addReceipt_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const pre = receiptsPrecheck_([req.photo || {}]); if (pre.err) return pre.err;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    const o = expFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 경비입니다.');
    if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 경비에만 사진을 올릴 수 있습니다.');
    if (o.status !== ST.DRAFT && o.status !== ST.REJECT) return fail_('STATE', '이미 제출된 경비에는 사진을 더할 수 없습니다.');
    if (expReceiptsOf_(o).length >= MAX_RECEIPTS) return fail_('RECEIPT', '영수증 사진은 최대 ' + MAX_RECEIPTS + '장까지 올릴 수 있습니다.');
    receiptsSave_(o, pre.items);
    o.noReceipt = '';
    expWrite_(sh, o, o._row);
    audit_(me.id, '경비사진추가', o.id);
    return { ok: true, item: expPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** 거래처별로 얼마나 자주 썼는지와 마지막에 쓴 비목·결제수단·개소·예산항목·적요를 돌려준다(입력 화면 자동완성용). */
function expHints_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const rows = expRows_(ensureExpSheet_(getDb_())).filter(function (o) { return o.status !== ST.DEL && o.vendor && o.auto !== EXP_AUTO.WAIT; });
  rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.id < b.id ? -1 : 1); });
  const map = {};
  rows.forEach(function (o) {
    const m = map[o.vendor] || (map[o.vendor] = { vendor: o.vendor, n: 0, memos: {} });
    m.n += 1; m.category = o.category; m.pay = o.pay; m.site = Number(o.site) || 0; m.budget = o.budget; m.memo = o.memo; m.total = Number(o.total) || 0; m.vat = Number(o.vat) || 0; m.last = o.date;
    if (o.memo) m.memos[o.memo] = (m.memos[o.memo] || 0) + 1;
  });
  const list = Object.keys(map).map(function (k) {
    const m = map[k];
    m.memos = Object.keys(m.memos).sort(function (a, b) { return m.memos[b] - m.memos[a]; }).slice(0, 5);
    return m;
  });
  list.sort(function (a, b) { return b.n - a.n || (a.last < b.last ? 1 : -1); });
  return { ok: true, vendors: list.slice(0, 300) };
}

function submitExpense_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    const o = expFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 경비입니다.');
    if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 경비만 제출할 수 있습니다.');
    if (o.status !== ST.DRAFT && o.status !== ST.REJECT) return fail_('STATE', '이미 제출된 경비입니다.');
    if (o.auto === EXP_AUTO.WAIT) return fail_('INCOMPLETE', '아직 영수증을 읽지 않은 초안입니다. 「수정」에서 내용을 직접 채우거나 판독을 기다려 주세요.');
    if (o.auto === EXP_AUTO.CHECK) return fail_('CHECK', '자동으로 읽은 값에 확인이 필요합니다. 「수정」에서 확인하고 저장한 뒤 제출해 주세요.');
    const full = expValidate_(o);
    if (full.err) return fail_('INCOMPLETE', '채우지 않은 항목이 있습니다. 「수정」에서 확인해 주세요. (' + full.err.message + ')');
    if (!expReceiptsOf_(o).length && !o.noReceipt) return fail_('RECEIPT', '영수증 사진을 올리거나, 영수증이 없는 사유를 적어 주세요.');
    const closed = closedMonths_();
    const dateYm = String(o.date).slice(0, 7);
    if (isClosed_(closed, dateYm)) {
      const cm = lateClaimMonth_(dateYm, closed);
      if (String(req.lateOk || '') !== cm) {
        return fail_('LATE', dateYm + '은(는) 이미 마감된 달입니다. 이 경비를 「' + dateYm + ' 누락분」으로 ' + cm + ' 청구분에 올릴까요? (사용일은 그대로입니다.)', { claimMonth: cm, dateYm: dateYm });
      }
      o.late = 'Y'; o.claimMonth = cm;
    } else { o.late = ''; o.claimMonth = ''; }
    if (!o.docNo) o.docNo = nextDocNo_('경비');
    o.reason = ''; o.reviewer = ''; o.reviewedAt = ''; o.approver = ''; o.approvedAt = '';
    // 공무가 쓴 경비는 본인이 검토할 수 없으므로 검토 단계를 건너뛴다. 현장소장이 쓴 경비는 현장소장이 직접 검토·승인한다.
    o.status = me.role === '공무' ? ST.APPROVAL : ST.REVIEW;
    expWrite_(sh, o, o._row);
    audit_(me.id, '경비제출', o.docNo + ' → ' + o.status);
    return { ok: true, item: expPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

function reviewExpense_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== '공무' && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '공무 또는 현장소장만 검토할 수 있습니다.');
  const reason = cleanText_(req.reason, 200);
  const ok = req.decision === 'ok';
  if (!ok && reason.length < 2) return fail_('PARAM', '반려 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    const o = expFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 경비입니다.');
    if (o.status !== ST.REVIEW) return fail_('STATE', '검토 대기 중인 경비가 아닙니다.');
    if (o.authorId === me.id && me.role !== MANAGER_ROLE) return fail_('SELF', '본인이 쓴 경비는 본인이 검토할 수 없습니다.');
    if (o.authorId !== me.id && me.role !== MANAGER_ROLE && expByManager_(o)) return fail_('FORBIDDEN', '현장소장이 쓴 경비는 현장소장이 직접 검토합니다.');
    if (ok && isClosed_(closedMonths_(), expClaimMonth_(o))) return fail_('CLOSED', expClaimMonth_(o) + '은(는) 마감된 달입니다. 마감 뒤에 처리할 수 없으니 반려해서 작성자가 누락분으로 다시 제출하게 하거나, 현장소장이 마감을 해제해 주세요.');
    if (ok) { o.status = ST.APPROVAL; o.reviewer = me.name; o.reviewedAt = nowStr_(); o.reason = ''; }
    else { o.status = ST.REJECT; o.reviewer = me.name; o.reviewedAt = nowStr_(); o.reason = reason; }
    expWrite_(sh, o, o._row);
    audit_(me.id, ok ? '경비검토' : '경비반려(검토)', o.docNo);
    return { ok: true, item: expPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

function approveExpense_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 승인할 수 있습니다.');
  const reason = cleanText_(req.reason, 200);
  const ok = req.decision === 'ok';
  if (!ok && reason.length < 2) return fail_('PARAM', '반려 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    const o = expFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 경비입니다.');
    if (o.status !== ST.APPROVAL) return fail_('STATE', '승인 대기 중인 경비가 아닙니다.');
    if (ok && isClosed_(closedMonths_(), expClaimMonth_(o))) return fail_('CLOSED', expClaimMonth_(o) + '은(는) 마감된 달입니다. 마감 뒤에 승인할 수 없으니 반려해서 작성자가 누락분으로 다시 제출하게 하거나, 마감을 해제해 주세요.');
    if (ok) { o.status = ST.DONE; o.approver = me.name; o.approvedAt = nowStr_(); o.reason = ''; }
    else { o.status = ST.REJECT; o.approver = me.name; o.approvedAt = nowStr_(); o.reason = reason; }
    expWrite_(sh, o, o._row);
    audit_(me.id, ok ? '경비승인' : '경비반려(승인)', o.docNo);
    return { ok: true, item: expPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** v2.43: 전결(일괄승인) — 결재함에서 고른 여러 건을 한 번에 처리한다. 반려는 사유를 각각 적어야 하므로 포함하지 않고, 승인(검토완료·승인)만 한다.
 * 화면이 보낸 jeolgyeol 표시는 믿지 않고, 금액(EXP_JEOLGYEOL_LIMIT 미만)과 기존 검토·승인 권한 규칙(본인 경비·소장전결·마감)을 건마다 서버가 다시 확인한다.
 * 검토대기 건은 검토를 완료하고, 처리한 사람이 현장소장이면 같은 자리에서 승인까지 이어서 끝낸다(공무는 검토까지만). 승인대기 건은 현장소장만 승인한다. */
function bulkApproveExpenses_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== '공무' && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '공무 또는 현장소장만 처리할 수 있습니다.');
  const ids = Array.isArray(req.ids) ? req.ids.map(String).filter(String) : [];
  if (!ids.length) return fail_('PARAM', '처리할 건을 골라 주세요.');
  const mgrIds = managerIds_();
  const closed = closedMonths_();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    const done = [], skipped = [];
    ids.forEach(function (id) {
      const o = expFind_(sh, id);
      if (!o) { skipped.push({ id: id, reason: '없는 경비' }); return; }
      if (!expIsJeolgyeol_(o)) { skipped.push({ id: id, reason: EXP_JEOLGYEOL_LIMIT.toLocaleString('ko-KR') + '원 이상이라 전결 대상이 아닙니다.' }); return; }
      if (isClosed_(closed, expClaimMonth_(o))) { skipped.push({ id: id, reason: expClaimMonth_(o) + '은(는) 마감된 달입니다.' }); return; }
      if (o.status === ST.REVIEW) {
        if (o.authorId === me.id && me.role !== MANAGER_ROLE) { skipped.push({ id: id, reason: '본인이 쓴 경비는 본인이 검토할 수 없습니다.' }); return; }
        if (o.authorId !== me.id && me.role !== MANAGER_ROLE && expByManager_(o, mgrIds)) { skipped.push({ id: id, reason: '현장소장이 쓴 경비는 현장소장이 직접 검토합니다.' }); return; }
        o.status = ST.APPROVAL; o.reviewer = me.name; o.reviewedAt = nowStr_(); o.reason = '';
        if (me.role === MANAGER_ROLE) { o.status = ST.DONE; o.approver = me.name; o.approvedAt = nowStr_(); }
        expWrite_(sh, o, o._row);
        audit_(me.id, '경비전결', o.docNo || o.id);
        done.push(id);
      } else if (o.status === ST.APPROVAL) {
        if (me.role !== MANAGER_ROLE) { skipped.push({ id: id, reason: '현장소장만 승인할 수 있습니다.' }); return; }
        o.status = ST.DONE; o.approver = me.name; o.approvedAt = nowStr_(); o.reason = '';
        expWrite_(sh, o, o._row);
        audit_(me.id, '경비전결', o.docNo || o.id);
        done.push(id);
      } else {
        skipped.push({ id: id, reason: '결재를 기다리는 상태가 아닙니다.' });
      }
    });
    return { ok: true, done: done, skipped: skipped };
  } finally {
    lock.releaseLock();
  }
}

/** 작성중·반려 상태의 본인 경비만 지운다. 번호가 이미 나간 건은 기록을 남기고 삭제 표시만 한다. */
function deleteExpense_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureExpSheet_(getDb_());
    const o = expFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 경비입니다.');
    if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 경비만 지울 수 있습니다.');
    if (o.status !== ST.DRAFT && o.status !== ST.REJECT) return fail_('STATE', '제출된 경비는 지울 수 없습니다.');
    o.status = ST.DEL;
    expWrite_(sh, o, o._row);
    audit_(me.id, '경비삭제', o.docNo || o.id);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── 4단계: 작업일보 ─────────────────────────────
// 개소별 계획 착수·완료(11.04 예정공정표 기준: 협업/master/개소_마스터.csv). 예정공정표를 다시 세우면 이 표만 고친다.
const OPS_PLAN = {
  27: ["2026-11-13", "2027-01-04"],
  26: ["2027-01-06", "2027-02-01"],
  1: ["2027-01-26", "2027-02-20"],
  2: ["2027-02-16", "2027-03-06"],
  3: ["2027-03-02", "2027-03-19"],
  4: ["2027-03-15", "2027-03-30"],
  5: ["2027-03-26", "2027-04-10"],
  6: ["2027-04-06", "2027-04-26"],
  7: ["2027-04-21", "2027-05-07"],
  8: ["2027-05-08", "2027-05-19"],
  9: ["2027-05-14", "2027-06-03"],
  10: ["2027-05-31", "2027-06-29"],
  11: ["2027-06-30", "2027-07-29"],
  12: ["2027-07-31", "2027-08-31"],
  13: ["2027-09-01", "2027-09-22"],
  14: ["2027-09-24", "2027-10-07"],
  15: ["2027-10-08", "2027-10-28"],
  16: ["2027-10-21", "2027-11-12"],
  17: ["2027-11-08", "2027-12-18"],
  18: ["2027-12-09", "2027-12-29"],
  19: ["2027-12-30", "2028-01-14"],
  20: ["2028-01-17", "2028-02-11"],
  21: ["2028-02-05", "2028-03-23"],
  22: ["2028-02-17", "2028-03-03"],
  23: ["2028-02-28", "2028-04-01"],
  25: ["2028-03-28", "2028-04-14"]
};
// 휴무일(일요일·법정공휴일·명절중지, 11.04 예정공정표 기준). [날짜, 구분]
const OPS_HOLIDAYS = [
  ["2026-11-08", "일요일"], ["2026-11-15", "일요일"], ["2026-11-22", "일요일"], ["2026-11-29", "일요일"], ["2026-12-06", "일요일"], ["2026-12-13", "일요일"],
  ["2026-12-20", "일요일"], ["2026-12-25", "법정공휴일"], ["2026-12-27", "일요일"], ["2027-01-01", "법정공휴일"], ["2027-01-03", "일요일"], ["2027-01-10", "일요일"],
  ["2027-01-17", "일요일"], ["2027-01-24", "일요일"], ["2027-01-31", "일요일"], ["2027-02-03", "명절중지"], ["2027-02-04", "명절중지"], ["2027-02-05", "명절중지"],
  ["2027-02-06", "법정공휴일"], ["2027-02-07", "법정공휴일"], ["2027-02-08", "법정공휴일"], ["2027-02-09", "법정공휴일"], ["2027-02-10", "명절중지"], ["2027-02-11", "명절중지"],
  ["2027-02-12", "명절중지"], ["2027-02-14", "일요일"], ["2027-02-21", "일요일"], ["2027-02-28", "일요일"], ["2027-03-01", "법정공휴일"], ["2027-03-07", "일요일"],
  ["2027-03-14", "일요일"], ["2027-03-21", "일요일"], ["2027-03-28", "일요일"], ["2027-04-04", "일요일"], ["2027-04-11", "일요일"], ["2027-04-18", "일요일"],
  ["2027-04-25", "일요일"], ["2027-05-01", "법정공휴일"], ["2027-05-02", "일요일"], ["2027-05-03", "법정공휴일"], ["2027-05-05", "법정공휴일"], ["2027-05-09", "일요일"],
  ["2027-05-13", "법정공휴일"], ["2027-05-16", "일요일"], ["2027-05-23", "일요일"], ["2027-05-30", "일요일"], ["2027-06-06", "법정공휴일"], ["2027-06-13", "일요일"],
  ["2027-06-20", "일요일"], ["2027-06-27", "일요일"], ["2027-07-04", "일요일"], ["2027-07-11", "일요일"], ["2027-07-17", "법정공휴일"], ["2027-07-18", "일요일"],
  ["2027-07-19", "법정공휴일"], ["2027-07-25", "일요일"], ["2027-08-01", "일요일"], ["2027-08-08", "일요일"], ["2027-08-15", "법정공휴일"], ["2027-08-16", "법정공휴일"],
  ["2027-08-22", "일요일"], ["2027-08-29", "일요일"], ["2027-09-05", "일요일"], ["2027-09-11", "명절중지"], ["2027-09-12", "명절중지"], ["2027-09-13", "명절중지"],
  ["2027-09-14", "법정공휴일"], ["2027-09-15", "법정공휴일"], ["2027-09-16", "법정공휴일"], ["2027-09-17", "명절중지"], ["2027-09-18", "명절중지"], ["2027-09-19", "명절중지"],
  ["2027-09-26", "일요일"], ["2027-10-03", "법정공휴일"], ["2027-10-04", "법정공휴일"], ["2027-10-09", "법정공휴일"], ["2027-10-10", "일요일"], ["2027-10-11", "법정공휴일"],
  ["2027-10-17", "일요일"], ["2027-10-24", "일요일"], ["2027-10-31", "일요일"], ["2027-11-07", "일요일"], ["2027-11-14", "일요일"], ["2027-11-21", "일요일"],
  ["2027-11-28", "일요일"], ["2027-12-05", "일요일"], ["2027-12-12", "일요일"], ["2027-12-19", "일요일"], ["2027-12-25", "법정공휴일"], ["2027-12-26", "일요일"],
  ["2027-12-27", "법정공휴일"], ["2028-01-01", "법정공휴일"], ["2028-01-02", "일요일"], ["2028-01-09", "일요일"], ["2028-01-16", "일요일"], ["2028-01-23", "명절중지"],
  ["2028-01-24", "명절중지"], ["2028-01-25", "명절중지"], ["2028-01-26", "법정공휴일"], ["2028-01-27", "법정공휴일"], ["2028-01-28", "법정공휴일"], ["2028-01-29", "명절중지"],
  ["2028-01-30", "명절중지"], ["2028-01-31", "명절중지"], ["2028-02-06", "일요일"], ["2028-02-13", "일요일"], ["2028-02-20", "일요일"], ["2028-02-27", "일요일"],
  ["2028-03-01", "법정공휴일"], ["2028-03-05", "일요일"], ["2028-03-12", "일요일"], ["2028-03-19", "일요일"], ["2028-03-26", "일요일"], ["2028-04-02", "일요일"],
  ["2028-04-09", "일요일"], ["2028-04-12", "법정공휴일"], ["2028-04-16", "일요일"], ["2028-04-23", "일요일"], ["2028-04-30", "일요일"], ["2028-05-01", "법정공휴일"],
  ["2028-05-02", "법정공휴일"], ["2028-05-05", "법정공휴일"], ["2028-05-07", "일요일"], ["2028-05-14", "일요일"], ["2028-05-21", "일요일"], ["2028-05-28", "일요일"]
];
// ── 공정 기준을 시트에서 읽는다(v2.22). 「공정계획」「휴무일」 시트에 값이 있으면 그것을, 없으면 위 코드 값을 쓴다.
//    공정표를 다시 세우면 시트만 고치면 되고 서버를 다시 배포할 필요가 없다. 한 번 요청 안에서는 한 번만 읽는다.
const SHEET_PLAN = '공정계획', SHEET_HOL = '휴무일';
const PLAN_HEADERS = ['개소', '계획착수', '계획완료', '투입조', '공정표버전', '비고'];
const HOL_HEADERS = ['날짜', '구분'];
let PLAN_CACHE_ = null;
function cellStr_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd') : String(v === null || v === undefined ? '' : v).trim(); }
function isYmd_(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v); }
function planData_() {
  if (PLAN_CACHE_) return PLAN_CACHE_;
  const out = { plan: OPS_PLAN, holidays: OPS_HOLIDAYS, version: '11.04 예정공정표', src: 'code' };
  try {
    const ss = getDb_();
    const sh = ss.getSheetByName(SHEET_PLAN);
    if (sh && sh.getLastRow() >= 2) {
      const p = {}; let ver = '';
      sh.getRange(2, 1, sh.getLastRow() - 1, PLAN_HEADERS.length).getValues().forEach(function (r) {
        const no = Number(r[0]), a = cellStr_(r[1]), b = cellStr_(r[2]);
        if (no > 0 && isYmd_(a) && isYmd_(b) && a <= b) { p[no] = [a, b]; if (!ver) ver = cellStr_(r[4]); }
      });
      if (Object.keys(p).length) { out.plan = p; out.version = ver || '공정계획 시트'; out.src = 'sheet'; }
    }
    const hs = ss.getSheetByName(SHEET_HOL);
    if (hs && hs.getLastRow() >= 2) {
      const h = hs.getRange(2, 1, hs.getLastRow() - 1, 2).getValues().map(function (r) { return [cellStr_(r[0]), cellStr_(r[1]) || '휴무']; })
        .filter(function (r) { return isYmd_(r[0]); }).sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
      if (h.length) out.holidays = h;
    }
  } catch (e) { /* 시트를 못 읽으면 코드 값으로 계속 */ }
  PLAN_CACHE_ = out;
  return out;
}
function opsPlan_() { return planData_().plan; }
// 공개 현황판용 공정 조회(GET ?action=plan, 로그인 없음). 공정 일정·조 구간·월별 보할만 내보낸다(직원·경비·문서 정보 없음).
const SHEET_SEG = '공정구간', SHEET_MON = '공정보할';
function publicPlan_() {
  const cache = CacheService.getScriptCache(), key = 'publicPlan_v3';
  try { const hit = cache.get(key); if (hit) return JSON.parse(hit); } catch (e) { /* 캐시 실패는 무시 */ }
  const out = { ok: true, version: '', src: 'code', updated: new Date().toISOString(), sites: [], seg: [], mon: [], holidays: [], week: [], board: [], insp: [] };
  const pd = planData_();
  out.version = pd.version; out.src = pd.src; out.holidays = pd.holidays;
  try {
    const ss = getDb_();
    const sh = ss.getSheetByName(SHEET_PLAN);
    if (sh && sh.getLastRow() >= 2) {
      sh.getRange(2, 1, sh.getLastRow() - 1, PLAN_HEADERS.length).getValues().forEach(function (r) {
        const no = Number(r[0]), a = cellStr_(r[1]), b = cellStr_(r[2]);
        if (no > 0 && isYmd_(a) && isYmd_(b) && a <= b) out.sites.push({ no: no, start: a, end: b, crew: cellStr_(r[3]).slice(0, 20), note: cellStr_(r[5]).slice(0, 60) });
      });
    }
    const sg = ss.getSheetByName(SHEET_SEG);
    if (sg && sg.getLastRow() >= 2) {
      sg.getRange(2, 1, sg.getLastRow() - 1, 5).getValues().forEach(function (r) {
        const no = Number(r[0]), a = cellStr_(r[3]), b = cellStr_(r[4]);
        if (no > 0 && isYmd_(a) && isYmd_(b) && a <= b) out.seg.push([no, cellStr_(r[1]).slice(0, 20), cellStr_(r[2]).slice(0, 30), a, b]);
      });
    }
    const sm = ss.getSheetByName(SHEET_MON);
    if (sm && sm.getLastRow() >= 2) {
      sm.getRange(2, 1, sm.getLastRow() - 1, 3).getValues().forEach(function (r) {
        const m = cellStr_(r[0]), v = Number(r[1]), c = Number(r[2]);
        if (/^\d{4}-\d{2}$/.test(m) && isFinite(v) && isFinite(c)) out.mon.push([m, Math.round(v), Math.round(c * 100) / 100]);
      });
      out.mon.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
    }
    // v2.24 「이번 주」: 주간계획 중 현황판=게시인 줄, 업무 지시 중 현황판게시 업무(제목·기한·상태만, 사람 이름 없음)
    const today = nowStr_().slice(0, 10), lo = ymdAdd_(today, -35), hi = ymdAdd_(today, 70);
    out.week = weekRows_(ss).filter(function (w) { return w.pub && w.end >= lo && w.start <= hi; })
      .map(function (w) { return [w.start, w.end, w.kind, w.site, w.text]; });
    const sht = ss.getSheetByName(SHEET_TASK);
    if (sht) out.board = taskRows_(sht).filter(function (o) {
      return o.board === 'Y' && (o.status === TST.OPEN || (o.status === TST.DONE && String(o.doneAt).slice(0, 10) >= ymdAdd_(today, -14)));
    }).sort(taskOrder_).slice(0, 30).map(function (o) { return { title: o.title, due: o.due, urgent: o.urgent === 'Y', done: o.status === TST.DONE ? String(o.doneAt).slice(0, 10) : '' }; });
    // v2.27 「현장점검」: 현황판=Y 줄만(ID·점검일·개소·구분·내용·상태·기한·비고). 담당(사람 이름)은 내보내지 않는다.
    out.insp = inspRows_(ss);
  } catch (e) { out.ok = false; out.error = 'SHEET'; }
  try { cache.put(key, JSON.stringify(out), 60); } catch (e) { /* 크기 초과 등은 무시 */ }
  return out;
}

// ───────────── 현장점검 v2.27 (현황판 개소·위치 지도에 표시) ─────────────
// 시트 「현장점검」 열: ID, 점검일, 개소(쉼표 목록), 구분(점검결과·공급방안·조치·지적사항·메모), 내용, 상태, 기한, 담당, 현황판(Y/N), 비고, 수정일
const SHEET_INSP = '현장점검';
function inspRows_(ss) {
  const sh = ss.getSheetByName(SHEET_INSP); if (!sh || sh.getLastRow() < 2) return [];
  const out = [];
  sh.getRange(2, 1, Math.min(sh.getLastRow() - 1, 300), 11).getValues().forEach(function (r) {
    const id = cellStr_(r[0]).slice(0, 12), d = cellStr_(r[1]).slice(0, 10), pub = cellStr_(r[8]).toUpperCase();
    const sites = [];
    cellStr_(r[2]).replace(/#/g, '').split(/[,\s·]+/).forEach(function (t) {
      const m = /^(\d{1,2})\s*[~\-]\s*(\d{1,2})$/.exec(t);
      if (m) { for (let n = Number(m[1]); n <= Number(m[2]) && n < 100; n++) sites.push(n); }
      else if (/^\d{1,2}$/.test(t)) sites.push(Number(t));
    });
    if (!id || pub !== 'Y' || !sites.length) return;
    const due = cellStr_(r[6]).slice(0, 10);
    out.push({ id: id, d: isYmd_(d) ? d : '', sites: sites, kind: cellStr_(r[3]).slice(0, 10), text: cellStr_(r[4]).slice(0, 200),
      st: cellStr_(r[5]).slice(0, 10), due: isYmd_(due) ? due : '', note: cellStr_(r[9]).slice(0, 120) });
  });
  return out;
}

function opsHolidays_() { return planData_().holidays; }

const OPS_WEATHER = ['맑음', '구름조금', '흐림', '비', '눈', '강풍·한파'];
const OPS_KINDS = ['계획', '선행', '지연만회', '추가', '변경'];
const OST = { DRAFT: '작성중', WAIT: '확인대기', DONE: '확인완료', REJECT: '반려', DEL: '삭제' };
const OPS_FIELDS = [['id', 'ID'], ['docNo', '일보번호'], ['date', '작업일'], ['weather', '날씨'], ['site', '개소'], ['kind', '구분'], ['progress', '누계진행률'], ['offReason', '계획외사유'],
  ['staff', '직원'], ['worker', '기능공·일용'], ['safety', '열차감시원·신호수'], ['equip', '장비·자재'], ['memo', '작업내용'], ['authorId', '작성자ID'], ['author', '작성자'],
  ['status', '상태'], ['confirmer', '확인자'], ['confirmedAt', '확인일시'], ['reason', '반려사유'], ['created', '작성일시'], ['updated', '수정일시']];
const OPS_HEADERS = OPS_FIELDS.map(function (f) { return f[1]; });

function ensureOpsSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_OPS);
  if (!sh) {
    sh = ss.insertSheet(SHEET_OPS);
    sh.getRange(1, 1, sh.getMaxRows(), OPS_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, OPS_HEADERS.length).setValues([OPS_HEADERS]);
  }
  return sh;
}

function opsRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, OPS_HEADERS.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    OPS_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] === null || r[k] === undefined ? '' : String(r[k]); });
    return o;
  });
}

function opsWrite_(sh, o, rowNo) {
  o.updated = nowStr_();
  const arr = OPS_FIELDS.map(function (f) { return o[f[0]] === undefined || o[f[0]] === null ? '' : String(o[f[0]]); });
  const row = rowNo || (sh.getLastRow() + 1);
  sh.getRange(row, 1, 1, OPS_HEADERS.length).setNumberFormat('@');
  sh.getRange(row, 1, 1, OPS_HEADERS.length).setValues([arr]);
  o._row = row;
}

function opsFind_(sh, id) {
  const rows = opsRows_(sh);
  for (let i = 0; i < rows.length; i++) if (rows[i].id === id && rows[i].status !== OST.DEL) return rows[i];
  return null;
}

function opsPublic_(o) {
  const staff = Number(o.staff) || 0, worker = Number(o.worker) || 0, safety = Number(o.safety) || 0;
  return {
    id: o.id, docNo: o.docNo, date: o.date, weather: o.weather, site: Number(o.site) || 0, kind: o.kind, progress: o.progress === '' ? null : Number(o.progress), offReason: o.offReason,
    staff: staff, worker: worker, safety: safety, people: staff + worker + safety, equip: o.equip, memo: o.memo, authorId: o.authorId, author: o.author, status: o.status,
    confirmer: o.confirmer, confirmedAt: o.confirmedAt, reason: o.reason, created: o.created, updated: o.updated
  };
}

/** 계획 대비 위치: 휴무일 이름(없으면 ''), 계획 기간 안(in)·앞(before)·뒤(after)·개소 없음(common) */
function opsJudge_(date, site) {
  let hol = '';
  for (let i = 0; i < opsHolidays_().length; i++) if (opsHolidays_()[i][0] === date) { hol = opsHolidays_()[i][1]; break; }
  const p = site ? opsPlan_()[site] : null;
  const pos = p ? (date < p[0] ? 'before' : date > p[1] ? 'after' : 'in') : 'common';
  return { hol: hol, pos: pos };
}

/** 계획 밖 사유가 필요한 이유 목록(없으면 빈 배열). 화면도 같은 규칙을 쓴다. */
function opsOffPlanWhy_(date, site, kind) {
  const j = opsJudge_(date, site), why = [];
  if (j.hol) why.push(j.hol + ' 작업');
  if (j.pos === 'before') why.push('계획 착수일보다 앞선 작업');
  if (j.pos === 'after') why.push('계획 완료일보다 늦은 작업');
  if (kind !== '계획') why.push('구분이 「' + kind + '」');
  return why;
}

function opsCount_(v, name) {
  const n = (v === undefined || v === null || v === '') ? 0 : intOrNull_(v);
  if (n === null || n < 0 || n > 999) return { err: fail_('PARAM', name + ' 인원은 0명 이상 999명 이하의 숫자로 입력해 주세요.') };
  return { n: n };
}

/** 작업일보 입력 확인. 문제가 있으면 {err}, 없으면 {v}. */
function opsValidate_(p) {
  const v = {};
  v.date = cleanText_(p.date, 10);
  if (!validDate_(v.date)) return { err: fail_('PARAM', '작업일을 올바르게 입력해 주세요.') };
  if (v.date > nowStr_().slice(0, 10)) return { err: fail_('PARAM', '오늘 이후 날짜의 작업일보는 쓸 수 없습니다.') };
  if (v.date < '2026-01-01') return { err: fail_('PARAM', '작업일이 너무 오래되었습니다. 날짜를 확인해 주세요.') };
  v.weather = String(p.weather || '');
  if (OPS_WEATHER.indexOf(v.weather) < 0) return { err: fail_('PARAM', '날씨를 선택해 주세요.') };
  const site = intOrNull_(p.site === undefined || p.site === '' ? 0 : p.site);
  if (site === null || (site !== 0 && !SITES.some(function (r) { return r[0] === site; }))) return { err: fail_('PARAM', '개소를 선택해 주세요. (개소 없는 일은 「공통」)') };
  v.site = site;
  v.kind = String(p.kind || '계획');
  if (OPS_KINDS.indexOf(v.kind) < 0) return { err: fail_('PARAM', '작업 구분을 선택해 주세요.') };
  const a = opsCount_(p.staff, '직원·관리자'); if (a.err) return a;
  const b = opsCount_(p.worker, '기능공·일용직'); if (b.err) return b;
  const c = opsCount_(p.safety, '열차감시원·신호수'); if (c.err) return c;
  v.staff = a.n; v.worker = b.n; v.safety = c.n;
  if (v.site) {
    const pg = intOrNull_(p.progress);
    if (pg === null || pg < 0 || pg > 100) return { err: fail_('PARAM', '누계 진행률은 0~100 사이의 정수(%)로 입력해 주세요.') };
    v.progress = pg;
  } else v.progress = '';
  v.equip = cleanText_(p.equip, 120);
  v.memo = cleanText_(p.memo, 300);
  if (v.memo.length < 2) return { err: fail_('PARAM', '금일 작업내용을 입력해 주세요. (작업이 없었다면 그 사유)') };
  const why = opsOffPlanWhy_(v.date, v.site, v.kind);
  v.offReason = cleanText_(p.offReason, 200);
  if (why.length) { if (v.offReason.length < 2) return { err: fail_('PARAM', '계획 밖 작업입니다 (' + why.join(' · ') + '). 사유를 적어 주세요.') }; }
  else v.offReason = '';
  return { v: v };
}

/** 같은 개소의 이미 올라간(확인대기·확인완료) 일보와 비교해 누계 진행률이 거꾸로 가지 않는지 본다. 문제가 있으면 안내 글을 돌려준다. */
function opsProgressProblem_(rows, o) {
  const site = Number(o.site) || 0; if (!site || o.progress === '') return '';
  const pg = Number(o.progress);
  let prev = null, next = null;
  rows.forEach(function (x) {
    if (x.id === o.id || Number(x.site) !== site || (x.status !== OST.WAIT && x.status !== OST.DONE) || x.progress === '') return;
    const xp = Number(x.progress);
    if (x.date <= o.date) { if (!prev || xp > prev.p) prev = { p: xp, d: x.date }; }
    else if (!next || xp < next.p) next = { p: xp, d: x.date };
  });
  if (prev && pg < prev.p) return '같은 개소의 ' + prev.d + ' 일보 누계 진행률이 ' + prev.p + '%입니다. 그보다 낮을 수 없습니다.';
  if (next && pg > next.p) return '같은 개소의 ' + next.d + ' 일보 누계 진행률이 ' + next.p + '%입니다. 그보다 높을 수 없습니다.';
  return '';
}

function opsClosedMsg_(ym) { return ym + '은(는) 마감된 달입니다. 현장소장이 마감을 해제해야 이 달 작업일보를 올리거나 확인할 수 있습니다.'; }

function listOps_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const rows = opsRows_(ensureOpsSheet_(getDb_())).filter(function (o) { return o.status !== OST.DEL; });
  let out;
  if (req.queue) out = rows.filter(function (o) { return o.status === OST.WAIT; });
  else {
    const ym = /^\d{4}-\d{2}$/.test(String(req.month || '')) ? String(req.month) : nowStr_().slice(0, 7);
    out = rows.filter(function (o) { return String(o.date).slice(0, 7) === ym; });
  }
  // 개소별 가장 최근 누계 진행률(올라간 일보 기준) — 새 일보의 기본값으로 쓴다
  const latest = {};
  rows.forEach(function (o) {
    const s = Number(o.site) || 0; if (!s || o.progress === '' || (o.status !== OST.WAIT && o.status !== OST.DONE)) return;
    const cur = latest[s];
    if (!cur || o.date > cur.date || (o.date === cur.date && Number(o.progress) > cur.pct)) latest[s] = { date: o.date, pct: Number(o.progress) };
  });
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
  return { ok: true, items: out.map(opsPublic_), closed: closedMonths_(true), latest: latest };
}

function saveOps_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const chk = opsValidate_(req); if (chk.err) return chk.err;
  const v = chk.v;
  if (isClosed_(closedMonths_(), v.date.slice(0, 7))) return fail_('CLOSED', opsClosedMsg_(v.date.slice(0, 7)));
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureOpsSheet_(getDb_());
    const rows = opsRows_(sh);
    let o = null;
    if (req.id) {
      o = null; for (let i = 0; i < rows.length; i++) if (rows[i].id === String(req.id) && rows[i].status !== OST.DEL) o = rows[i];
      if (!o) return fail_('NOT_FOUND', '없는 작업일보입니다.');
      if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 작업일보만 고칠 수 있습니다.');
      if (o.status !== OST.DRAFT && o.status !== OST.REJECT) return fail_('STATE', '이미 제출된 작업일보는 고칠 수 없습니다. 반려된 뒤에 고칠 수 있습니다.');
    }
    if (!req.force && v.site) {
      const dup = rows.filter(function (x) { return (!o || x.id !== o.id) && x.date === v.date && Number(x.site) === v.site && (x.status === OST.DRAFT || x.status === OST.WAIT || x.status === OST.DONE); });
      if (dup.length) return fail_('DUP', v.date + ' 같은 개소의 작업일보가 이미 있습니다. (' + (dup[0].docNo || dup[0].id) + ' · ' + dup[0].author + ') 그래도 저장하려면 확인해 주세요.', { dup: dup.map(function (x) { return x.docNo || x.id; }) });
    }
    if (!o) {
      const ym = nowStr_().slice(0, 7).replace('-', '');
      o = { id: 'OPS-' + ym + '-' + pad_(nextSeq_('OPS:' + ym), 4), docNo: '', status: OST.DRAFT, authorId: me.id, author: me.name, confirmer: '', confirmedAt: '', reason: '', created: nowStr_() };
    }
    o.date = v.date; o.weather = v.weather; o.site = String(v.site); o.kind = v.kind; o.progress = String(v.progress); o.offReason = v.offReason;
    o.staff = String(v.staff); o.worker = String(v.worker); o.safety = String(v.safety); o.equip = v.equip; o.memo = v.memo;
    const isNew = !o._row;
    opsWrite_(sh, o, o._row);
    audit_(me.id, isNew ? '일보작성' : '일보수정', o.id + (o.docNo ? ' / ' + o.docNo : ''));
    return { ok: true, item: opsPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

function submitOps_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureOpsSheet_(getDb_());
    const rows = opsRows_(sh);
    let o = null; for (let i = 0; i < rows.length; i++) if (rows[i].id === String(req.id || '') && rows[i].status !== OST.DEL) o = rows[i];
    if (!o) return fail_('NOT_FOUND', '없는 작업일보입니다.');
    if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 작업일보만 제출할 수 있습니다.');
    if (o.status !== OST.DRAFT && o.status !== OST.REJECT) return fail_('STATE', '이미 제출된 작업일보입니다.');
    if (isClosed_(closedMonths_(), o.date.slice(0, 7))) return fail_('CLOSED', opsClosedMsg_(o.date.slice(0, 7)));
    const pp = opsProgressProblem_(rows, o); if (pp) return fail_('PROGRESS', pp);
    if (!o.docNo) o.docNo = nextDocNo_('일보');
    o.reason = ''; o.confirmer = ''; o.confirmedAt = '';
    o.status = OST.WAIT;
    opsWrite_(sh, o, o._row);
    audit_(me.id, '일보제출', o.docNo);
    return { ok: true, item: opsPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** 확인(공무·현장소장, 작성자 본인 제외) 또는 반려. 현장소장은 이미 확인한 일보도 마감 전이면 사유를 적어 되돌릴 수 있다. */
function confirmOps_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== '공무' && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '공무 또는 현장소장만 확인할 수 있습니다.');
  const reason = cleanText_(req.reason, 200);
  const ok = req.decision === 'ok';
  if (!ok && reason.length < 2) return fail_('PARAM', '반려 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureOpsSheet_(getDb_());
    const rows = opsRows_(sh);
    let o = null; for (let i = 0; i < rows.length; i++) if (rows[i].id === String(req.id || '') && rows[i].status !== OST.DEL) o = rows[i];
    if (!o) return fail_('NOT_FOUND', '없는 작업일보입니다.');
    const ym = o.date.slice(0, 7);
    if (o.status === OST.DONE) { // 확인 취소(되돌리기)
      if (ok || me.role !== MANAGER_ROLE) return fail_('STATE', '확인 대기 중인 작업일보가 아닙니다.');
      if (isClosed_(closedMonths_(), ym)) return fail_('CLOSED', opsClosedMsg_(ym));
    } else {
      if (o.status !== OST.WAIT) return fail_('STATE', '확인 대기 중인 작업일보가 아닙니다.');
      if (o.authorId === me.id) return fail_('SELF', '본인이 쓴 작업일보는 본인이 확인할 수 없습니다.');
      if (ok && isClosed_(closedMonths_(), ym)) return fail_('CLOSED', opsClosedMsg_(ym));
    }
    if (ok) { o.status = OST.DONE; o.confirmer = me.name; o.confirmedAt = nowStr_(); o.reason = ''; }
    else { o.status = OST.REJECT; o.confirmer = me.name; o.confirmedAt = nowStr_(); o.reason = reason; }
    opsWrite_(sh, o, o._row);
    audit_(me.id, ok ? '일보확인' : '일보반려', o.docNo);
    return { ok: true, item: opsPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** 작성중·반려 상태의 본인 작업일보만 지운다. 번호가 이미 나간 건은 기록을 남기고 삭제 표시만 한다. */
function deleteOps_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureOpsSheet_(getDb_());
    const o = opsFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 작업일보입니다.');
    if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 작업일보만 지울 수 있습니다.');
    if (o.status !== OST.DRAFT && o.status !== OST.REJECT) return fail_('STATE', '제출된 작업일보는 지울 수 없습니다.');
    o.status = OST.DEL;
    opsWrite_(sh, o, o._row);
    audit_(me.id, '일보삭제', o.docNo || o.id);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ───────────── 작업일보 출력 v2.28 — 감리단 보고 양식(「11월 작업일보 양식.xlsx」 모양) PDF ─────────────
// 일일(기본)·기간·월간. 「작업일보 출력 양식(ERP)」 시트를 날짜마다 복사해 채우고 A4 2쪽(1쪽 1~56행, 2쪽 57~108행) PDF로 내보낸다.
// 확인대기·확인완료 건을 쓰고(작성중·반려·삭제 제외), 같은 날 여러 건은 작성 순서대로 합친다. 직원 수는 그날 건 중 최댓값.
// 인원 누계는 OPS_RPT_START부터. ERP를 쓰기 전 날짜는 OPS_RPT_PRE(수기 작업일보 값)로 채운다.
const OPS_RPT_FOLDER = '1_46-WOzKuUlXFYFRdKG9YBsGVmcylY95'; // 00 착공관련 서류\작업일보 — 그 안에 「ERP출력\YYYY-MM」 폴더를 만든다
const OPS_RPT_START = '2026-11-01';
const OPS_RPT_MAXDAYS = 62;
const OPS_RPT_PRE = { // ERP 입력 전·누락일(11월 수기 작업일보 기준). ERP에 그날 건이 있으면 ERP가 우선
  '2026-11-01': { memo: '휴무', staff: 0, weather: '맑음' },
  '2026-11-02': { memo: '현장사무실 개설 준비', staff: 1 },
  '2026-11-03': { memo: '현장사무실 개설 및 비품반입\n설계도서 검토', staff: 3 },
  '2026-11-04': { memo: '현장사무실 비품 반입 및 정리', staff: 3 },
  '2026-11-05': { memo: '현장사무실 비품정리', staff: 3 },
  '2026-11-06': { memo: '', staff: 3 },
  '2026-11-08': { memo: '휴무', staff: 0 },
  '2026-11-09': { memo: '설계도면 검토 및 착공서류 준비\n장성현장 현장답사', staff: 3 },
  '2026-11-14': { memo: '휴무', staff: 0 },
  '2026-11-15': { memo: '휴무', staff: 0 }
};
const OPS_RPT_LINES = 12, OPS_RPT_NOTES = 5, OPS_RPT_WRAP = 64;

function opsRptWidth_(s) { let w = 0; for (let i = 0; i < s.length; i++) w += /[ᄀ-ᇿ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(s.charAt(i)) ? 2 : 1; return w; }
function opsRptDepth_(t) { const d = []; let k = 0; for (let i = 0; i < t.length; i++) { const c = t.charAt(i); if (c === ')' || c === ']') k = Math.max(0, k - 1); d.push(k); if (c === '(' || c === '[') k++; } return d; }
/** 작업내용 한 건을 항목으로 나눈다: 「1. 2. 3.」 번호 → 없으면 문장 끝(「. 」)·괄호 뒤 새 항목. 괄호 안은 나누지 않는다. */
function opsRptItems_(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim(); if (!t) return [];
  const dep = opsRptDepth_(t);
  let re = /(\d{1,2})\.\s?(?=\S)/g, m; const seq = []; let want = 1;
  while ((m = re.exec(t))) {
    const prev = m.index > 0 ? t.charAt(m.index - 1) : '';
    if (/[\d#,~.]/.test(prev) || dep[m.index]) continue;
    if (Number(m[1]) === want && (m.index === 0 || want > 1)) { seq.push(m.index); want++; }
  }
  if (seq.length >= 2) return seq.map(function (a, i) { return t.slice(a, i + 1 < seq.length ? seq[i + 1] : t.length).trim().replace(/,$/, ''); }).filter(String);
  const cuts = [];
  re = /\.\s+(?=\S)/g;
  while ((m = re.exec(t))) { if (!dep[m.index] && !(m.index > 0 && /\d/.test(t.charAt(m.index - 1)))) cuts.push(m.index + m[0].length); }
  re = /\)\s+(?=[^\s(])/g;
  while ((m = re.exec(t))) {
    const end = m.index + m[0].length, nxt = t.slice(end).split(' ')[0];
    if (!dep[m.index] && !/,$/.test(nxt) && t.length - end >= 6) cuts.push(end);
  }
  const cs = cuts.filter(function (c, i, a) { return c > 0 && c < t.length && a.indexOf(c) === i; }).sort(function (a, b) { return a - b; });
  const bounds = [0].concat(cs, [t.length]), out = [];
  for (let i = 0; i + 1 < bounds.length; i++) {
    let p = t.slice(bounds[i], bounds[i + 1]).trim(); if (!p) continue;
    p = /\.$/.test(p) && !/\d\.$/.test(p) ? p.slice(0, -1) : p.replace(/,$/, '');
    out.push(p);
  }
  return out;
}
function opsRptWrap_(item, w) {
  w = w || OPS_RPT_WRAP; const out = []; let cur = '';
  String(item).split(/(\s+)/).forEach(function (tok) {
    if (opsRptWidth_(cur + tok) > w && cur.trim()) { out.push(cur.replace(/\s+$/, '')); cur = '   ' + tok.replace(/^\s+/, ''); } else cur += tok;
  });
  if (cur.trim()) out.push(cur.replace(/\s+$/, ''));
  return out;
}
function opsRptDow_(d) { const p = d.split('-'); return '일월화수목금토'.charAt(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay()); }
function opsRptMonthEnd_(ym) { const y = +ym.slice(0, 4), mo = +ym.slice(5, 7); return ym + '-' + ('0' + new Date(Date.UTC(y, mo, 0)).getUTCDate()).slice(-2); }
/** 계획 공정률(누계 %): 「공정보할」 시트 월 누계를 그 달 안에서 날짜 비례로 나눈다. */
function opsRptPlanPct_(d, mon) {
  const ym = d.slice(0, 7); let prev = 0, cur = null;
  mon.forEach(function (r) { if (r[0] < ym) prev = r[2]; if (r[0] === ym) cur = r[2]; });
  if (cur === null) return null;
  const days = +opsRptMonthEnd_(ym).slice(8), day = +d.slice(8);
  return prev + (cur - prev) * day / days;
}
function opsRptMon_() {
  const out = [];
  try {
    const sm = getDb_().getSheetByName(SHEET_MON);
    if (sm && sm.getLastRow() >= 2) sm.getRange(2, 1, sm.getLastRow() - 1, 3).getValues().forEach(function (r) {
      const m = cellStr_(r[0]), c = Number(r[2]); if (/^\d{4}-\d{2}$/.test(m) && isFinite(c)) out.push([m, 0, c]);
    });
  } catch (e) { }
  return out.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
}
/** 날짜별 일보 묶음: {lines, notes, weather, staff, worker, safety, src} */
function opsRptDays_(onlyDone, to) {
  const rows = opsRows_(ensureOpsSheet_(getDb_())).filter(function (o) {
    return (o.status === OST.DONE || (!onlyDone && o.status === OST.WAIT)) && isYmd_(o.date) && o.date >= OPS_RPT_START && o.date <= to;
  }).sort(function (a, b) { return (a.date + a.created) < (b.date + b.created) ? -1 : 1; });
  const by = {};
  rows.forEach(function (o) {
    const x = by[o.date] || (by[o.date] = { items: [], equip: [], weather: '', staff: 0, worker: 0, safety: 0, src: 'erp', n: 0 });
    opsRptItems_(o.memo).forEach(function (it) { if (x.items.indexOf(it) < 0) x.items.push(it); });
    if (String(o.equip || '').trim()) x.equip.push(String(o.equip).trim());
    if (!x.weather && o.weather) x.weather = o.weather;
    x.staff = Math.max(x.staff, Number(o.staff) || 0); x.worker = Math.max(x.worker, Number(o.worker) || 0); x.safety = Math.max(x.safety, Number(o.safety) || 0); x.n++;
  });
  Object.keys(OPS_RPT_PRE).forEach(function (d) {
    if (by[d] || d > to) return; const p = OPS_RPT_PRE[d];
    by[d] = { items: p.memo ? p.memo.split('\n') : [], equip: [], weather: p.weather || '', staff: p.staff || 0, worker: 0, safety: 0, src: 'pre', n: 0 };
  });
  Object.keys(by).forEach(function (d) {
    const x = by[d], lines = [];
    x.items.forEach(function (it) { opsRptWrap_(it).forEach(function (l) { lines.push(l); }); });
    x.lines = lines.slice(0, OPS_RPT_LINES);
    x.notes = lines.slice(OPS_RPT_LINES).map(function (l) { return '작업내용(계속) ' + l.trim(); });
    x.equip.forEach(function (e) { opsRptWrap_('장비·자재: ' + e, 80).forEach(function (l) { x.notes.push(l); }); });
    x.notes = x.notes.slice(0, OPS_RPT_NOTES);
  });
  return by;
}
function opsRptPct_(v) { return v === null || v === undefined ? '' : (Math.round(v * 100) / 100).toFixed(2) + '%'; }

/** 양식 시트(1~108행, A~O열)에 하루치 값을 넣는다. 셀 위치는 「11월 작업일보 양식.xlsx」와 같다. */
function opsRptFill_(sh, d, by, mon) {
  const x = by[d] || null, prevD = ymdAdd_(d, -1), px = by[prevD] || null;
  const cum = { staff: 0, worker: 0, safety: 0 };
  Object.keys(by).forEach(function (k) { if (k < d) { cum.staff += by[k].staff; cum.worker += by[k].worker; cum.safety += by[k].safety; } });
  const holi = function (k) { return dashHoliday_(k) || opsRptDow_(k) === '일'; };
  const linesOf = function (y, k) { return y ? y.lines : (holi(k) ? ['휴무'] : []); };
  const col = function (arr, n) { const out = []; for (let i = 0; i < n; i++) out.push([arr[i] || '']); return out; };
  const plan = opsRptPlanPct_(d, mon);
  sh.getRange('C5').setValue(plan === null ? '' : Math.round(plan * 100) / 10000).setNumberFormat('0.00%');
  sh.getRange('J8').setValue(d.slice(0, 4) + '년 ' + d.slice(5, 7) + '월 ' + d.slice(8, 10) + '일 (' + opsRptDow_(d) + '요일)');
  sh.getRange('N8').setValue('날씨: ' + (x && x.weather ? x.weather : ''));
  sh.getRange('C11:C22').setValues(col(linesOf(px, prevD), OPS_RPT_LINES));
  sh.getRange('I11:I22').setValues(col(linesOf(x, d), OPS_RPT_LINES));
  sh.getRange('C24:C28').setValues(col(px ? px.notes : [], OPS_RPT_NOTES));
  sh.getRange('I24:I28').setValues(col(x ? x.notes : [], OPS_RPT_NOTES));
  const ppl = function (row, k) {
    const today = x ? x[k] : 0;
    sh.getRange('C' + row + ':E' + row).setValues([[cum[k], today || '', cum[k] + today]]);
  };
  ppl(87, 'staff'); ppl(89, 'worker');
  if (cum.safety || (x && x.safety)) { sh.getRange('A95').setValue('열차감시원·신호수'); ppl(95, 'safety'); }
}

const OPS_RPT_TPL = '1WAzDwQDFddqBGzoxaawV2-zDmpfRdnG33CzChjYIM-Y'; // 「작업일보 출력 양식(ERP)」 구글 시트(00 착공관련 서류\작업일보). 1장 = 108행 × A~O열
/** 날짜마다 양식 탭을 복사해 값을 넣고 1쪽(1~56행)·2쪽(57~108행)으로 나눈 임시 시트를 A4 PDF로 내보낸다. 임시 시트는 지운다. */
function opsRptPdf_(days, by, mon) {
  const tpl = SpreadsheetApp.openById(OPS_RPT_TPL).getSheets()[0];
  const tmp = SpreadsheetApp.create('작업일보_출력_임시_' + nowStr_().replace(/\D/g, ''));
  try {
    const first = tmp.getSheets()[0];
    days.forEach(function (d) {
      const p1 = tpl.copyTo(tmp).setName(d + ' (1)');
      if (p1.getMaxColumns() > 15) p1.deleteColumns(16, p1.getMaxColumns() - 15);
      if (p1.getMaxRows() > 108) p1.deleteRows(109, p1.getMaxRows() - 108);
      opsRptFill_(p1, d, by, mon);
      SpreadsheetApp.flush();
      const p2 = p1.copyTo(tmp).setName(d + ' (2)');
      try { p2.getImages().forEach(function (im) { im.remove(); }); } catch (e) { } // 도장은 1쪽에만
      p1.deleteRows(57, 52); p2.deleteRows(1, 56);
    });
    tmp.deleteSheet(first);
    SpreadsheetApp.flush();
    const url = 'https://docs.google.com/spreadsheets/d/' + tmp.getId() + '/export?format=pdf&size=A4&portrait=true&fitw=true&gridlines=false&printtitle=false&sheetnames=false&pagenum=UNDEFINED&fzr=false&horizontal_alignment=CENTER&vertical_alignment=TOP&top_margin=0.5&bottom_margin=0.5&left_margin=0.45&right_margin=0.45';
    const res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('PDF 내보내기 실패 ' + res.getResponseCode());
    return res.getBlob();
  } finally {
    try { DriveApp.getFileById(tmp.getId()).setTrashed(true); } catch (e) { }
  }
}

function opsRptFolder_(ym) {
  const root = DriveApp.getFolderById(OPS_RPT_FOLDER);
  const sub = function (parent, name) { const it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); };
  return sub(sub(root, 'ERP출력'), ym);
}

/** 작업일보 출력: mode = day(기본)|range|month. 받은 기간 중 일보가 있는 날(휴무 기록 포함)만 쪽을 만든다. */
function opsReport_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, today = nowStr_().slice(0, 10), mode = ['day', 'range', 'month'].indexOf(String(req.mode)) >= 0 ? String(req.mode) : 'day';
  let from, to;
  if (mode === 'month') {
    const ym = String(req.month || today.slice(0, 7)); if (!/^\d{4}-\d{2}$/.test(ym)) return fail_('PARAM', '월을 YYYY-MM으로 보내 주세요.');
    from = ym + '-01'; to = opsRptMonthEnd_(ym); if (to > today) to = today;
  } else if (mode === 'range') {
    from = String(req.from || ''); to = String(req.to || '');
    if (!isYmd_(from) || !isYmd_(to) || from > to) return fail_('PARAM', '시작일과 종료일을 확인해 주세요.');
    if (to > today) to = today;
  } else {
    from = to = String(req.date || today); if (!isYmd_(from)) return fail_('PARAM', '날짜를 확인해 주세요.');
    if (from > today) return fail_('PARAM', '오늘 이후 날짜는 출력할 수 없습니다.');
  }
  if (from < OPS_RPT_START) from = OPS_RPT_START;
  if (from > to) return fail_('PARAM', '출력할 날짜가 없습니다.');
  const span = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  if (span > OPS_RPT_MAXDAYS) return fail_('PARAM', '한 번에 ' + OPS_RPT_MAXDAYS + '일까지 출력할 수 있습니다.');
  const by = opsRptDays_(!!req.onlyDone, to), mon = opsRptMon_(), days = [];
  for (let d = from; d <= to; d = ymdAdd_(d, 1)) if (mode === 'day' || by[d]) days.push(d);
  if (!days.length) return fail_('EMPTY', from + ' ~ ' + to + ' 기간에 출력할 작업일보가 없습니다.');
  const name = '작업일보_' + (mode === 'day' ? from : mode === 'month' ? from.slice(0, 7) + (to < opsRptMonthEnd_(from.slice(0, 7)) ? '(~' + to.slice(5) + ')' : '') : from + '~' + to) + (req.onlyDone ? '_확인완료' : '') + '.pdf';
  let blob;
  try { blob = opsRptPdf_(days, by, mon).setName(name); } catch (e) { return fail_('PDF', '작업일보 PDF를 만들지 못했습니다. (' + e.message + ')'); }
  let url = '';
  try { const f = opsRptFolder_(from.slice(0, 7)).createFile(blob); url = 'https://drive.google.com/file/d/' + f.getId() + '/view'; } catch (e) { url = ''; }
  audit_(me.id, 'opsReport ' + mode + ' ' + from + '~' + to, 'OK ' + days.length + '일');
  const bytes = blob.getBytes();
  return { ok: true, name: name, url: url, days: days.length, from: from, to: to, b64: bytes.length <= 8 * 1024 * 1024 ? Utilities.base64Encode(bytes) : '' };
}

/** 본사 제출·확인 표시. 제출: 현장소장·공무, 확인: 현장소장, 취소: 현장소장(사유 필수). 마감된 달만. */
function hqMonth_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const ym = String(req.ym || ''), step = String(req.step || ''), note = cleanText_(req.note, 200);
  if (HQ_STEPS.indexOf(step) < 0) return fail_('PARAM', '처리 단계를 알 수 없습니다.');
  if (step === '제출' && me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '현장소장과 공무만 본사 제출을 표시할 수 있습니다.');
  if (step !== '제출' && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 본사 확인·취소를 표시할 수 있습니다.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getDb_();
    if (!isClosed_(closedMonths_(), ym)) return fail_('STATE', ym + '은(는) 마감된 달이 아닙니다. 마감한 뒤에 본사 제출을 표시할 수 있습니다.');
    const cur = hqState_(ym).state;
    if (step === '제출' && cur) return fail_('STATE', ym + '은(는) 이미 본사 ' + cur + ' 상태입니다.');
    if (step === '확인' && cur !== '제출') return fail_('STATE', cur === '확인' ? '이미 본사 확인으로 표시되어 있습니다.' : '본사 제출을 먼저 표시해야 합니다.');
    if (step === '취소') {
      if (!cur) return fail_('STATE', '취소할 본사 제출 표시가 없습니다.');
      if (note.length < 2) return fail_('PARAM', '취소하는 사유를 적어 주세요.');
    }
    ensureHqSheet_(ss).appendRow([ym, step, me.name, nowStr_(), note]);
    audit_(me.id, '본사' + step, ym + (note ? ' / ' + note : ''));
    return { ok: true, closed: closedMonths_(true) };
  } finally {
    lock.releaseLock();
  }
}

/** 월 마감(현장소장만). 마감하면 그 달 청구분은 승인·검토 처리가 막히고, 늦게 나온 영수증은 누락분으로 다음 달에 올린다. */
function closeMonth_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 월 마감을 할 수 있습니다.');
  const ym = String(req.ym || '');
  if (!/^\d{4}-\d{2}$/.test(ym) || ym < '2026-01' || ym > nowStr_().slice(0, 7) || Number(ym.slice(5)) < 1 || Number(ym.slice(5)) > 12) return fail_('PARAM', '마감할 달을 올바르게 선택해 주세요. (아직 오지 않은 달은 마감할 수 없습니다.)');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getDb_();
    if (isClosed_(closedMonths_(), ym)) return fail_('STATE', ym + '은(는) 이미 마감되었습니다.');
    const rows = expRows_(ensureExpSheet_(ss)).filter(function (o) { return o.status !== ST.DEL && expClaimMonth_(o) === ym; });
    const done = rows.filter(function (o) { return o.status === ST.DONE; });
    const total = done.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0);
    const at = nowStr_();
    ensureCloseSheet_(ss).appendRow([ym, '마감', me.name, at, String(done.length), String(total), '']);
    audit_(me.id, '월마감', ym + ' / 승인 ' + done.length + '건 ' + total + '원 / 미승인 ' + (rows.length - done.length) + '건');
    return { ok: true, closed: closedMonths_(true), count: done.length, total: total, pending: rows.length - done.length };
  } finally {
    lock.releaseLock();
  }
}

function reopenMonth_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 마감을 해제할 수 있습니다.');
  const ym = String(req.ym || '');
  const reason = cleanText_(req.reason, 200);
  if (reason.length < 2) return fail_('PARAM', '마감을 해제하는 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getDb_();
    if (!isClosed_(closedMonths_(), ym)) return fail_('STATE', ym + '은(는) 마감된 달이 아닙니다.');
    ensureCloseSheet_(ss).appendRow([ym, '해제', me.name, nowStr_(), '', '', reason]);
    if (hqState_(ym).state) ensureHqSheet_(ss).appendRow([ym, '취소', me.name, nowStr_(), '마감 해제로 초기화']);
    audit_(me.id, '마감해제', ym + ' / ' + reason);
    return { ok: true, closed: closedMonths_(true) };
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── 차량운행일지 (개인차량 주유비 지원, v2.42) ─────────────────────────────
// 직원이 날짜·출발/도착 계기판을 적으면 주행거리·지원금액이 서버에서 계산되어 그대로 저장된다(수식이 아니라 값으로 저장).
// 단가는 '차량단가설정' 시트의 리터당단가÷기준연비를 10원 단위로 반올림한 값(현장소장만 수정). 월마감은 경비 마감과 같은 방식(연월별 마지막 줄).
const SHEET_MILE = '차량운행';
const SHEET_MILE_CFG = '차량단가설정';
const SHEET_MILE_CLOSE = '차량마감';
const MILE_FIELDS = [['id', 'ID'], ['date', '날짜'], ['authorId', '작성자ID'], ['author', '작성자'], ['plate', '차량번호'], ['purpose', '용무'],
  ['from', '출발지'], ['to', '도착지'], ['startOdo', '출발계기판'], ['endOdo', '도착계기판'], ['km', '주행거리'], ['rate', '단가'], ['amount', '지원금액'],
  ['status', '상태'], ['created', '작성일시'], ['updated', '수정일시']];
const MILE_HEADERS = MILE_FIELDS.map(function (f) { return f[1]; });
const MST = { DONE: '등록', DEL: '삭제' };
const MILE_CFG_DEFAULT = { literPrice: 1830, econ: 10 }; // 리터당 단가(원/L) · 기준연비(km/L) — 2026-11-28 현장소장 확인값

function ensureMileSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_MILE);
  if (!sh) {
    sh = ss.insertSheet(SHEET_MILE);
    sh.getRange(1, 1, sh.getMaxRows(), MILE_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, MILE_HEADERS.length).setValues([MILE_HEADERS]);
  }
  return sh;
}

function ensureMileCfgSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_MILE_CFG);
  if (!sh) {
    sh = ss.insertSheet(SHEET_MILE_CFG);
    sh.getRange(1, 1, 1, 4).setValues([['키', '값', '수정일시', '수정자']]);
    sh.getRange(2, 1, 2, 4).setValues([['리터당단가', String(MILE_CFG_DEFAULT.literPrice), nowStr_(), '(초기값)'], ['기준연비', String(MILE_CFG_DEFAULT.econ), nowStr_(), '(초기값)']]);
  }
  return sh;
}

function ensureMileCloseSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_MILE_CLOSE);
  if (!sh) {
    sh = ss.insertSheet(SHEET_MILE_CLOSE);
    sh.getRange(1, 1, sh.getMaxRows(), CLOSE_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, CLOSE_HEADERS.length).setValues([CLOSE_HEADERS]);
  }
  return sh;
}

function mileCfg_() {
  const sh = ensureMileCfgSheet_(getDb_());
  const last = sh.getLastRow();
  const cfg = { literPrice: MILE_CFG_DEFAULT.literPrice, econ: MILE_CFG_DEFAULT.econ, updated: '', by: '' };
  if (last >= 2) {
    sh.getRange(2, 1, last - 1, 4).getValues().forEach(function (r) {
      if (String(r[0]) === '리터당단가') { cfg.literPrice = Number(r[1]) || cfg.literPrice; cfg.updated = String(r[2] || ''); cfg.by = String(r[3] || ''); }
      if (String(r[0]) === '기준연비') cfg.econ = Number(r[1]) || cfg.econ;
    });
  }
  cfg.rate = Math.max(10, Math.round(cfg.literPrice / cfg.econ / 10) * 10);
  return cfg;
}

function mileCfgPublic_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const c = mileCfg_();
  return { ok: true, literPrice: c.literPrice, econ: c.econ, rate: c.rate, updated: c.updated, by: c.by, canEdit: g.s.role === MANAGER_ROLE };
}

/** req: { token, literPrice, econ } — 현장소장만. */
function saveMileCfg_(req) {
  const g = requireManager_(req); if (g.err) return g.err;
  const lp = Number(req.literPrice), ec = Number(req.econ);
  if (!isFinite(lp) || lp < 500 || lp > 5000) return fail_('PARAM', '리터당 단가는 500~5,000원 사이로 입력해 주세요.');
  if (!isFinite(ec) || ec < 3 || ec > 30) return fail_('PARAM', '기준 연비는 3~30km/L 사이로 입력해 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureMileCfgSheet_(getDb_());
    const last = sh.getLastRow();
    const at = nowStr_();
    const rows = last >= 2 ? sh.getRange(2, 1, last - 1, 4).getValues() : [];
    let lpRow = 0, ecRow = 0;
    rows.forEach(function (r, i) { if (String(r[0]) === '리터당단가') lpRow = i + 2; if (String(r[0]) === '기준연비') ecRow = i + 2; });
    if (lpRow) sh.getRange(lpRow, 2, 1, 3).setValues([[String(Math.round(lp)), at, g.s.name]]); else sh.appendRow(['리터당단가', String(Math.round(lp)), at, g.s.name]);
    if (ecRow) sh.getRange(ecRow, 2, 1, 3).setValues([[String(ec), at, g.s.name]]); else sh.appendRow(['기준연비', String(ec), at, g.s.name]);
    audit_(g.s.id, '차량단가수정', '리터당단가 ' + Math.round(lp) + '원 · 기준연비 ' + ec + 'km/L');
    return { ok: true, cfg: mileCfg_() };
  } finally {
    lock.releaseLock();
  }
}

function mileRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, MILE_HEADERS.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    MILE_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] === null || r[k] === undefined ? '' : String(r[k]); });
    return o;
  });
}

function mileWrite_(sh, o, rowNo) {
  o.updated = nowStr_();
  const arr = MILE_FIELDS.map(function (f) { return o[f[0]] === undefined || o[f[0]] === null ? '' : String(o[f[0]]); });
  const row = rowNo || (sh.getLastRow() + 1);
  sh.getRange(row, 1, 1, MILE_HEADERS.length).setNumberFormat('@');
  sh.getRange(row, 1, 1, MILE_HEADERS.length).setValues([arr]);
  o._row = row;
}

function mileFind_(sh, id) {
  const rows = mileRows_(sh);
  for (let i = 0; i < rows.length; i++) if (rows[i].id === id && rows[i].status !== MST.DEL) return rows[i];
  return null;
}

function milePublic_(o) {
  return {
    id: o.id, date: o.date, authorId: o.authorId, author: o.author, plate: o.plate, purpose: o.purpose, from: o.from, to: o.to,
    startOdo: Number(o.startOdo) || 0, endOdo: Number(o.endOdo) || 0, km: Number(o.km) || 0, rate: Number(o.rate) || 0, amount: Number(o.amount) || 0,
    created: o.created, updated: o.updated
  };
}

function mileClosedMonths_() {
  const sh = ensureMileCloseSheet_(getDb_());
  const last = sh.getLastRow();
  if (last < 2) return [];
  const latest = {};
  sh.getRange(2, 1, last - 1, CLOSE_HEADERS.length).getValues().forEach(function (r) { latest[String(r[0])] = r; });
  return Object.keys(latest).sort().filter(function (ym) { return String(latest[ym][1]) === '마감'; }).map(function (ym) {
    const r = latest[ym];
    return { ym: ym, by: String(r[2]), at: String(r[3]), count: Number(r[4]) || 0, total: Number(r[5]) || 0 };
  });
}
function mileIsClosed_(ym) { return mileClosedMonths_().some(function (c) { return c.ym === ym; }); }

/** 차량운행 항목 확인. */
function mileValidate_(p) {
  const v = {};
  v.date = cleanText_(p.date, 10);
  if (!validDate_(v.date)) return { err: fail_('PARAM', '날짜를 올바르게 입력해 주세요.') };
  if (v.date > nowStr_().slice(0, 10)) return { err: fail_('PARAM', '오늘 이후 날짜는 입력할 수 없습니다.') };
  if (v.date < '2026-01-01') return { err: fail_('PARAM', '날짜가 너무 오래되었습니다. 날짜를 확인해 주세요.') };
  v.plate = cleanText_(p.plate, 20);
  v.purpose = cleanText_(p.purpose, 100);
  if (v.purpose.length < 2) return { err: fail_('PARAM', '용무(출장 목적)를 입력해 주세요.') };
  v.from = cleanText_(p.from, 60);
  v.to = cleanText_(p.to, 60);
  const s = intOrNull_(p.startOdo), e = intOrNull_(p.endOdo);
  if (s === null || e === null) return { err: fail_('PARAM', '출발·도착 계기판(km)을 숫자로 입력해 주세요.') };
  if (e <= s) return { err: fail_('PARAM', '도착 계기판은 출발 계기판보다 커야 합니다.') };
  const km = e - s;
  if (km > 600) return { err: fail_('PARAM', '한 번 주행거리가 600km를 넘습니다. 계기판 값을 확인해 주세요.') };
  v.startOdo = s; v.endOdo = e; v.km = km;
  return { v: v };
}

function listMileage_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const sh = ensureMileSheet_(getDb_());
  const rows = mileRows_(sh).filter(function (o) { return o.status !== MST.DEL; });
  const ym = /^\d{4}-\d{2}$/.test(String(req.month || '')) ? String(req.month) : nowStr_().slice(0, 7);
  const all = me.role === MANAGER_ROLE && req.all;
  let out = rows.filter(function (o) { return o.date.slice(0, 7) === ym && (all || o.authorId === me.id); });
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
  const cfg = mileCfg_();
  return { ok: true, items: out.map(milePublic_), closed: mileClosedMonths_(), rate: cfg.rate, canSeeAll: me.role === MANAGER_ROLE, all: !!all, month: ym };
}

/** req: { token, date, plate, purpose, from, to, startOdo, endOdo } */
function saveMileage_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const chk = mileValidate_(req); if (chk.err) return chk.err;
  const v = chk.v;
  if (mileIsClosed_(v.date.slice(0, 7))) return fail_('STATE', v.date.slice(0, 7) + '은(는) 이미 마감된 달입니다. 현장소장에게 마감 해제를 요청해 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureMileSheet_(getDb_());
    const cfg = mileCfg_();
    const amount = v.km * cfg.rate;
    const ym = v.date.slice(0, 7).replace('-', '');
    const o = {
      id: 'MIL-' + ym + '-' + pad_(nextSeq_('MIL:' + ym), 4), date: v.date, authorId: me.id, author: me.name, plate: v.plate, purpose: v.purpose,
      from: v.from, to: v.to, startOdo: String(v.startOdo), endOdo: String(v.endOdo), km: String(v.km), rate: String(cfg.rate), amount: String(amount),
      status: MST.DONE, created: nowStr_()
    };
    mileWrite_(sh, o, null);
    audit_(me.id, '차량운행등록', o.id + ' / ' + v.date + ' / ' + v.km + 'km / ' + amount + '원');
    return { ok: true, item: milePublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** req: { token, id } — 쓴 사람 또는 현장소장만, 마감 전인 달만. */
function deleteMileage_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureMileSheet_(getDb_());
    const o = mileFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 기록입니다.');
    if (o.authorId !== me.id && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '본인이 쓴 기록 또는 현장소장만 지울 수 있습니다.');
    if (mileIsClosed_(o.date.slice(0, 7))) return fail_('STATE', '이미 마감된 달의 기록은 지울 수 없습니다.');
    o.status = MST.DEL;
    mileWrite_(sh, o, o._row);
    audit_(me.id, '차량운행삭제', o.id);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** 연월별 인원 합계(현장소장만). */
function mileMonthSummary_(req) {
  const g = requireManager_(req); if (g.err) return g.err;
  const ym = /^\d{4}-\d{2}$/.test(String(req.month || '')) ? String(req.month) : nowStr_().slice(0, 7);
  const rows = mileRows_(ensureMileSheet_(getDb_())).filter(function (o) { return o.status !== MST.DEL && o.date.slice(0, 7) === ym; });
  const by = {};
  rows.forEach(function (o) {
    const k = o.authorId;
    by[k] = by[k] || { name: o.author, km: 0, amount: 0, count: 0 };
    by[k].km += Number(o.km) || 0; by[k].amount += Number(o.amount) || 0; by[k].count += 1;
  });
  const total = rows.reduce(function (a, o) { return a + (Number(o.amount) || 0); }, 0);
  return {
    ok: true, ym: ym, count: rows.length, totalKm: rows.reduce(function (a, o) { return a + (Number(o.km) || 0); }, 0), total: total,
    byPerson: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.amount - a.amount; }),
    closed: mileClosedMonths_(), cfg: mileCfg_()
  };
}

/** 월 마감(현장소장만). 그 달의 모든 운행 기록을 확정하고, 마감 뒤에는 그 달 기록을 새로 쓰거나 지울 수 없다. */
function closeMileMonth_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 월 마감을 할 수 있습니다.');
  const ym = String(req.ym || '');
  if (!/^\d{4}-\d{2}$/.test(ym) || ym < '2026-01' || ym > nowStr_().slice(0, 7)) return fail_('PARAM', '마감할 달을 올바르게 선택해 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (mileIsClosed_(ym)) return fail_('STATE', ym + '은(는) 이미 마감되었습니다.');
    const rows = mileRows_(ensureMileSheet_(getDb_())).filter(function (o) { return o.status !== MST.DEL && o.date.slice(0, 7) === ym; });
    const total = rows.reduce(function (a, o) { return a + (Number(o.amount) || 0); }, 0);
    ensureMileCloseSheet_(getDb_()).appendRow([ym, '마감', me.name, nowStr_(), String(rows.length), String(total), '']);
    audit_(me.id, '차량운행월마감', ym + ' / ' + rows.length + '건 ' + total + '원');
    return { ok: true, closed: mileClosedMonths_(), count: rows.length, total: total };
  } finally {
    lock.releaseLock();
  }
}

function reopenMileMonth_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 마감을 해제할 수 있습니다.');
  const ym = String(req.ym || '');
  const reason = cleanText_(req.reason, 200);
  if (reason.length < 2) return fail_('PARAM', '마감을 해제하는 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (!mileIsClosed_(ym)) return fail_('STATE', ym + '은(는) 마감된 달이 아닙니다.');
    ensureMileCloseSheet_(getDb_()).appendRow([ym, '해제', me.name, nowStr_(), '', '', reason]);
    audit_(me.id, '차량운행마감해제', ym + ' / ' + reason);
    return { ok: true, closed: mileClosedMonths_() };
  } finally {
    lock.releaseLock();
  }
}

function getReceipt_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const sh = ensureExpSheet_(getDb_());
  const o = expFind_(sh, String(req.id || ''));
  if (!o) return fail_('NOT_FOUND', '없는 경비입니다.');
  const list = expReceiptsOf_(o);
  const r = list[Number(req.index)];
  if (!r) return fail_('NOT_FOUND', '없는 영수증입니다.');
  let blob;
  try { blob = DriveApp.getFileById(r.fid).getBlob(); } catch (e) { return fail_('NOT_FOUND', '영수증 파일을 찾을 수 없습니다.'); }
  return { ok: true, name: r.name, mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

// ───────────────────────────── 문서(품의·공문·접수) ─────────────────────────────
const SHEET_DOC = '문서';
const DOC_KINDS = ['품의', '공문', '접수'];
const DST = { DRAFT: '작성중', REVIEW: '검토대기', APPROVAL: '승인대기', DONE: '확정', REJECT: '반려', VOID: '결번', RECV: '접수',
  TAKEN: '번호발급', SENT: '발송' }; // v2.35: 한글로 따로 써서 CPMS로 보내는 공문 — 번호만 받은 상태 / 발송을 기록한 상태
const DOC_SEND_ROOT = '1TBav2JZBLtP5vNk5ykiQPsUO3j2FSDI0'; // 발신 폴더
const DOC_RECV_ROOT = '18_1g88ZsoicYAQSHGlUY079loV6XGRPp'; // 수신 폴더
const DOC_TEMPLATE = { '품의': '1tVgu9H9z9f1hNVgyFr0lDNQw1H4L_ZmZBz04e3hlpfM', '공문': '1SmleUL-mt_QXACyVUa7hRrC53gkHDiQWw2KK9vkgp8Y' };
const DOC_FIELDS = [['id', 'ID'], ['docNo', '문서번호'], ['kind', '구분'], ['date', '일자'], ['party', '수신·발신처'], ['title', '제목'], ['status', '상태'],
  ['due', '회신기한'], ['replied', '회신여부'], ['link', '문서링크'], ['docId', '문서ID'], ['folderId', '폴더ID'], ['pdf', '확정PDF'], ['ref', '참조'],
  ['summary', '본문요지'], ['attach', '붙임'], ['note', '비고'], ['authorId', '작성자ID'], ['author', '작성자'], ['reviewer', '검토자'], ['reviewedAt', '검토일시'],
  ['approver', '승인자'], ['approvedAt', '승인일시'], ['reason', '반려사유'], ['hq', '본사상태'], ['hqBy', '본사처리자'], ['hqAt', '본사처리일시'],
  ['hqSubmitAt', '본사제출일시'], ['hqNote', '본사메모'], ['created', '작성일시'], ['updated', '수정일시'], ['cat', '문서구분'], ['amount', '집행금액'], ['gapji', '갑지PDF'], ['files', '첨부파일'], ['seal', '문서해시'], ['mail', '본사메일'], ['rev', '개정차수'], ['revs', '개정이력'],
  ['ext', '번호만발급'], ['cpmsNo', 'CPMS번호'], ['sentAt', '발송일']]; // v2.35: 맨 뒤에만 추가. 번호만발급=Y는 ERP에서 본문을 만들지 않고 번호만 받은 공문
// 문서구분(갑지의 분류): 품의와 공문에만 있다. 이름만 저장한다.
const DOC_CATS = { '품의': ['현장품의', '본사품의', '변경품의'], '공문': ['본사문서', '대관공문', '안전점검', '기타'] };
const DOC_HEADERS = DOC_FIELDS.map(function (f) { return f[1]; });

let docSheetChecked_ = false;
function ensureDocSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_DOC);
  if (!sh) {
    sh = ss.insertSheet(SHEET_DOC);
    sh.getRange(1, 1, sh.getMaxRows(), DOC_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, DOC_HEADERS.length).setValues([DOC_HEADERS]);
    docSheetChecked_ = true;
  } else if (!docSheetChecked_) {
    // 칸이 늘어난 버전으로 올라오면 머리글과 열을 덧붙인다 (기존 자료는 건드리지 않는다)
    const have = sh.getLastColumn();
    if (have < DOC_HEADERS.length) {
      if (sh.getMaxColumns() < DOC_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), DOC_HEADERS.length - sh.getMaxColumns());
      const n = DOC_HEADERS.length - have;
      sh.getRange(1, have + 1, sh.getMaxRows(), n).setNumberFormat('@');
      sh.getRange(1, have + 1, 1, n).setValues([DOC_HEADERS.slice(have)]);
    }
    docSheetChecked_ = true;
  }
  return sh;
}

function docRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, DOC_HEADERS.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    DOC_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] === null || r[k] === undefined ? '' : String(r[k]); });
    return o;
  });
}

function docWrite_(sh, o, rowNo) {
  o.updated = nowStr_();
  const arr = DOC_FIELDS.map(function (f) { return o[f[0]] === undefined || o[f[0]] === null ? '' : String(o[f[0]]); });
  const row = rowNo || (sh.getLastRow() + 1);
  sh.getRange(row, 1, 1, DOC_HEADERS.length).setNumberFormat('@');
  sh.getRange(row, 1, 1, DOC_HEADERS.length).setValues([arr]);
  o._row = row;
}

function docFind_(sh, id) {
  const rows = docRows_(sh);
  for (let i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i];
  return null;
}

function docUrl_(id) { return id ? 'https://docs.google.com/document/d/' + id + '/edit' : ''; }
function folderUrl_(id) { return id ? 'https://drive.google.com/drive/folders/' + id : ''; }

function docPublic_(o) {
  return {
    id: o.id, docNo: o.docNo, kind: o.kind, date: o.date, party: o.party, title: o.title, status: o.status, due: o.due, replied: o.replied === 'Y',
    link: o.link, folderUrl: folderUrl_(o.folderId), pdf: o.pdf, ref: o.ref, summary: o.summary, attach: o.attach, note: o.note,
    authorId: o.authorId, author: o.author, reviewer: o.reviewer, reviewedAt: o.reviewedAt, approver: o.approver, approvedAt: o.approvedAt, reason: o.reason,
    hq: { state: o.hq, by: o.hqBy, at: o.hqAt, submitAt: o.hqSubmitAt, note: o.hqNote }, created: o.created, updated: o.updated, cat: o.cat, amount: o.amount, gapji: o.gapji,
    files: docFilesOf_(o).map(docFilePublic_), seal: o.seal || '', mail: docMailInfo_(o),
    ext: o.ext === 'Y', cpmsNo: o.cpmsNo || '', sentAt: o.sentAt || '',
    rev: docRevNo_(o), revs: docRevsOf_(o).map(function (r) { return { r: r.r, at: r.at, by: r.by, reason: r.reason, seal: r.seal, approvedAt: r.approvedAt, pdf: r.pdf, gapji: r.gapji, hq: r.hq, mail: r.mail, files: (r.files || []).map(function (f) { return { n: f.n, name: f.name, sha: f.sha }; }) }; })
  };
}

function cleanMulti_(v, max) { return String(v === undefined || v === null ? '' : v).replace(/\r/g, '').replace(/[\t ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max); }

/** 읽기만 한다(번호를 올리지 않는다). */
function peekSeq_(key) {
  const sh = ensureSheet_(getDb_(), SHEET_SEQ, ['키', '마지막번호']);
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const v = sh.getRange(2, 1, last - 1, 2).getValues();
  let n = 0;
  for (let i = 0; i < v.length; i++) if (String(v[i][0]) === key) n = Number(v[i][1]) || 0;
  return n;
}

/** 번호 일련이 n보다 작으면 n으로 올린다(이미 쓴 번호를 이어받을 때). */
function seqAtLeast_(key, n) {
  const sh = ensureSheet_(getDb_(), SHEET_SEQ, ['키', '마지막번호']);
  const last = sh.getLastRow();
  if (last >= 2) {
    const v = sh.getRange(2, 1, last - 1, 2).getValues();
    for (let i = 0; i < v.length; i++) if (String(v[i][0]) === key) {
      if ((Number(v[i][1]) || 0) < n) sh.getRange(i + 2, 2).setValues([[n]]);
      return;
    }
  }
  sh.appendRow([key, n]);
}

function managerUser_() {
  const rows = readUsers_(ensureUsersSheet_(getDb_()));
  for (let i = 0; i < rows.length; i++) if (rows[i][COL.role] === MANAGER_ROLE && rows[i][COL.active] === 'Y') return { id: String(rows[i][COL.id]), name: String(rows[i][COL.name]) };
  return { id: '', name: '' };
}

/** 문서대장에 이미 올라 있던 품의 3건을 한 번만 옮겨 담는다. */
function seedDocs_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('DOCS_SEEDED')) return;
  const sh = ensureDocSheet_(getDb_());
  const m = managerUser_();
  const at = nowStr_();
  const base = function (n, d, party, title, status, docId, folderId, note) {
    return { id: 'DOC-SEED-' + n, docNo: '호남-품의-2026-' + pad_(n, 3), kind: '품의', date: d, party: party, title: title, status: status, due: '', replied: '',
      link: docUrl_(docId), docId: docId, folderId: folderId, pdf: '', ref: '', summary: '', attach: '', note: note, authorId: m.id, author: m.name, reviewer: '', reviewedAt: '',
      approver: '', approvedAt: '', reason: '', hq: '', hqBy: '', hqAt: '', hqSubmitAt: '', hqNote: '', created: at, updated: at };
  };
  const a = base(1, '2026-11-02', '(본사)', '석면조사 용역 계약 체결의 건 (27번 전라선 109k310)', DST.DONE, '1yyWu81WTCLxa1udnodflazbym9wcU1mulYGOlG-SONE', '1Zv5yz-9gTTBqzWbhdl00asyHUR18W--L', '기존 문서대장 「결재중」 → 확정 + 본사 제출로 옮김. 품의서에 문서번호 미기재, 확정 시 기재');
  a.approver = m.name; a.approvedAt = '2026-11-02'; a.hq = '제출'; a.hqBy = m.name; a.hqAt = '2026-11-02'; a.hqSubmitAt = '2026-11-02';
  const b = base(2, '2026-11-03', '회장', '실행예산 승인의 건', DST.DRAFT, '1zqQQeUmS7PXHSCJ5vxdST0mgAJ1kVLK2PzJDVcmf5qE', '1A-4fdB-SEyspPu7WoXrrS51BhNpmfR87', '첨부: 실행예산서 엑셀(02_내역·원가)');
  const c = base(3, '2026-11-04', '', '스마트안전장비 구매', DST.DRAFT, '1FUCJnkhX6QulokF7fi06jlZSVFEKprgq_IPG_b_pw44', '1ybfHANMBvJ_Y8AR_1VoT-FN3i_5k0clJ', '폴더 자동 등록');
  [a, b, c].forEach(function (o) { docWrite_(sh, o); });
  seqAtLeast_('DOC:품의:2026', 3);
  props.setProperty('DOCS_SEEDED', 'Y');
}

function safeName_(t) { return String(t || '').replace(/[\\\/:*?"<>|#%]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 40); }

function ymdDots_(d) { return d.slice(0, 4) + '. ' + d.slice(5, 7) + '. ' + d.slice(8, 10) + '.'; }

/** 발신/수신 폴더 아래에 연-월 폴더와 번호_제목 폴더를 만들고, 품의·공문은 서식을 복사해 자리표시자를 채운다. 실패해도 번호는 남기고 warn 만 돌려준다. */
function docMakeFiles_(o) {
  const warn = [];
  let folder = null, name = o.docNo + '_' + safeName_(o.title);
  try {
    const root = DriveApp.getFolderById(o.kind === '접수' ? DOC_RECV_ROOT : DOC_SEND_ROOT);
    const ym = o.date.slice(0, 7);
    const it = root.getFoldersByName(ym);
    const ymF = it.hasNext() ? it.next() : root.createFolder(ym);
    folder = ymF.createFolder(name);
    o.folderId = folder.getId();
  } catch (e) { warn.push('드라이브 폴더를 만들지 못했습니다.'); }
  if (folder && o.kind !== '접수') {
    try {
      const copy = DriveApp.getFileById(DOC_TEMPLATE[o.kind]).makeCopy(name, folder);
      o.docId = copy.getId(); o.link = docUrl_(o.docId);
    } catch (e) { warn.push('서식을 복사하지 못했습니다.'); }
    if (o.docId) {
      let filled = false;
      try { filled = docFill_(o); } catch (e) { filled = false; }
      if (!filled) warn.push('문서 본문 자동 채움은 권한(구글 문서 편집)이 없어 건너뛰었습니다. 문서를 열어 {{ }} 칸을 직접 채워 주세요.');
    }
  }
  return warn;
}

/** 서식의 {{자리표시자}}를 채운다. 문서 편집 권한이 없으면 false. */
function docFill_(o) {
  if (typeof DocumentApp === 'undefined') return false;
  const map = o.kind === '품의'
    ? { '부제': '', '승인직위': '회 장', '문서번호': o.docNo, '기안일자': ymdDots_(o.date), '수신': o.party || '회장', '참조': o.ref, '건명': o.title, '본문': o.summary, '첨부': o.attach }
    : { '문서번호': o.docNo, '시행일자': ymdDots_(o.date), '수신': o.party, '참조': o.ref, '제목': o.title, '본문': o.summary, '붙임': o.attach };
  const doc = DocumentApp.openById(o.docId);
  const body = doc.getBody();
  Object.keys(map).forEach(function (k) { body.replaceText('\\{\\{' + k + '\\}\\}', String(map[k] || '').replace(/\$/g, '$$$$')); });
  doc.saveAndClose();
  return true;
}

/** 확정되면 문서를 PDF 로 같은 폴더에 남긴다. 실패하면 빈 값. */
function docMakePdf_(o) {
  if (!o.docId || !o.folderId) return '';
  try {
    const blob = DriveApp.getFileById(o.docId).getAs('application/pdf');
    blob.setName(o.docNo + '_' + safeName_(o.title) + docRevTag_(o) + '_확정.pdf');
    const f = DriveApp.getFolderById(o.folderId).createFile(blob);
    return 'https://drive.google.com/file/d/' + f.getId() + '/view';
  } catch (e) { return ''; }
}

// ───────────────────────────── 갑지 PDF ─────────────────────────────
const GJ_CAT_LONG = { '현장품의': '[현장품의] 하도급 기성 / 자재 반입 검수 품의', '본사품의': '[본사품의] 본사 예산·구매·외주·현장경비 발의', '변경품의': '[변경품의] 현장 실정보고 및 설계변경 승인 품의',
  '본사문서': '[본사문서] 본사 업무연락 / 현황보고 / 일반공문', '대관공문': '[대관공문] 감리단 / 국가철도공단 대관 발신공문', '안전점검': '[안전점검] 안전관리 / 작업계획서 / 재해예방 점검 보고', '기타': '[기타항목] 대외협조 / 민원회신 / 기타 일반문서' };
const GJ_MGR_DEFAULT = '임석인';

// ── 도장 이미지(스캔 도장) ──
// 이름 → 드라이브 PNG 파일 ID. 여기에 없는 사람이나 읽기 실패 때는 지금까지처럼 글자 도장(자동 인장)을 찍는다.
// 파일은 「직인_및_결재도장_보관함」 폴더에 있으며 공유 링크가 없다. 서버(스크립트 소유자)만 읽는다.
const STAMP_IMAGES = { '임석인': '1jqhlenI-JaXJHlP368ALEZjb4hAvFb5N' };
const STAMP_MAX_BYTES = 300 * 1024;
const STAMP_CACHE_ = {};
const STAMP_FOLDER = '10Em6J6DKTfON3d2CH5IKl8ujT51L6cRF'; // 직인_및_결재도장_보관함 (공유 링크 없음)
/** 이름 → 도장 파일 ID. 본인이 화면에서 올린 도장(스크립트 속성 STAMP_<로그인ID>)이 먼저, 없으면 STAMP_IMAGES. 같은 이름이 둘이면 쓰지 않는다. */
let stampIdx_ = null;
function stampFileId_(name) {
  name = String(name || '').trim(); if (!name) return '';
  if (!stampIdx_) {
    stampIdx_ = {};
    try {
      const props = PropertiesService.getScriptProperties().getProperties(), seen = {};
      readUsers_(ensureUsersSheet_(getDb_())).forEach(function (r) {
        const n = String(r[COL.name] || '').trim(); if (!n || r[COL.active] !== 'Y') return;
        seen[n] = (seen[n] || 0) + 1;
        const id = props['STAMP_' + r[COL.id]];
        if (id) stampIdx_[n] = id;
      });
      Object.keys(seen).forEach(function (n) { if (seen[n] > 1) delete stampIdx_[n]; });
    } catch (e) { stampIdx_ = {}; }
  }
  return stampIdx_[name] || STAMP_IMAGES[name] || '';
}
/** 도장 이미지를 base64 로 읽는다(한 번 실행 동안 캐시). 없거나 PNG 가 아니거나 크면 빈 문자열. */
function stampB64_(name) {
  const id = stampFileId_(name);
  if (!id) return '';
  if (Object.prototype.hasOwnProperty.call(STAMP_CACHE_, id)) return STAMP_CACHE_[id];
  let out = '';
  try {
    const blob = DriveApp.getFileById(id).getBlob();
    const bytes = blob.getBytes();
    if (blob.getContentType() === 'image/png' && bytes.length > 0 && bytes.length <= STAMP_MAX_BYTES) out = Utilities.base64Encode(bytes);
  } catch (e) { out = ''; }
  STAMP_CACHE_[id] = out;
  return out;
}

// ── 내 도장·서명: 본인이 직접 올리고 지운다 ──
function getMyStamp_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  return { ok: true, name: g.s.name, stamp: stampB64_(g.s.name) };
}
function saveMyStamp_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const b64 = String(req.data || '');
  if (!b64 || b64.length > Math.ceil(STAMP_MAX_BYTES / 3) * 4 + 4 || !/^[A-Za-z0-9+\/]+=*$/.test(b64)) return fail_('PARAM', '도장 이미지는 PNG, 300KB 이하만 올릴 수 있습니다.');
  let bytes; try { bytes = Utilities.base64Decode(b64); } catch (e) { return fail_('PARAM', '이미지를 읽지 못했습니다.'); }
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let k = 0; k < 8; k++) if (((bytes[k] + 256) % 256) !== sig[k]) return fail_('PARAM', 'PNG 이미지만 올릴 수 있습니다.');
  if (bytes.length > STAMP_MAX_BYTES) return fail_('PARAM', '도장 이미지는 300KB 이하만 올릴 수 있습니다.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const props = PropertiesService.getScriptProperties(), key = 'STAMP_' + g.s.id, old = props.getProperty(key);
    const f = DriveApp.getFolderById(STAMP_FOLDER).createFile(Utilities.newBlob(bytes, 'image/png', 'stamp_' + g.s.id + '.png'));
    props.setProperty(key, f.getId());
    if (old && old !== f.getId()) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) { } }
    stampIdx_ = null;
    audit_(g.s.id, '도장등록', g.s.name);
    return { ok: true };
  } catch (e) { return fail_('DRIVE', '도장을 저장하지 못했습니다. 잠시 후 다시 해 주세요.'); }
  finally { lock.releaseLock(); }
}
function deleteMyStamp_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const props = PropertiesService.getScriptProperties(), key = 'STAMP_' + g.s.id, old = props.getProperty(key);
  if (!old) return fail_('STATE', '직접 올린 도장이 없습니다.');
  props.deleteProperty(key);
  try { DriveApp.getFileById(old).setTrashed(true); } catch (e) { }
  stampIdx_ = null;
  audit_(g.s.id, '도장삭제', g.s.name);
  return { ok: true };
}

/** 화면 갑지 미리보기용 도장 이미지(base64). 로그인한 직원만 받는다. 없는 사람은 빠진다(화면이 글자 도장으로 대체). */
function getStamps_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const stamps = {};
  stampFileId_('-'); // 색인 만들기
  Object.keys(STAMP_IMAGES).concat(Object.keys(stampIdx_ || {})).forEach(function (n) { if (stamps[n]) return; const b = stampB64_(n); if (b) stamps[n] = b; });
  return { ok: true, stamps: stamps };
}

function gjEsc_(t) { return String(t === undefined || t === null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function gjSize_(n) { n = Number(n) || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
function gjMmdd_(s) { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(5, 7) + '/' + s.slice(8, 10) : ''; }

/** 화면의 갑지와 같은 내용을 표(table)로만 짠 HTML (PDF 변환기는 flex·grid 를 지원하지 않는다) */
function gapjiHtml_(o) {
  const hq = { state: o.hq, by: o.hqBy, at: o.hqAt };
  const drafted = o.status === DST.REVIEW || o.status === DST.APPROVAL || o.status === DST.DONE;
  const approver = o.status === DST.DONE ? o.approver : '';
  const ph = function (t) { return '<span style="color:#94a3b8;font-size:10px">' + gjEsc_(t) + '</span>'; };
  const seal = function (role, name) {
    const b64 = stampB64_(name);
    if (b64) return '<img src="data:image/png;base64,' + b64 + '" width="56" height="56" style="display:block;margin:0 auto">';
    return '<div style="width:50px;height:50px;border:2px solid #c81e1e;border-radius:25px;color:#c81e1e;font-weight:bold;text-align:center;margin:0 auto">' +
      '<div style="padding-top:9px;font-size:9px;line-height:11px">' + gjEsc_(role) + '<br><span style="font-size:11px">' + gjEsc_(String(name || '').slice(0, 4)) + '</span></div></div>';
  };
  const box = function (color, l1, l2) { return '<div style="border:2px solid ' + color + ';color:' + color + ';font-weight:bold;font-size:10px;padding:3px 2px;margin:0 auto;width:56px;text-align:center">' + gjEsc_(l1) + (l2 ? '<br>' + gjEsc_(l2) : '') + '</div>'; };
  const TH = 'border:1px solid #1e293b;background:#f1f5f9;font-weight:bold;text-align:center;padding:5px 4px;font-size:11px';
  const TD = 'border:1px solid #1e293b;padding:5px 7px;font-size:12px';
  const SC = 'border:1px solid #1e293b;text-align:center;vertical-align:middle;height:62px;width:70px';
  const SD = 'border:1px solid #1e293b;text-align:center;height:22px;font-size:10px;color:#334155';
  const heading = o.kind === '품의' ? '품 의 서 (기 안 문 갑 지)' : '공 문 (발 신 기 안 갑 지)';
  const mgrName = approver || GJ_MGR_DEFAULT;
  const party = o.party || (o.kind === '품의' ? '회장' : '');
  const summary = gjEsc_(o.summary).replace(/\r?\n/g, '<br>');
  const row = function (k, sub, v, style, thStyle) {
    return '<tr><th style="' + TH + ';width:92px;' + (thStyle || '') + '">' + gjEsc_(k) + (sub ? '<br><span style="font-weight:normal;font-size:9px;color:#64748b">' + gjEsc_(sub) + '</span>' : '') + '</th><td style="' + TD + ';' + (style || '') + '">' + v + '</td></tr>';
  };
  const vpCell = hq.state === '확인' ? box('#15803d', '확인', hq.by) : ph(hq.state === '제출' ? '회신대기' : '서명');
  const vpDate = hq.state === '확인' ? gjEsc_(gjMmdd_(hq.at)) : '&nbsp;';
  const h = [];
  h.push('<html><head><meta charset="utf-8"></head><body style="font-family:\'Malgun Gothic\',\'Nanum Gothic\',\'Noto Sans KR\',sans-serif;color:#0f172a;margin:0;padding:0"><div style="width:690px">');
  h.push('<div style="text-align:center;font-size:12px;font-weight:bold;color:#1e3a8a;margin-bottom:4px">[현장명: 호남고속선 정읍~광주송정 등 28개소 재해예방공사]</div>');
  h.push('<div style="text-align:center;font-size:23px;font-weight:bold;letter-spacing:4px;margin:0 0 18px 0;text-decoration:underline">' + gjEsc_(heading) + '</div>');
  h.push('<table style="width:100%;border-collapse:collapse;margin-bottom:14px"><tr><td style="vertical-align:top;width:34%;padding:0">');
  h.push('<table style="width:100%;border-collapse:collapse">');
  h.push(row('문서번호', '', gjEsc_(o.docNo) + (docRevNo_(o) > 0 ? '<br><span style="font-size:10px;color:#b45309">(개정 ' + docRevNo_(o) + ')</span>' : '')) + row('발신일자', '', gjEsc_(ymdDots_(o.date))) + row('문서구분', '', o.cat ? gjEsc_('[' + o.cat + ']') : ph('-')));
  h.push('</table></td><td style="width:2%"></td><td style="vertical-align:top;padding:0">');
  h.push('<table style="width:100%;border-collapse:collapse"><tr>');
  h.push('<th rowspan="3" style="' + TH + ';width:20px">결<br>재</th>');
  [['기 안', '(작성자)'], ['현장소장', '(현장대리인)'], ['부사장', '(본사 확인)'], ['회 장', '(본사 결재)']].forEach(function (x) { h.push('<th style="' + TH + '">' + x[0] + '<br><span style="font-weight:normal;font-size:9px">' + x[1] + '</span></th>'); });
  h.push('</tr><tr>');
  h.push('<td style="' + SC + '">' + (drafted && stampB64_(o.author) ? seal('기안', o.author) : '&nbsp;') + '</td>');
  h.push('<td style="' + SC + '">' + (approver ? seal('현장소장', approver) : ph(o.status === DST.APPROVAL ? '승인대기' : '미날인')) + '</td>');
  h.push('<td style="' + SC + '">' + vpCell + '</td><td style="' + SC + '">' + ph('서명') + '</td></tr><tr>');
  h.push('<td style="' + SD + '">' + (drafted && stampB64_(o.author) ? gjEsc_(gjMmdd_(o.date)) : '&nbsp;') + '</td>');
  h.push('<td style="' + SD + '">' + (approver ? gjEsc_(gjMmdd_(o.approvedAt)) : '&nbsp;') + '</td>');
  h.push('<td style="' + SD + '">' + vpDate + '</td><td style="' + SD + '">&nbsp;</td></tr></table>');
  h.push('</td></tr></table>');
  h.push('<table style="width:100%;border-collapse:collapse">');
  h.push(row('수 신 처', '', gjEsc_(party)));
  h.push(row('제 목', '', gjEsc_(o.title), 'font-weight:bold;font-size:13px'));
  if (o.kind === '품의') h.push(row('집행금액', '', gjEsc_(o.amount), 'font-weight:bold;color:#1d4ed8;height:24px'));
  h.push(row(o.kind === '품의' ? '기안요약' : '발신요약', '(표준갑지)', summary, 'height:260px;vertical-align:top;line-height:1.7;padding:10px', 'vertical-align:top;padding-top:12px'));
  const gfiles = docFilesOf_(o);
  let attachHtml = gjEsc_(o.attach);
  if (gfiles.length) {
    const T1 = 'border:1px solid #94a3b8;background:#f8fafc;font-size:9px;padding:2px', T2 = 'border:1px solid #94a3b8;font-size:9px;padding:2px';
    attachHtml += '<table style="width:100%;border-collapse:collapse;margin-top:6px"><tr><th style="' + T1 + ';width:22px">No</th><th style="' + T1 + '">파일명</th><th style="' + T1 + ';width:46px">크기</th><th style="' + T1 + ';width:300px">SHA-256</th></tr>';
    gfiles.forEach(function (f, k) {
      attachHtml += '<tr><td style="' + T2 + ';text-align:center">' + (k + 1) + '</td><td style="' + T2 + '">' + gjEsc_(f.name) + '</td><td style="' + T2 + ';text-align:right">' + gjEsc_(gjSize_(f.size)) + '</td><td style="' + T2 + ';font-size:7px;font-family:monospace;word-break:break-all">' + gjEsc_(f.sha) + '</td></tr>';
    });
    attachHtml += '</table>';
  }
  h.push(row(o.kind === '공문' ? '붙 임' : '붙임/첨부', '', attachHtml, 'height:40px'));
  h.push('</table>');
  h.push('<div style="margin-top:26px;text-align:center;font-size:14px;font-weight:bold;letter-spacing:1px">' + gjEsc_(docSignoff_(o, mgrName)) + '</div>');
  if (o.seal) h.push('<div style="margin-top:12px;text-align:center;font-size:8px;color:#475569;font-family:monospace">문서 SHA-256 봉인(확정 시): ' + gjEsc_(o.seal) + '</div>');
  h.push('</div></body></html>');
  return h.join('');
}

/** 갑지를 PDF 로 같은 폴더에 남긴다(앞의 갑지 PDF 는 휴지통으로). 실패하면 빈 값. */
function docMakeGapji_(o) {
  if (!o.folderId || o.kind === '접수') return '';
  try {
    const blob = Utilities.newBlob(gapjiHtml_(o), 'text/html', 'gapji.html').getAs('application/pdf');
    blob.setName(o.docNo + '_' + safeName_(o.title) + docRevTag_(o) + '_갑지.pdf');
    const f = DriveApp.getFolderById(o.folderId).createFile(blob);
    const old = /\/file\/d\/([^\/]+)/.exec(String(o.gapji || ''));
    if (old && old[1] !== f.getId()) { try { DriveApp.getFileById(old[1]).setTrashed(true); } catch (e) { } }
    return 'https://drive.google.com/file/d/' + f.getId() + '/view';
  } catch (e) { return ''; }
}

/** 갑지 PDF 를 새로 만들어 o.gapji 에 담는다. 경고 문장 배열을 돌려준다. */
function gapjiRefresh_(o) {
  if (o.kind === '접수') return [];
  if (o.status === DST.DONE && !o.seal) o.seal = docSeal_(o); // 확정된 문서의 내용·첨부 해시를 한 번 찍어 둔다
  const u = docMakeGapji_(o);
  if (u) { o.gapji = u; return []; }
  return ['갑지 PDF를 만들지 못했습니다. 상세 화면의 「갑지 PDF 다시 만들기」로 다시 해 볼 수 있습니다.'];
}

function gapjiDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.kind === '접수') return fail_('STATE', '받은 문서에는 갑지가 없습니다.');
    if (o.status !== DST.DONE) return fail_('STATE', '확정된 문서만 갑지 PDF를 만듭니다.');
    if (o.authorId !== me.id && me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '쓴 사람 또는 공무·현장소장만 만들 수 있습니다.');
    const warn = gapjiRefresh_(o);
    if (warn.length) return fail_('PDF', warn[0]);
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서갑지PDF', o.docNo);
    return { ok: true, item: docPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** 편집기에서 직접 실행하는 시험용: 보기 좋은 예시 갑지를 PDF 로 만들어 내 드라이브 맨 위에 둔다(이름 고정, 다시 실행하면 이전 것은 휴지통으로). */
function gapjiSample() {
  const o = { docNo: '호남-품의-2026-004', kind: '품의', cat: '현장품의', date: '2026-11-09', party: '회장', title: '우기 대비 배수시설 보강 자재 반입 검수 및 기성 품의', amount: '64,200,000원 (부가세 별도)',
    summary: '1. 호남고속선 정읍~광주송정 등 28개소 재해예방공사 관련입니다.\n2. 정읍~장성 구간 사면 배수시설 및 낙석방지책 설치 공종에 투입된 주요 자재 반입 검수 및 금회 기성 산출 내역을 붙임과 같이 상신하오니 승인하여 주시기 바랍니다.',
    attach: '검수조서 1부, 기성내역서 엑셀', author: '곽호진', status: DST.DONE, approver: '임석인', approvedAt: '2026-11-09 10:20:00', hq: '확인', hqBy: '임석인', hqAt: '2026-11-10 09:00:00',
    files: JSON.stringify([{ n: 1, name: '검수조서_배수시설_자재반입.hwpx', size: 431104, sha: sha256Hex_('sample-1') }, { n: 2, name: '기성내역서_11월분.xlsx', size: 1178624, sha: sha256Hex_('sample-2') }]) };
  o.seal = docSeal_(o);
  const blob = Utilities.newBlob(gapjiHtml_(o), 'text/html', 'gapji.html').getAs('application/pdf').setName('HN28_갑지PDF_시험.pdf');
  const it = DriveApp.getRootFolder().getFilesByName('HN28_갑지PDF_시험.pdf');
  while (it.hasNext()) it.next().setTrashed(true);
  const f = DriveApp.getRootFolder().createFile(blob);
  Logger.log('갑지 시험 PDF: ' + f.getId());
}

// ── 첨부파일(HWP·XLSX 등) + SHA-256 ──
const MAX_DOC_FILES = 10;
const MAX_DOC_FILE_BYTES = 8 * 1024 * 1024; // 한 번에 보내는 한계가 있어 파일당 8MB
const MAX_DOC_FILE_B64 = Math.ceil(MAX_DOC_FILE_BYTES / 3) * 4 + 4;
// 확장자 → 파일 머리 모양(있으면 맞는지 확인한다). 빈 값은 머리 모양을 보지 않는다.
const DOC_FILE_TYPES = { hwp: 'ole', hwpx: 'zip', xlsx: 'zip', xls: 'ole', docx: 'zip', doc: 'ole', pptx: 'zip', ppt: 'ole', pdf: 'pdf', jpg: 'jpg', jpeg: 'jpg', png: 'png', zip: 'zip', dwg: '', dxf: '', txt: '', csv: '' };

function sha256Hex_(v) {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, v);
  return d.map(function (b) { return ('0' + ((b < 0 ? b + 256 : b) & 255).toString(16)).slice(-2); }).join('');
}
function docFilesOf_(o) { try { const a = JSON.parse(o.files || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function docFilePublic_(f) { return { n: f.n, name: f.name, size: f.size, sha: f.sha, by: f.by, at: f.at }; }

function docFileName_(raw) {
  let n = String(raw === undefined || raw === null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, '').replace(/[\\\/:*?"<>|#%]+/g, '_').replace(/\s{2,}/g, ' ').trim();
  if (n.length > 80) { const dot = n.lastIndexOf('.'); const ext = dot > 0 && n.length - dot <= 8 ? n.slice(dot) : ''; n = n.slice(0, 80 - ext.length) + ext; }
  return n;
}
function docFileExt_(name) { const m = /\.([A-Za-z0-9]{1,6})$/.exec(name); return m ? m[1].toLowerCase() : ''; }
function docFileHeadOk_(kind, b) {
  const u = function (i) { return b[i] === undefined ? -1 : (b[i] & 255); };
  if (kind === 'pdf') return u(0) === 0x25 && u(1) === 0x50 && u(2) === 0x44 && u(3) === 0x46;
  if (kind === 'zip') return u(0) === 0x50 && u(1) === 0x4B;
  if (kind === 'ole') return u(0) === 0xD0 && u(1) === 0xCF && u(2) === 0x11 && u(3) === 0xE0;
  if (kind === 'jpg') return u(0) === 0xFF && u(1) === 0xD8 && u(2) === 0xFF;
  if (kind === 'png') return u(0) === 0x89 && u(1) === 0x50 && u(2) === 0x4E && u(3) === 0x47;
  return true;
}

/** 이 사람이 이 문서의 첨부를 올리고 지울 수 있는가 (문서를 고칠 수 있는 사람·상태와 같다). 못 하면 오류 응답. */
function docFileGuard_(o, me) {
  if (o.status === DST.VOID) return fail_('STATE', '결번 처리된 문서에는 파일을 붙일 수 없습니다.');
  if (o.kind === '접수') { if (o.authorId !== me.id && me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '접수한 사람 또는 공무·현장소장만 파일을 바꿀 수 있습니다.'); return null; }
  if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 문서에만 파일을 붙일 수 있습니다.');
  if (o.status !== DST.DRAFT && o.status !== DST.REJECT) return fail_('STATE', '제출된 문서의 첨부는 바꿀 수 없습니다. 반려된 뒤에 바꿀 수 있습니다.');
  return null;
}

function uploadDocFile_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const name = docFileName_(req.name);
  const ext = docFileExt_(name);
  if (!name || !Object.prototype.hasOwnProperty.call(DOC_FILE_TYPES, ext)) return fail_('FILE', '올릴 수 없는 파일 종류입니다. (hwp·hwpx·xlsx·xls·docx·doc·pptx·ppt·pdf·jpg·png·zip·dwg·dxf·txt·csv)');
  const data = String(req.data || '');
  if (!data || data.length > MAX_DOC_FILE_B64 || !/^[A-Za-z0-9+\/=]+$/.test(data)) return fail_('FILE', '파일이 비었거나 너무 큽니다. (파일당 ' + (MAX_DOC_FILE_BYTES / 1048576) + 'MB까지)');
  const want = String(req.sha || '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(want)) return fail_('PARAM', '파일 확인값(SHA-256)이 없습니다. 화면을 새로고침해 주세요.');
  let bytes;
  try { bytes = Utilities.base64Decode(data); } catch (e) { return fail_('FILE', '파일을 읽지 못했습니다.'); }
  if (!bytes.length || bytes.length > MAX_DOC_FILE_BYTES) return fail_('FILE', '파일이 비었거나 너무 큽니다. (파일당 ' + (MAX_DOC_FILE_BYTES / 1048576) + 'MB까지)');
  if (!docFileHeadOk_(DOC_FILE_TYPES[ext], bytes)) return fail_('FILE', '파일 내용이 확장자(.' + ext + ')와 맞지 않습니다. 파일이 깨졌거나 이름만 바꾼 파일일 수 있습니다.');
  const sha = sha256Hex_(bytes);
  if (sha !== want) return fail_('HASH', '전송 중 파일이 달라졌습니다(SHA-256 불일치). 다시 올려 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    const guard = docFileGuard_(o, me); if (guard) return guard;
    const files = docFilesOf_(o);
    if (files.length >= MAX_DOC_FILES) return fail_('FILE', '파일은 문서당 최대 ' + MAX_DOC_FILES + '개까지 붙일 수 있습니다.');
    for (let k = 0; k < files.length; k++) if (files[k].sha === sha) return fail_('DUP', '같은 파일이 이미 붙어 있습니다. (' + files[k].name + ')');
    if (!o.folderId) return fail_('FOLDER', '이 문서에는 드라이브 폴더가 없어 파일을 저장할 수 없습니다.');
    const n = files.reduce(function (m, f) { return Math.max(m, Number(f.n) || 0); }, 0) + 1;
    let fid;
    try {
      const f = DriveApp.getFolderById(o.folderId).createFile(Utilities.newBlob(bytes, 'application/octet-stream', '첨부' + pad_(n, 2) + '_' + name));
      fid = f.getId();
    } catch (e) { return fail_('DRIVE', '드라이브에 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'); }
    files.push({ n: n, fid: fid, name: name, size: bytes.length, sha: sha, by: me.name, at: nowStr_() });
    o.files = JSON.stringify(files);
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서첨부', o.docNo + ' ' + name + ' ' + sha.slice(0, 12));
    return { ok: true, item: docPublic_(o), file: docFilePublic_(files[files.length - 1]) };
  } finally {
    lock.releaseLock();
  }
}

function deleteDocFile_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    const guard = docFileGuard_(o, me); if (guard) return guard;
    const files = docFilesOf_(o);
    const k = files.map(function (f) { return Number(f.n); }).indexOf(Number(req.n));
    if (k < 0) return fail_('NOT_FOUND', '없는 첨부파일입니다.');
    const f = files[k];
    if (docFileArchived_(o, f.fid)) docMoveToOld_(o, f.fid, ''); // 이전 확정본에 들어 있던 파일은 지우지 않고 _구버전으로 옮긴다
    else { try { DriveApp.getFileById(f.fid).setTrashed(true); } catch (e) { /* 이미 없으면 목록에서만 뺀다 */ } }
    files.splice(k, 1);
    o.files = JSON.stringify(files);
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서첨부삭제', o.docNo + ' ' + f.name + ' ' + String(f.sha).slice(0, 12));
    return { ok: true, item: docPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

function getDocFile_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const o = docFind_(ensureDocSheet_(getDb_()), String(req.id || ''));
  if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
  const f = docFilesOf_(o).filter(function (x) { return Number(x.n) === Number(req.n); })[0];
  if (!f) return fail_('NOT_FOUND', '없는 첨부파일입니다.');
  let bytes;
  try { bytes = DriveApp.getFileById(f.fid).getBlob().getBytes(); } catch (e) { return fail_('NOT_FOUND', '드라이브에서 파일을 찾을 수 없습니다.'); }
  return { ok: true, name: f.name, size: f.size, sha: f.sha, data: Utilities.base64Encode(bytes) };
}

/** 확정 때 찍는 문서 해시(봉인): 문서 내용 + 첨부파일 이름·SHA-256 */
function docSeal_(o) {
  const files = docFilesOf_(o).map(function (f) { return f.n + ':' + f.name + ':' + f.sha; }).join('|');
  const parts = ['HN28v1', o.docNo, o.kind, o.cat, o.date, o.party, o.title, o.amount, o.summary, o.attach, o.ref, files];
  if (docRevNo_(o) > 0) parts.push('rev' + docRevNo_(o)); // 개정 전 문서의 봉인 값은 그대로 유지된다
  return sha256Hex_(parts.join('\n'));
}
/** 봉인이 지금 내용과 같은지, 첨부파일이 그대로인지 다시 계산해 본다. */
function verifyDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const o = docFind_(ensureDocSheet_(getDb_()), String(req.id || ''));
  if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
  if (o.kind === '접수' || o.status !== DST.DONE) return fail_('STATE', '확정된 품의·공문만 확인할 수 있습니다.');
  if (!o.seal) return fail_('STATE', '문서 해시가 아직 없습니다. 「갑지 PDF 만들기」를 누르면 만들어집니다.');
  const files = docFilesOf_(o).map(function (f) {
    let ok = false, missing = false;
    try { ok = sha256Hex_(DriveApp.getFileById(f.fid).getBlob().getBytes()) === f.sha; } catch (e) { missing = true; }
    return { n: f.n, name: f.name, ok: ok, missing: missing };
  });
  return { ok: true, sealOk: docSeal_(o) === o.seal, seal: o.seal, files: files };
}

// ── 다시 작성(개정) v2.29 ──
function docRevNo_(o) { return Number(o.rev) || 0; }
function docRevTag_(o) { return docRevNo_(o) > 0 ? '_개정' + docRevNo_(o) : ''; }
function docRevsOf_(o) { try { const a = JSON.parse(o.revs || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function docFileArchived_(o, fid) {
  return docRevsOf_(o).some(function (r) { return (r.files || []).some(function (f) { return f.fid === fid; }); });
}
function driveIdOf_(u) { const m = /\/file\/d\/([^\/?#]+)/.exec(String(u || '')) || /[?&]id=([^&#]+)/.exec(String(u || '')); return m ? m[1] : ''; }
/** 문서 폴더 아래 _구버전 폴더(없으면 만든다). 실패하면 null. */
function docOldFolder_(o) {
  if (!o.folderId) return null;
  try {
    const f = DriveApp.getFolderById(o.folderId);
    const it = f.getFoldersByName('_구버전');
    return it.hasNext() ? it.next() : f.createFolder('_구버전');
  } catch (e) { return null; }
}
/** 파일을 지우지 않고 _구버전 폴더로 옮긴다. suffix 가 있으면 이름 끝(확장자 앞)에 붙인다. 성공하면 true. */
function docMoveToOld_(o, fid, suffix) {
  if (!fid) return false;
  const old = docOldFolder_(o); if (!old) return false;
  try {
    const f = DriveApp.getFileById(fid);
    if (suffix) { const n = f.getName(); const dot = n.lastIndexOf('.'); f.setName(dot > 0 ? n.slice(0, dot) + suffix + n.slice(dot) : n + suffix); }
    f.moveTo(old);
    return true;
  } catch (e) { return false; }
}
/**
 * 확정된 품의·공문을 같은 번호로 다시 작성(개정)한다. 현장소장만, 사유 필수.
 * 이전 확정본 PDF·갑지 PDF 는 _구버전 폴더로 옮기고(지우지 않음), 봉인·결재·본사 표시·메일 기록은 개정 이력에 남긴 뒤 비운다.
 * 첨부파일은 그대로 두며, 작성중 상태에서 바꿀 때 이전 확정본에 들었던 파일은 지우지 않고 _구버전으로 옮긴다.
 */
function reviseDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '확정된 문서를 다시 작성(개정)하는 것은 현장소장만 할 수 있습니다.');
  const reason = cleanText_(req.reason, 200);
  if (reason.length < 2) return fail_('PARAM', '다시 작성하는 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.kind === '접수') return fail_('STATE', '받은 문서는 「수정」으로 고칩니다.');
    if (o.status !== DST.DONE) return fail_('STATE', '확정된 문서만 다시 작성할 수 있습니다. 작성중·반려 문서는 「수정」을 쓰세요.');
    const r0 = docRevNo_(o);
    if (!o.seal) o.seal = docSeal_(o); // 봉인이 없던 확정 문서도 개정 전 상태를 남긴다
    const tag = '_개정전' + (r0 ? '(개정' + r0 + ')' : '');
    const warn = [];
    const pdfId = driveIdOf_(o.pdf), gjId = driveIdOf_(o.gapji);
    if (pdfId && !docMoveToOld_(o, pdfId, tag)) warn.push('이전 확정 PDF를 _구버전 폴더로 옮기지 못했습니다(파일은 그대로 있습니다).');
    if (gjId && !docMoveToOld_(o, gjId, tag)) warn.push('이전 갑지 PDF를 _구버전 폴더로 옮기지 못했습니다(파일은 그대로 있습니다).');
    const revs = docRevsOf_(o);
    revs.push({ r: r0, at: nowStr_(), by: me.name, reason: reason, seal: o.seal, approver: o.approver, approvedAt: o.approvedAt, reviewer: o.reviewer, reviewedAt: o.reviewedAt,
      pdf: o.pdf, gapji: o.gapji, hq: o.hq ? { state: o.hq, by: o.hqBy, at: o.hqAt, submitAt: o.hqSubmitAt, note: o.hqNote } : null, mail: o.mail || '',
      files: docFilesOf_(o).map(function (f) { return { n: f.n, fid: f.fid, name: f.name, size: f.size, sha: f.sha }; }) });
    o.revs = JSON.stringify(revs);
    o.rev = String(r0 + 1);
    o.status = DST.DRAFT;
    o.seal = ''; o.pdf = ''; o.gapji = ''; o.approver = ''; o.approvedAt = ''; o.reviewer = ''; o.reviewedAt = ''; o.reason = '';
    o.hq = ''; o.hqBy = ''; o.hqAt = ''; o.hqSubmitAt = ''; o.hqNote = ''; o.mail = '';
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서개정', o.docNo + ' 개정' + o.rev + ' / ' + reason);
    if (o.authorId !== me.id) warn.push('작성자(' + o.author + ')가 고친 뒤 다시 제출해야 합니다.');
    return { ok: true, item: docPublic_(o), warn: warn };
  } finally {
    lock.releaseLock();
  }
}

function docValidate_(req, kind) {
  const v = {};
  v.date = String(req.date || nowStr_().slice(0, 10));
  if (!validDate_(v.date)) return { err: fail_('PARAM', '일자를 확인해 주세요.') };
  v.title = cleanText_(req.title, 100);
  if (v.title.length < 2) return { err: fail_('PARAM', '제목(건명)을 적어 주세요.') };
  v.party = cleanText_(req.party, 60);
  if (kind === '접수' && !v.party) return { err: fail_('PARAM', '보낸 곳(발신처)을 적어 주세요.') };
  if (kind === '공문' && !v.party) return { err: fail_('PARAM', '수신처를 적어 주세요.') };
  v.ref = cleanText_(req.ref, 60);
  v.summary = cleanMulti_(req.summary, 2000);
  v.attach = cleanText_(req.attach, 200);
  v.note = cleanText_(req.note, 200);
  v.cat = '';
  if (DOC_CATS[kind]) {
    v.cat = cleanText_(req.cat, 20);
    if (v.cat && DOC_CATS[kind].indexOf(v.cat) < 0) return { err: fail_('PARAM', '문서구분을 목록에서 고르세요.') };
  }
  v.amount = kind === '품의' ? cleanText_(req.amount, 40) : '';
  v.due = '';
  if (kind !== '품의' && req.due) {
    v.due = String(req.due);
    if (!validDate_(v.due)) return { err: fail_('PARAM', '회신기한 날짜를 확인해 주세요.') };
    if (v.due < v.date) return { err: fail_('PARAM', '회신기한이 일자보다 앞설 수 없습니다.') };
  }
  return { v: v };
}

function docSeqHint_() {
  const y = nowStr_().slice(0, 4), out = {};
  DOC_KINDS.forEach(function (k) { out[k] = '호남-' + k + '-' + y + '-' + pad_(peekSeq_('DOC:' + k + ':' + y) + 1, 3); });
  return out;
}

function listDocs_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const rows = docRows_(ensureDocSheet_(getDb_()));
  rows.sort(function (a, b) { return a.docNo < b.docNo ? 1 : a.docNo > b.docNo ? -1 : 0; });
  return { ok: true, items: rows.map(docPublic_), next: docSeqHint_(), today: nowStr_().slice(0, 10) };
}


// ───────────────────────────── 초안함 (자동처리가 만든 품의·공문 초안) ─────────────────────────────
// 자동처리(예약 작업)는 번호를 발급하지 않고 「초안함」 시트에 줄만 적는다. 공무·현장소장이 화면에서 「문서로 만들기」를 눌러야
// 정식 문서(번호 발급·폴더·서식)가 생기고, 만든 사람이 작성자가 된다. 번호는 ERP 한 곳에서만 발급된다.
const SHEET_DRAFT = '초안함';
const DRAFT_HEADERS = ['초안ID', '구분', '문서구분', '일자', '수신·발신처', '제목', '집행금액', '본문', '붙임', '참조', '비고', '회신기한', '등록일시', '상태', '문서번호', '처리자', '첨부파일ID', '폴더ID'];
// 첨부파일ID: 자동처리가 드라이브에 저장해 둔 원본(PDF 등)의 파일 ID. 쉼표로 여러 개. 「문서로 만들기」 때 문서 폴더로 복사해 붙임 파일로 단다.
// 폴더ID: 발신 폴더(연-월 아래)에 이미 만들어 둔 문서 세트 폴더. 있으면 새 폴더·서식을 만들지 않고 그 폴더를 문서 폴더로 연결하며, 안의 파일을 복사 없이 붙임으로 등록한다(v2.25).
function ensureDraftSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_DRAFT);
  if (!sh) {
    sh = ss.insertSheet(SHEET_DRAFT);
    sh.getRange(1, 1, sh.getMaxRows(), DRAFT_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, DRAFT_HEADERS.length).setValues([DRAFT_HEADERS]);
  } else if (sh.getLastColumn() < DRAFT_HEADERS.length) { // 예전 시트에 새 열(첨부파일ID) 머리글을 보탄다
    sh.getRange(1, sh.getLastColumn() + 1, 1, DRAFT_HEADERS.length - sh.getLastColumn()).setValues([DRAFT_HEADERS.slice(sh.getLastColumn())]);
    sh.getRange(1, 1, sh.getMaxRows(), DRAFT_HEADERS.length).setNumberFormat('@');
  }
  return sh;
}
function draftRows_(sh) {
  const n = sh.getLastRow(); if (n < 2) return [];
  const tx = function (v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss') : String(v === undefined || v === null ? '' : v); };
  return sh.getRange(2, 1, n - 1, DRAFT_HEADERS.length).getValues().map(function (r, k) {
    r = r.map(tx);
    return { _row: k + 2, id: String(r[0]), kind: String(r[1]), cat: String(r[2]), date: String(r[3]).slice(0, 10), party: String(r[4]), title: String(r[5]), amount: String(r[6]),
      summary: String(r[7]), attach: String(r[8]), ref: String(r[9]), note: String(r[10]), due: String(r[11]).slice(0, 10), created: String(r[12]), state: String(r[13]), docNo: String(r[14]), by: String(r[15]),
      fileIds: String(r[16] || '').split(/[,\s]+/).filter(function (x) { return /^[\w-]{10,}$/.test(x); }),
      folderId: /^[\w-]{10,}$/.test(String(r[17] || '').trim()) ? String(r[17]).trim() : '' };
  }).filter(function (d) { return d.id; });
}
function draftGuard_(req) {
  const g = expAuth_(req); if (g.err) return g;
  if (g.s.role !== MANAGER_ROLE && g.s.role !== '공무') return { err: fail_('FORBIDDEN', '공무·현장소장만 자동 초안을 다룰 수 있습니다.') };
  return g;
}
function draftPublic_(d) { return { id: d.id, kind: d.kind, cat: d.cat, date: d.date, party: d.party, title: d.title, amount: d.amount, summary: d.summary, attach: d.attach, due: d.due, created: d.created, files: (d.fileIds || []).length, folder: !!d.folderId }; }

function listDrafts_(req) {
  const g = draftGuard_(req); if (g.err) return g.err;
  const rows = draftRows_(ensureDraftSheet_(getDb_())).filter(function (d) { return d.state === '대기'; });
  return { ok: true, items: rows.map(draftPublic_) };
}

// ───────── 기존 폴더 연결 (v2.25) ─────────
// 발신 폴더에 먼저 만들어 둔 공문·품의 세트(hwpx 본문 + 붙임 파일)를 다시 입력하지 않고 ERP 문서로 등록한다.
// 화면에서 넘어온 요청으로는 쓸 수 없고, importDraft_ 가 이 키를 붙여 부를 때만 동작한다.
const ADOPT_KEY_ = 'adopt-' + Utilities.getUuid();
/** 연결할 폴더가 발신 폴더 아래(발신/연-월/폴더)에 있고 휴지통에 없는지 확인한다. */
function adoptFolderCheck_(fid) {
  let f;
  try { f = DriveApp.getFolderById(fid); } catch (e) { return { err: fail_('NOT_FOUND', '연결할 폴더를 찾지 못했습니다.') }; }
  if (f.isTrashed()) return { err: fail_('STATE', '연결할 폴더가 휴지통에 있습니다.') };
  let inside = false;
  const p1 = f.getParents();
  while (p1.hasNext() && !inside) {
    const ym = p1.next();
    if (ym.getId() === DOC_SEND_ROOT) inside = true;
    const p2 = ym.getParents();
    while (p2.hasNext()) if (p2.next().getId() === DOC_SEND_ROOT) inside = true;
  }
  if (!inside) return { err: fail_('FORBIDDEN', '발신 폴더 아래에 있는 폴더만 연결할 수 있습니다.') };
  return { folder: f };
}
/** 폴더를 문서 폴더로 연결: 이름을 「번호_제목」으로 맞추고, 본문 파일은 문서 링크로, 나머지 파일은 붙임으로 등록한다(복사하지 않음). 하위 폴더(_구버전 등)는 건너뛴다. */
function docAdoptFolder_(o, folder, by) {
  const warn = [];
  const name = o.docNo + '_' + safeName_(o.title);
  o.folderId = folder.getId();
  const oldName = folder.getName();
  const m0 = oldName.match(/^호남-(품의|공문|접수)-\d{4}-\d{3}/);
  if (m0 && m0[0] !== o.docNo) warn.push('폴더 이름의 번호(' + m0[0] + ')가 발급 번호(' + o.docNo + ')와 달라 이름을 바꿨습니다. 본문 파일 안의 문서번호도 고쳐 주세요.');
  if (oldName !== name) { try { folder.setName(name); } catch (e) { warn.push('폴더 이름을 바꾸지 못했습니다.'); } }
  const list = [];
  const it = folder.getFiles();
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) list.push(f); }
  list.sort(function (a, b) { return a.getName() < b.getName() ? -1 : a.getName() > b.getName() ? 1 : 0; });
  // 본문: 이름이 「붙임·첨부」로 시작하지 않는 한글·워드·구글문서 파일 중 첫 번째
  const isMain = function (f) { const n = f.getName(); return !/^(붙임|첨부)/.test(n) && (/\.(hwpx|hwp|docx?)$/i.test(n) || f.getMimeType() === MimeType.GOOGLE_DOCS); };
  const main = list.filter(isMain)[0];
  if (main) {
    const mn = main.getName();
    const m1 = mn.match(/^호남-(품의|공문)-\d{4}-\d{3}/);
    if (m1 && m1[0] !== o.docNo) { try { main.setName(mn.replace(m1[0], o.docNo)); } catch (e) { /* 이름은 그대로 둔다 */ } }
    if (main.getMimeType() === MimeType.GOOGLE_DOCS) { o.docId = main.getId(); o.link = docUrl_(o.docId); }
    else { o.docId = ''; o.link = 'https://drive.google.com/file/d/' + main.getId() + '/view'; }
  } else warn.push('본문 파일(hwpx·hwp·docx)을 찾지 못해 문서 링크는 비워 두었습니다.');
  const files = [];
  list.forEach(function (f) {
    if (main && f.getId() === main.getId()) return;
    if (files.length >= MAX_DOC_FILES) { warn.push('붙임 파일이 ' + MAX_DOC_FILES + '개를 넘어 「' + f.getName() + '」을(를) 건너뛰었습니다.'); return; }
    const size = f.getSize();
    if (!size || size > MAX_DOC_FILE_BYTES || f.getMimeType().indexOf('application/vnd.google-apps') === 0) { warn.push('「' + f.getName() + '」은(는) 비었거나 8MB를 넘거나 구글 문서라 붙임 등록에서 뺐습니다(폴더에는 그대로 있음).'); return; }
    let bytes; try { bytes = f.getBlob().getBytes(); } catch (e) { warn.push('「' + f.getName() + '」을(를) 읽지 못했습니다.'); return; }
    files.push({ n: files.length + 1, fid: f.getId(), name: f.getName(), size: bytes.length, sha: sha256Hex_(bytes), by: by, at: nowStr_() });
  });
  o.files = JSON.stringify(files);
  return warn;
}

/** 초안 → 정식 문서(작성중). saveDoc_ 와 같은 검증·번호·폴더 절차를 그대로 쓴다. */
function importDraft_(req) {
  const g = draftGuard_(req); if (g.err) return g.err;
  const id = String(req.id || '');
  const sh = ensureDraftSheet_(getDb_());
  let d = null;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { // 같은 초안을 두 번 만들지 않도록 먼저 차지한다
    d = draftRows_(sh).filter(function (x) { return x.id === id; })[0];
    if (!d) return fail_('NOT_FOUND', '없는 초안입니다.');
    if (d.state !== '대기') return fail_('STATE', '이미 처리된 초안입니다(' + d.state + (d.docNo ? ' ' + d.docNo : '') + ').');
    sh.getRange(d._row, 14).setValue('처리중');
  } finally { lock.releaseLock(); }
  const body = { token: req.token, kind: d.kind, cat: d.cat, date: d.date || undefined, party: d.party, title: d.title, amount: d.amount, summary: d.summary, attach: d.attach, ref: d.ref, note: d.note, due: d.due || undefined };
  if (d.folderId) body._adoptFolder = d.folderId; // 서버 안에서만 넘긴다(화면 요청의 같은 이름 값은 saveDoc_ 가 무시)
  if (body._adoptFolder) body._internal = ADOPT_KEY_;
  let r;
  try { r = saveDoc_(body); } catch (e) { r = fail_('SERVER', '문서를 만들지 못했습니다.'); }
  if (!r || !r.ok) { sh.getRange(d._row, 14).setValue('대기'); return r; }
  if (d.fileIds && d.fileIds.length) { // 자동처리가 받아 둔 원본 파일을 문서 폴더로 복사해 붙임으로 단다
    const w = draftAttachFiles_(r.item.id, d.fileIds, g.s.name);
    if (w.length) r.warn = [].concat(r.warn || [], w);
    r.item = docPublic_(docFind_(ensureDocSheet_(getDb_()), r.item.id));
  }
  sh.getRange(d._row, 14, 1, 3).setValues([['가져옴', r.item.docNo, g.s.name]]);
  audit_(g.s.id, '초안가져오기', d.id + ' → ' + r.item.docNo);
  return r;
}

/** 초안의 첨부파일ID(드라이브 파일)를 문서 폴더로 복사해 붙임 파일 목록에 더한다. 경고 문구 배열을 돌려준다. */
function draftAttachFiles_(docId, fileIds, by) {
  const warn = [];
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, docId);
    if (!o) return ['문서를 찾지 못해 첨부를 건너뛰었습니다.'];
    if (!o.folderId) return ['문서 폴더가 없어 첨부를 건너뛰었습니다.'];
    const files = docFilesOf_(o);
    let folder; try { folder = DriveApp.getFolderById(o.folderId); } catch (e) { return ['문서 폴더를 열지 못해 첨부를 건너뛰었습니다.']; }
    fileIds.forEach(function (fid) {
      if (files.length >= MAX_DOC_FILES) { warn.push('붙임 파일이 ' + MAX_DOC_FILES + '개를 넘어 일부를 건너뛰었습니다.'); return; }
      let src, bytes, name;
      try { src = DriveApp.getFileById(fid); name = src.getName(); bytes = src.getBlob().getBytes(); } catch (e) { warn.push('원본 파일(' + fid.slice(0, 8) + '…)을 읽지 못했습니다.'); return; }
      if (!bytes.length || bytes.length > MAX_DOC_FILE_BYTES) { warn.push('「' + name + '」은(는) 비었거나 너무 커서 건너뛰었습니다.'); return; }
      const sha = sha256Hex_(bytes);
      for (let k = 0; k < files.length; k++) if (files[k].sha === sha) return;
      const n = files.reduce(function (m, f) { return Math.max(m, Number(f.n) || 0); }, 0) + 1;
      let nf;
      try { nf = folder.createFile(Utilities.newBlob(bytes, 'application/octet-stream', '첨부' + pad_(n, 2) + '_' + name)); } catch (e) { warn.push('「' + name + '」을(를) 문서 폴더에 저장하지 못했습니다.'); return; }
      files.push({ n: n, fid: nf.getId(), name: name, size: bytes.length, sha: sha, by: by, at: nowStr_() });
    });
    o.files = JSON.stringify(files);
    docWrite_(sh, o, o._row);
    return warn;
  } finally { lock.releaseLock(); }
}

function discardDraft_(req) {
  const g = draftGuard_(req); if (g.err) return g.err;
  const id = String(req.id || '');
  const sh = ensureDraftSheet_(getDb_());
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const d = draftRows_(sh).filter(function (x) { return x.id === id; })[0];
    if (!d) return fail_('NOT_FOUND', '없는 초안입니다.');
    if (d.state !== '대기') return fail_('STATE', '이미 처리된 초안입니다.');
    sh.getRange(d._row, 14, 1, 3).setValues([['버림', '', g.s.name]]);
    audit_(g.s.id, '초안버림', d.id + ' ' + d.title);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function saveDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    if (req.id) {
      const o = docFind_(sh, String(req.id));
      if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
      const chk = docValidate_(req, o.kind); if (chk.err) return chk.err;
      const mgr = me.role === MANAGER_ROLE || me.role === '공무';
      if (o.status === DST.VOID) return fail_('STATE', '결번 처리된 문서는 고칠 수 없습니다.');
      if (o.kind === '접수') { if (o.authorId !== me.id && !mgr) return fail_('FORBIDDEN', '접수한 사람 또는 공무·현장소장만 고칠 수 있습니다.'); }
      else {
        if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 문서만 고칠 수 있습니다.');
        if (o.status !== DST.DRAFT && o.status !== DST.REJECT) return fail_('STATE', '제출된 문서는 고칠 수 없습니다. 반려된 뒤에 고칠 수 있습니다.');
      }
      const v = chk.v;
      ['date', 'title', 'party', 'ref', 'summary', 'attach', 'note', 'due', 'cat', 'amount'].forEach(function (k) { o[k] = v[k]; });
      docWrite_(sh, o, o._row);
      audit_(me.id, '문서수정', o.docNo);
      return { ok: true, item: docPublic_(o) };
    }
    const kind = String(req.kind || '');
    if (DOC_KINDS.indexOf(kind) < 0) return fail_('PARAM', '문서 구분(품의·공문·접수)을 고르세요.');
    const chk = docValidate_(req, kind); if (chk.err) return chk.err;
    const v = chk.v;
    const o = { id: 'DOC-' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), docNo: nextDocNo_(kind), kind: kind, status: kind === '접수' ? DST.RECV : DST.DRAFT,
      replied: '', link: '', docId: '', folderId: '', pdf: '', reviewer: '', reviewedAt: '', approver: '', approvedAt: '', reason: '',
      hq: '', hqBy: '', hqAt: '', hqSubmitAt: '', hqNote: '', authorId: me.id, author: me.name, created: nowStr_() };
    ['date', 'title', 'party', 'ref', 'summary', 'attach', 'note', 'due', 'cat', 'amount'].forEach(function (k) { o[k] = v[k]; });
    let warn;
    if (req._adoptFolder && req._internal === ADOPT_KEY_) {
      if (kind === '접수') return fail_('PARAM', '받은 문서는 폴더 연결을 쓰지 않습니다.');
      const used = docRows_(sh).filter(function (x) { return x.folderId === req._adoptFolder && x.status !== DST.VOID; })[0];
      if (used) return fail_('STATE', '이 폴더는 이미 ' + used.docNo + ' 문서에 연결되어 있습니다.');
      const chkF = adoptFolderCheck_(req._adoptFolder); if (chkF.err) return chkF.err;
      warn = docAdoptFolder_(o, chkF.folder, me.name);
    } else warn = docMakeFiles_(o);
    docWrite_(sh, o);
    audit_(me.id, '문서작성', o.docNo + ' ' + o.title + (o.folderId && req._adoptFolder ? ' (기존 폴더 연결)' : ''));
    return { ok: true, item: docPublic_(o), warn: warn };
  } finally {
    lock.releaseLock();
  }
}

function submitDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.kind === '접수') return fail_('STATE', '받은 문서는 결재가 없습니다.');
    if (o.authorId !== me.id) return fail_('FORBIDDEN', '본인이 쓴 문서만 제출할 수 있습니다.');
    if (o.status !== DST.DRAFT && o.status !== DST.REJECT) return fail_('STATE', '이미 제출된 문서입니다.');
    o.reason = ''; o.reviewer = ''; o.reviewedAt = ''; o.approver = ''; o.approvedAt = '';
    let warn = [];
    if (me.role === MANAGER_ROLE) { o.status = DST.DONE; o.approver = me.name; o.approvedAt = nowStr_(); o.pdf = docMakePdf_(o); warn = gapjiRefresh_(o); } // 현장소장이 쓴 문서는 제출이 곧 확정
    else o.status = me.role === '공무' ? DST.APPROVAL : DST.REVIEW; // 공무가 쓴 문서는 본인이 검토할 수 없으므로 검토 단계를 건너뛴다
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서제출', o.docNo + ' → ' + o.status);
    return { ok: true, item: docPublic_(o), warn: warn };
  } finally {
    lock.releaseLock();
  }
}

function reviewDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== '공무' && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '공무 또는 현장소장만 검토할 수 있습니다.');
  const reason = cleanText_(req.reason, 200);
  const ok = req.decision === 'ok';
  if (!ok && reason.length < 2) return fail_('PARAM', '반려 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.status !== DST.REVIEW) return fail_('STATE', '검토 대기 중인 문서가 아닙니다.');
    if (o.authorId === me.id) return fail_('SELF', '본인이 쓴 문서는 본인이 검토할 수 없습니다.');
    o.reviewer = me.name; o.reviewedAt = nowStr_();
    if (ok) { o.status = DST.APPROVAL; o.reason = ''; } else { o.status = DST.REJECT; o.reason = reason; }
    docWrite_(sh, o, o._row);
    audit_(me.id, ok ? '문서검토' : '문서반려(검토)', o.docNo);
    return { ok: true, item: docPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

function approveDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 승인할 수 있습니다.');
  const reason = cleanText_(req.reason, 200);
  const ok = req.decision === 'ok';
  if (!ok && reason.length < 2) return fail_('PARAM', '반려 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.status !== DST.APPROVAL) return fail_('STATE', '승인 대기 중인 문서가 아닙니다.');
    o.approver = me.name; o.approvedAt = nowStr_();
    let warn = [];
    if (ok) { o.status = DST.DONE; o.reason = ''; o.pdf = docMakePdf_(o); warn = gapjiRefresh_(o); } else { o.status = DST.REJECT; o.reason = reason; }
    docWrite_(sh, o, o._row);
    audit_(me.id, ok ? '문서확정' : '문서반려(승인)', o.docNo);
    return { ok: true, item: docPublic_(o), warn: warn };
  } finally {
    lock.releaseLock();
  }
}

/** 쓰지 않게 된 번호는 지우지 않고 결번으로 남긴다. 확정된 문서는 결번으로 돌릴 수 없다. */
function voidDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const reason = cleanText_(req.reason, 200);
  if (reason.length < 2) return fail_('PARAM', '결번 사유를 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.authorId !== me.id && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '쓴 사람 또는 현장소장만 결번 처리할 수 있습니다.');
    if (o.status === DST.VOID) return fail_('STATE', '이미 결번입니다.');
    if (o.status === DST.DONE) return fail_('STATE', '확정된 문서는 결번 처리할 수 없습니다.');
    if (o.status === DST.SENT) return fail_('STATE', '발송을 기록한 공문은 결번 처리할 수 없습니다.');
    if (o.status === DST.REVIEW || o.status === DST.APPROVAL) return fail_('STATE', '결재 중인 문서입니다. 반려된 뒤에 결번 처리할 수 있습니다.');
    o.status = DST.VOID; o.reason = reason;
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서결번', o.docNo + ' / ' + reason);
    return { ok: true, item: docPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** 받은 문서·보낸 공문의 회신 여부 표시. */
function replyDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.kind === '품의') return fail_('STATE', '품의는 회신 표시가 없습니다.');
    if (o.status !== DST.RECV && o.status !== DST.DONE) return fail_('STATE', '접수했거나 확정된 문서만 회신 표시를 할 수 있습니다.');
    o.replied = req.replied ? 'Y' : '';
    docWrite_(sh, o, o._row);
    audit_(me.id, o.replied ? '문서회신' : '문서회신취소', o.docNo);
    return { ok: true, item: docPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

/** 문서 링크(구글 문서·드라이브)를 직접 붙인다. 쓴 사람 또는 공무·현장소장. */
function linkDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const url = String(req.link || '').trim();
  if (url && !/^https:\/\/(docs|drive)\.google\.com\/[A-Za-z0-9_\-\/.?=&%#]+$/.test(url)) return fail_('PARAM', '구글 문서·드라이브 주소만 붙일 수 있습니다.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.authorId !== me.id && me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '쓴 사람 또는 공무·현장소장만 링크를 바꿀 수 있습니다.');
    if (o.status === DST.VOID) return fail_('STATE', '결번 처리된 문서입니다.');
    o.link = url;
    const m = url.match(/\/document\/d\/([A-Za-z0-9_\-]+)/);
    o.docId = m ? m[1] : '';
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서링크', o.docNo);
    return { ok: true, item: docPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

// ───────────── 본사 메일 발송 (v2.11) ─────────────
// 확정된 품의·공문을 갑지 PDF + 첨부파일과 함께 본사로 메일로 보낸다. 서버 권한: 메일 보내기(MailApp, script.send_mail)만 추가.
const HQ_MAIL_TO = 'es@sh2003.co.kr';
const HQ_MAIL_NAME = '호남고속선 재해예방공사 현장';
const HQ_MAIL_MAX_BYTES = 18 * 1024 * 1024; // 메일 한 통 첨부 합계 한도(받는 쪽 한도 25MB에 여유를 둠)
const HQ_MAIL_MAX_TO = 3;
const SHEET_MAIL = '메일발송';

/** 서명 줄: 본사품의만 회사명을 뺀다. */
function docSignoff_(o, mgrName) {
  return ((o.kind === '품의' && o.cat === '본사품의') ? '' : '(주)동우건설 ') + '호남고속선 재해예방공사 현장 현장소장 ' + (mgrName || GJ_MGR_DEFAULT);
}
/** 'at|by|to|n' 로 적어 둔 마지막 발송 기록 */
function docMailInfo_(o) {
  const a = String(o.mail || '').split('|');
  if (a.length < 4 || !a[0]) return null;
  return { at: a[0], by: a[1], to: a[2], n: Number(a[3]) || 0 };
}
/** 받는 사람 목록: 기본값은 본사. 바꿀 수 있는 사람은 현장소장뿐. */
function mailTo_(raw, me) {
  const s = String(raw === undefined || raw === null ? '' : raw).trim();
  if (!s) return { list: [HQ_MAIL_TO] };
  if (me.role !== MANAGER_ROLE) return { err: fail_('FORBIDDEN', '받는 사람은 현장소장만 바꿀 수 있습니다.') };
  const seen = {}, list = [];
  const parts = s.split(/[,;\s]+/).filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i].toLowerCase();
    if (!/^[a-z0-9._%+\-]{1,64}@[a-z0-9.\-]{1,190}\.[a-z]{2,}$/.test(e)) return { err: fail_('PARAM', '메일 주소가 올바르지 않습니다: ' + parts[i].slice(0, 60)) };
    if (!seen[e]) { seen[e] = 1; list.push(e); }
  }
  if (!list.length) return { list: [HQ_MAIL_TO] };
  if (list.length > HQ_MAIL_MAX_TO) return { err: fail_('PARAM', '받는 사람은 ' + HQ_MAIL_MAX_TO + '명까지입니다.') };
  return { list: list };
}
function mailSizeText_(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }

/** 제목·본문(메모 제외)을 만든다. 미리보기와 실제 발송이 같은 글이 되도록 한곳에서 만든다. */
function docMailText_(o) {
  const files = docFilesOf_(o);
  const subject = '[호남고속선 재해예방공사] ' + o.kind + ' ' + o.docNo + (docRevNo_(o) > 0 ? '(개정 ' + docRevNo_(o) + ')' : '') + ' ' + o.title;
  const L = [];
  L.push('안녕하세요. 호남고속선 정읍~광주송정 등 28개소 재해예방공사 현장입니다.');
  L.push('아래 ' + o.kind + '를 송부하오니 검토 후 회신하여 주시기 바랍니다.');
  L.push('');
  L.push('■ 문서번호: ' + o.docNo + (docRevNo_(o) > 0 ? ' (개정 ' + docRevNo_(o) + ')' : ''));
  L.push('■ 구분: ' + o.kind + (o.cat ? ' [' + o.cat + ']' : ''));
  L.push('■ 제목: ' + o.title);
  if (o.kind === '품의' && o.amount) L.push('■ 집행금액: ' + o.amount);
  if (o.summary) { L.push('■ 요지:'); String(o.summary).split(/\r?\n/).forEach(function (t) { L.push('  ' + t); }); }
  if (o.attach) L.push('■ 붙임: ' + o.attach);
  L.push('');
  L.push('첨부: 갑지 PDF 1건' + (files.length ? ', 붙임 파일 ' + files.length + '건' : ''));
  files.forEach(function (f, i) { L.push('  ' + (i + 1) + '. ' + f.name + ' (' + mailSizeText_(Number(f.size) || 0) + ')'); L.push('     SHA-256 ' + f.sha); });
  if (o.seal) { L.push(''); L.push('문서 SHA-256 봉인: ' + o.seal); }
  return { subject: subject.slice(0, 200), body: L.join('\n'), files: files };
}
function docMailTail_(o, memo) {
  return (memo ? '\n' + memo + '\n' : '') + '\n' + docSignoff_(o, o.approver) + '\n';
}

/** 보낼 수 있는 문서인지, 보낼 수 있는 사람인지 확인한다. */
function docMailGuard_(req, me) {
  if (me.role !== MANAGER_ROLE && me.role !== '공무') return { err: fail_('FORBIDDEN', '현장소장과 공무만 본사로 메일을 보낼 수 있습니다.') };
  const sh = ensureDocSheet_(getDb_());
  const o = docFind_(sh, String(req.id || ''));
  if (!o) return { err: fail_('NOT_FOUND', '없는 문서입니다.') };
  if (o.kind === '접수' || o.status !== DST.DONE) return { err: fail_('STATE', '확정된 품의·공문만 본사로 보낼 수 있습니다.') };
  return { sh: sh, o: o };
}
function mailQuota_() { try { return MailApp.getRemainingDailyQuota(); } catch (e) { return null; } }

/** 확인 화면용: 받는 사람·제목·본문·첨부 목록·남은 한도·이미 보냈는지. 아무것도 보내거나 바꾸지 않는다. */
function mailPreview_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const x = docMailGuard_(req, me); if (x.err) return x.err;
  const o = x.o, t = docMailText_(o);
  const total = t.files.reduce(function (a, f) { return a + (Number(f.size) || 0); }, 0);
  return {
    ok: true, id: o.id, docNo: o.docNo, to: HQ_MAIL_TO, canEditTo: me.role === MANAGER_ROLE, maxTo: HQ_MAIL_MAX_TO,
    subject: t.subject, body: t.body, tail: docMailTail_(o, ''), files: t.files.map(docFilePublic_),
    gapjiName: o.docNo + '_' + safeName_(o.title) + '_갑지.pdf', totalBytes: total, maxBytes: HQ_MAIL_MAX_BYTES,
    quota: mailQuota_(), already: docMailInfo_(o), hq: o.hq
  };
}

function sendHqMail_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '현장소장과 공무만 본사로 메일을 보낼 수 있습니다.');
  const tt = mailTo_(req.to, me); if (tt.err) return tt.err;
  const memo = cleanMulti_(req.memo, 300);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const x = docMailGuard_(req, me); if (x.err) return x.err;
    const sh = x.sh, o = x.o;
    const prev = docMailInfo_(o);
    if (prev && req.confirmResend !== true) return fail_('DUP', '이미 ' + prev.at + ' 에 ' + prev.by + ' 님이 ' + prev.to + ' (으)로 보냈습니다.', { already: prev });
    const total0 = docFilesOf_(o).reduce(function (a, f) { return a + (Number(f.size) || 0); }, 0);
    if (total0 > HQ_MAIL_MAX_BYTES) return fail_('SIZE', '붙임 파일 합계가 ' + mailSizeText_(total0) + '로 메일 한도(' + mailSizeText_(HQ_MAIL_MAX_BYTES) + ')를 넘습니다. 파일을 줄이거나 나눠 주세요.');
    const q = mailQuota_();
    if (q === null) return fail_('MAILAUTH', '메일 보내기 권한이 아직 승인되지 않았습니다. 현장소장이 서버(Apps Script)에서 한 번 승인해야 합니다.');
    if (q < tt.list.length) return fail_('QUOTA', '오늘 보낼 수 있는 메일 한도를 다 썼습니다. 내일 다시 보내 주세요.');
    // 갑지 PDF 를 최신 내용으로 다시 만든다(확정 문서의 하단 문구·봉인을 맞추기 위해)
    const warn0 = gapjiRefresh_(o);
    if (warn0.length) return fail_('PDF', warn0[0]);
    docWrite_(sh, o, o._row);
    const blobs = [];
    try {
      const gm = /\/file\/d\/([^\/]+)/.exec(String(o.gapji || ''));
      if (!gm) return fail_('PDF', '갑지 PDF를 찾을 수 없습니다.');
      blobs.push(DriveApp.getFileById(gm[1]).getBlob().copyBlob().setName(o.docNo + '_' + safeName_(o.title) + '_갑지.pdf'));
    } catch (e) { return fail_('PDF', '갑지 PDF를 읽지 못했습니다.'); }
    const files = docFilesOf_(o);
    for (let i = 0; i < files.length; i++) {
      let b;
      try { b = DriveApp.getFileById(files[i].fid).getBlob(); } catch (e) { return fail_('NOT_FOUND', '드라이브에서 첨부파일을 찾을 수 없습니다: ' + files[i].name); }
      if (sha256Hex_(b.getBytes()) !== files[i].sha) return fail_('HASH', '첨부파일 「' + files[i].name + '」이(가) 올릴 때와 다릅니다. 보내지 않았습니다.');
      blobs.push(b.copyBlob().setName(files[i].name));
    }
    const total = blobs.reduce(function (a, b) { return a + b.getBytes().length; }, 0);
    if (total > HQ_MAIL_MAX_BYTES) return fail_('SIZE', '첨부 합계가 ' + mailSizeText_(total) + '로 메일 한도(' + mailSizeText_(HQ_MAIL_MAX_BYTES) + ')를 넘습니다.');
    const t = docMailText_(o);
    const at = nowStr_();
    try {
      MailApp.sendEmail({ to: tt.list.join(','), subject: t.subject, body: t.body + docMailTail_(o, memo), name: HQ_MAIL_NAME, attachments: blobs });
    } catch (e) {
      const m = String(e && e.message || e);
      mailLog_(me.id, o.docNo, tt.list.join(','), t.subject, blobs.length, total, '실패: ' + m.slice(0, 120));
      if (/permission|권한|authoriz/i.test(m)) return fail_('MAILAUTH', '메일 보내기 권한이 아직 승인되지 않았습니다. 현장소장이 서버(Apps Script)에서 한 번 승인해야 합니다.');
      if (/too many|quota|한도/i.test(m)) return fail_('QUOTA', '오늘 보낼 수 있는 메일 한도를 다 썼습니다. 내일 다시 보내 주세요.');
      return fail_('MAIL', '메일을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    }
    // 보냈다 — 이제부터는 기록이 실패해도 보낸 사실은 돌려준다
    o.mail = [at, me.name, tt.list.join(','), blobs.length].join('|');
    let warn = [];
    if (!o.hq) { o.hq = '제출'; o.hqBy = me.name; o.hqAt = at; o.hqSubmitAt = at; o.hqNote = '메일 발송: ' + tt.list.join(','); warn = gapjiRefresh_(o); }
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서메일발송', o.docNo + ' → ' + tt.list.join(',') + ' / 첨부 ' + blobs.length + '건');
    mailLog_(me.id, o.docNo, tt.list.join(','), t.subject, blobs.length, total, '발송');
    return { ok: true, item: docPublic_(o), warn: warn, sent: { to: tt.list, n: blobs.length, at: at } };
  } finally {
    lock.releaseLock();
  }
}
function mailLog_(id, target, to, subject, n, bytes, result) {
  try { ensureSheet_(getDb_(), SHEET_MAIL, ['시각', '로그인ID', '대상', '받는사람', '제목', '첨부수', '첨부크기', '결과']).appendRow([nowStr_(), id, target, to, subject, n, bytes, result]); } catch (e) { }
}
/** 편집기에서 한 번 실행: 메일 보내기 권한 승인 창을 띄우고 오늘 남은 발송 한도를 로그에 남긴다. 메일은 보내지 않는다. */
function mailAuthTest() { Logger.log('메일 보내기 권한 확인 완료. 오늘 남은 발송 한도: ' + MailApp.getRemainingDailyQuota()); }

/** 확정된 품의·공문의 본사 제출·확인 표시. 제출: 현장소장·공무, 확인: 현장소장(제출 뒤), 취소: 현장소장(사유 필수). */
function hqDoc_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const step = String(req.step || ''), note = cleanText_(req.note, 200);
  if (HQ_STEPS.indexOf(step) < 0) return fail_('PARAM', '처리 단계를 알 수 없습니다.');
  if (step === '제출' && me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '현장소장과 공무만 본사 제출을 표시할 수 있습니다.');
  if (step !== '제출' && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '현장소장만 본사 확인·취소를 표시할 수 있습니다.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 문서입니다.');
    if (o.kind === '접수' || o.status !== DST.DONE) return fail_('STATE', '확정된 품의·공문만 본사 제출을 표시할 수 있습니다.');
    if (step === '제출' && o.hq) return fail_('STATE', '이미 본사 ' + o.hq + ' 상태입니다.');
    if (step === '확인' && o.hq !== '제출') return fail_('STATE', o.hq === '확인' ? '이미 본사 확인으로 표시되어 있습니다.' : '본사 제출을 먼저 표시해야 합니다.');
    if (step === '취소') {
      if (!o.hq) return fail_('STATE', '취소할 본사 제출 표시가 없습니다.');
      if (note.length < 2) return fail_('PARAM', '취소하는 사유를 적어 주세요.');
    }
    const at = nowStr_();
    if (step === '취소') { o.hq = ''; o.hqBy = ''; o.hqAt = ''; o.hqSubmitAt = ''; o.hqNote = ''; }
    else { o.hq = step; o.hqBy = me.name; o.hqAt = at; o.hqNote = note; if (step === '제출') o.hqSubmitAt = at; }
    const warn = gapjiRefresh_(o); // 부사장 칸이 바뀌므로 갑지 PDF 를 새로 만든다
    docWrite_(sh, o, o._row);
    audit_(me.id, '문서본사' + step, o.docNo + (note ? ' / ' + note : ''));
    return { ok: true, item: docPublic_(o), warn: warn };
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── 홈 대시보드 (v2.12) ─────────────────────────────
// 홈 화면에 필요한 숫자를 한 번에 계산해서 보낸다. 읽기만 하며 아무것도 바꾸지 않는다.
// 실행예산(금액)은 현장소장·공무에게만 보낸다. 나머지는 로그인한 모든 직원에게 같다.
function dashDays_(a, b) { // 'YYYY-MM-DD' 두 날짜 사이 일수(b - a)
  const pa = String(a).split('-'), pb = String(b).split('-');
  return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
}
function dashHoliday_(d) { for (let i = 0; i < opsHolidays_().length; i++) if (opsHolidays_()[i][0] === d) return true; return false; }
function dashPrevYm_(ym) {
  let y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1;
  if (m < 1) { m = 12; y -= 1; }
  return y + '-' + pad_(m, 2);
}
function dashPlanned_(today, start, end) { // 계획 진행률(달력일 기준 직선)
  if (!start || !end) return null;
  if (today <= start) return 0;
  if (today >= end) return 100;
  return Math.round(dashDays_(start, today) / dashDays_(start, end) * 100);
}

function dashboard_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, isMgr = me.role === MANAGER_ROLE, isGm = isMgr || me.role === '공무';
  const today = nowStr_().slice(0, 10), ym = today.slice(0, 7), pym = dashPrevYm_(ym);
  const ss = getDb_();
  const exps = expRows_(ensureExpSheet_(ss)).filter(function (o) { return o.status !== ST.DEL; });
  const ops = opsRows_(ensureOpsSheet_(ss)).filter(function (o) { return o.status !== OST.DEL; });
  const docs = docRows_(ensureDocSheet_(ss));
  const closed = closedMonths_(true);
  const count = function (list, fn) { return list.filter(fn).length; };

  // ① 오늘 처리할 일
  const todo = [];
  const add = function (key, label, n, unit, tone, go, tag) { if (n > 0) todo.push({ key: key, label: label, n: n, unit: unit, tone: tone, go: go, tag: tag || '' }); };
  const notMine = function (o) { return o.authorId !== me.id; };
  const mine = function (o) { return o.authorId === me.id; };
  const mgrIds = managerIds_();
  add('expAct', '결재할 경비', count(exps, function (o) {
    if (isMgr && mine(o)) return o.status === ST.REVIEW || o.status === ST.APPROVAL; // 소장 본인 경비는 소장이 검토·승인
    return notMine(o) && ((o.status === ST.REVIEW && isGm && (isMgr || !expByManager_(o, mgrIds))) || (o.status === ST.APPROVAL && isMgr));
  }), '건', 'act', 'exp');
  add('opsAct', '확인할 작업일보', isGm ? count(ops, function (o) { return o.status === OST.WAIT && notMine(o); }) : 0, '건', 'act', 'ops');
  add('docAct', '결재할 문서', count(docs, function (o) { return (o.status === DST.REVIEW && isGm && notMine(o)) || (o.status === DST.APPROVAL && isMgr); }), '건', 'act', 'doc');
  add('docLate', '회신 지연 문서', count(docs, function (o) { return o.kind !== '품의' && o.replied !== 'Y' && o.due && (o.status === DST.RECV || o.status === DST.DONE) && String(o.due) < today; }), '건', 'late', 'doc');
  add('expFix', '반려된 내 경비', count(exps, function (o) { return mine(o) && o.status === ST.REJECT; }), '건', 'fix', 'exp');
  add('opsFix', '반려된 내 작업일보', count(ops, function (o) { return mine(o) && o.status === OST.REJECT; }), '건', 'fix', 'ops');
  add('docFix', '반려된 내 문서', count(docs, function (o) { return mine(o) && o.status === DST.REJECT; }), '건', 'fix', 'doc');
  const planStarts = Object.keys(opsPlan_()).map(function (k) { return opsPlan_()[k][0]; }).sort();
  const first = planStarts[0] || '', lastEnd = Object.keys(opsPlan_()).map(function (k) { return opsPlan_()[k][1]; }).sort().pop() || '';
  const hasOps = {}; ops.forEach(function (o) { if (o.status !== OST.REJECT) hasOps[o.date] = true; });
  const workDay = function (d) { return d >= first && !dashHoliday_(d); };
  add('opsToday', '오늘 작업일보 작성', workDay(today) && !hasOps[today] ? 1 : 0, '', 'warn', 'ops', '미작성');
  let missing = 0;
  for (let day = 1; day < Number(today.slice(8, 10)); day++) {
    const ds = ym + '-' + pad_(day, 2);
    if (workDay(ds) && !hasOps[ds]) missing++;
  }
  add('opsMissing', '이번 달 일보 없는 날', missing, '일', 'warn', 'ops');
  // 현장소장·공무가 내린 업무 지시 — 담당자 본인 화면에 한 건씩, 내가 지시한 것은 한 줄로
  const taskOpen = taskRows_(ensureTaskSheet_(ss)).filter(function (o) { return o.status === TST.OPEN; });
  const myTasks = taskOpen.filter(function (o) { return o.toId === me.id; }).sort(taskOrder_);
  myTasks.slice(0, 5).forEach(function (o) { todo.push(taskTodo_(o, today)); });
  add('taskMore', '지시받은 업무 외 ' + (myTasks.length - 5) + '건', myTasks.length - 5, '건', 'warn', 'task');
  const outTasks = taskOpen.filter(function (o) { return o.byId === me.id && o.toId !== me.id; });
  const outLate = count(outTasks, function (o) { return o.due && o.due < today; });
  add('taskOut', '내가 지시한 업무 진행 중' + (outLate ? ' (기한 지남 ' + outLate + '건)' : ''), outTasks.length, '건', outLate ? 'late' : 'mine', 'task');
  add('docNoOpen', '번호만 받고 발송 기록이 없는 공문', count(docs, function (o) { return mine(o) && o.status === DST.TAKEN && String(o.created).slice(0, 10) <= ymdAdd_(today, -DOCNO_REMIND_DAYS); }), '건', 'warn', 'docno');
  add('docDraft', '작성 중인 내 문서', count(docs, function (o) { return mine(o) && o.status === DST.DRAFT; }), '건', 'mine', 'doc');
  add('expDraft', '작성 중인 내 경비', count(exps, function (o) { return mine(o) && o.status === ST.DRAFT; }), '건', 'mine', 'exp');
  add('opsDraft', '작성 중인 내 작업일보', count(ops, function (o) { return mine(o) && o.status === OST.DRAFT; }), '건', 'mine', 'ops');

  // ② 이번 달 / 지난달 상태
  const cl = closed.filter(function (c) { return c.ym === ym; })[0] || null;
  const claimed = exps.filter(function (o) { return expClaimMonth_(o) === ym; });
  const approved = claimed.filter(function (o) { return o.status === ST.DONE; });
  const monthOps = ops.filter(function (o) { return String(o.date).slice(0, 7) === ym; });
  const month = {
    ym: ym, closed: !!cl, closedBy: cl ? cl.by : '', closedAt: cl ? cl.at : '', hq: cl ? cl.hq.state : '',
    expApproved: approved.length, expTotal: approved.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0),
    expWaiting: count(claimed, function (o) { return o.status === ST.REVIEW || o.status === ST.APPROVAL; }),
    opsDone: count(monthOps, function (o) { return o.status === OST.DONE; }), opsWaiting: count(monthOps, function (o) { return o.status === OST.WAIT; }),
    people: monthOps.reduce(function (a, o) { return a + ((o.status === OST.DONE || o.status === OST.WAIT) ? (Number(o.staff) || 0) + (Number(o.worker) || 0) + (Number(o.safety) || 0) : 0); }, 0)
  };
  const pc = closed.filter(function (c) { return c.ym === pym; })[0] || null;
  const prevHas = exps.some(function (o) { return expClaimMonth_(o) === pym && o.status !== ST.DRAFT && o.status !== ST.REJECT; }) ||
    ops.some(function (o) { return String(o.date).slice(0, 7) === pym && o.status !== OST.DRAFT && o.status !== OST.REJECT; });
  const prev = prevHas ? { ym: pym, closed: !!pc, hq: pc ? pc.hq.state : '' } : null;
  if (prev && !prev.closed && isMgr) add('prevOpen', Number(pym.slice(5, 7)) + '월 마감이 아직입니다', 1, '', 'warn', 'close', '마감 필요');
  if (prev && prev.closed && !prev.hq && isGm) add('prevHq', Number(pym.slice(5, 7)) + '월 본사 제출 표시가 아직입니다', 1, '', 'warn', 'close', '제출 전');

  // ③ 개소별 진행률(올라간 일보 기준 가장 최근 누계 진행률)
  const latest = {};
  ops.forEach(function (o) {
    const s = Number(o.site) || 0; if (!s || o.progress === '' || (o.status !== OST.WAIT && o.status !== OST.DONE)) return;
    const cur = latest[s], p = Number(o.progress);
    if (!cur || o.date > cur.date || (o.date === cur.date && p > cur.pct)) latest[s] = { date: o.date, pct: p };
  });
  const sites = SITES.map(function (r) {
    const no = r[0], pl = opsPlan_()[no] || ['', ''], lt = latest[no] || null, pct = lt ? lt.pct : null;
    const planned = dashPlanned_(today, pl[0], pl[1]), inPlan = !!pl[0] && today >= pl[0] && today <= pl[1];
    let state;
    if (pct !== null && pct >= 100) state = '완료';
    else if (pl[1] && today > pl[1]) state = '지연';
    else if (inPlan) state = ((pct || 0) + 10 < planned) ? '지연' : '진행';
    else state = (pct || 0) > 0 ? '진행' : '예정';
    return { no: no, code: r[1], route: r[2], location: r[3], work: r[4], planStart: pl[0], planEnd: pl[1], pct: pct, planned: planned, state: state, inPlan: inPlan, lastDate: lt ? lt.date : '' };
  });
  const sum = { n: sites.length, done: 0, going: 0, late: 0, soon: 0, avgPct: 0, avgPlan: 0 };
  sites.forEach(function (s) { if (s.state === '완료') sum.done++; else if (s.state === '진행') sum.going++; else if (s.state === '지연') sum.late++; else sum.soon++; sum.avgPct += s.pct || 0; sum.avgPlan += s.planned || 0; });
  sum.avgPct = sites.length ? Math.round(sum.avgPct / sites.length) : 0; sum.avgPlan = sites.length ? Math.round(sum.avgPlan / sites.length) : 0;

  // ④ 실행예산 집행(승인된 경비의 공급가, 검토·승인 대기는 따로) — 금액이라 현장소장·공무에게만
  let budget = null;
  if (isGm) {
    const groups = EXEC_BUDGET.map(function (b) {
      let spent = 0, pending = 0;
      exps.forEach(function (o) {
        if (b.items.indexOf(o.budget) < 0) return;
        if (o.status === ST.DONE) spent += Number(o.supply) || 0; else if (o.status === ST.REVIEW || o.status === ST.APPROVAL) pending += Number(o.supply) || 0;
      });
      return { label: b.label, budget: b.budget, spent: spent, pending: pending };
    });
    budget = { groups: groups, total: groups.reduce(function (a, x) { return { budget: a.budget + x.budget, spent: a.spent + x.spent, pending: a.pending + x.pending }; }, { budget: 0, spent: 0, pending: 0 }) };
  }
  const period = { start: first, end: lastEnd, pct: dashPlanned_(today, first, lastEnd) };
  // ⑤ 루트 폴더 자동처리 기록(예약 작업이 「자동처리기록」 시트에 한 줄씩 남긴다)
  const autoAll = autoRows_(ss), autoOpen = autoAll.filter(function (o) { return o.status === AUTO_OPEN; });
  if (isGm) add('autoTodo', '자동처리 후 확인할 일', autoOpen.length, '건', 'warn', 'auto');
  // v2.33: 착공 후 제출서류 기한(「기준_제출서류」). 시트가 없거나 읽지 못해도 대시보드는 그대로 나온다.
  if (isGm) {
    try {
      const due = refDocDue_(today);
      add('refLate', '제출서류 기한 지남', due.late, '건', 'late', 'ref');
      add('refSoon', '제출서류 기한 임박', due.soon, '건', 'warn', 'ref', due.soon ? (due.min === 0 ? '오늘' : 'D-' + due.min) + ' · ' + due.soon + '건' : '');
    } catch (e) { /* 기준 시트 문제는 기준 자료 화면에서 알린다 */ }
  }
  const auto = { open: autoOpen.length, items: autoAll.slice(-8).reverse().map(autoPublic_), canDone: isGm };
  // ⑥ 작업물 기록(Claude가 공정표·문서를 고칠 때마다 「작업물기록」 시트에 한 줄씩 남긴다) + 지금 쓰는 공정 기준
  const pd = planData_();
  const works = workRows_(ss).slice(-8).reverse();
  const board = boardData_(ss, me, today, taskOpen);
  return { ok: true, today: today, role: me.role, todo: todo, month: month, prev: prev, sites: sites, siteSummary: sum, budget: budget, period: period, auto: auto,
    works: works, plan: { version: pd.version, src: pd.src }, board: board };
}


// ═════════════════════════════ 주간계획 · 현장 게시판 (v2.24) ═════════════════════════════
// 「주간계획」 시트: 공정표만으로는 안 보이는 이번 주 일(감독 입회·자재 반입·점검·회의 등)을 한 줄씩 적는다.
// 현황판 열이 「게시」인 줄만 공개 현황판(로그인 없음)에 나가고, 나머지는 ERP 홈 「현장 게시판」에만 보인다.
const SHEET_WEEK = '주간계획';
const WEEK_HEADERS = ['ID', '날짜', '끝날짜', '구분', '개소', '내용', '현황판', '작성', '작성일시', '긴급']; // v2.34: 맨 뒤에 「긴급」(Y = 갑자기 생긴 일정)
const WEEK_MAX_LINES = 10;
const WEEK_KINDS = ['공정', '점검·입회', '자재·장비', '회의·교육', '행정', '기타'];
function ymdAdd_(ymd, n) { const p = String(ymd).split('-'); const d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return d.toISOString().slice(0, 10); }
function ensureWeekSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_WEEK);
  if (!sh) {
    sh = ss.insertSheet(SHEET_WEEK);
    sh.getRange(1, 1, sh.getMaxRows(), WEEK_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, WEEK_HEADERS.length).setValues([WEEK_HEADERS]);
  }
  // 옛 시트에는 맨 뒤 「긴급」 열의 머리글만 덧붙인다(기존 열·행은 그대로)
  const n = WEEK_HEADERS.length;
  if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
  const h = sh.getRange(1, n).getValue();
  if (h === '' || h === null) { sh.getRange(1, n, sh.getMaxRows(), 1).setNumberFormat('@'); sh.getRange(1, n).setValue(WEEK_HEADERS[n - 1]); }
  return sh;
}
/** 시트를 직접 고쳐도 읽히게: 날짜가 올바른 줄만, 끝날짜가 없으면 하루짜리. 글자는 길이를 자르고 꺾쇠를 뺀다. */
function weekRows_(ss) {
  const sh = ss.getSheetByName(SHEET_WEEK);
  if (!sh || sh.getLastRow() < 2) return [];
  const clean = function (v, n) { return cellStr_(v).replace(/[<>]/g, '').replace(/\s+/g, ' ').slice(0, n); };
  const cols = Math.min(WEEK_HEADERS.length, sh.getMaxColumns()); // 「긴급」 열이 아직 없는 옛 시트도 읽는다
  return sh.getRange(2, 1, sh.getLastRow() - 1, cols).getValues().map(function (r, i) {
    const a = cellStr_(r[1]); let b = cellStr_(r[2]); if (!isYmd_(b) || b < a) b = a;
    return { row: i + 2, id: cellStr_(r[0]), start: a, end: b, kind: clean(r[3], 10) || '기타', site: clean(r[4], 20), text: clean(r[5], 80),
      pub: cellStr_(r[6]) === '게시', by: clean(r[7], 20), at: cellStr_(r[8]), urgent: cellStr_(r[9]) === 'Y' };
  }).filter(function (w) { return isYmd_(w.start) && w.text; })
    .sort(function (x, y) { return x.start < y.start ? -1 : x.start > y.start ? 1 : x.row - y.row; });
}
function weekMonday_(ymd) { const p = ymd.split('-'); const d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); const k = (d.getUTCDay() + 6) % 7; return ymdAdd_(ymd, -k); }
/** ERP 홈 「현장 게시판」: 이번 주·다음 주 주간계획(공개 여부 표시) + 전체 공개 업무(진행 중, 최근 7일 완료) */
function boardData_(ss, me, today, taskOpen) {
  const mon = weekMonday_(today), end = ymdAdd_(mon, 13);
  const week = weekRows_(ss).filter(function (w) { return w.end >= mon && w.start <= end; })
    .map(function (w) { return { id: w.id, start: w.start, end: w.end, kind: w.kind, site: w.site, text: w.text, pub: w.pub, by: w.by, urgent: w.urgent }; });
  const shared = taskOpen.filter(function (o) { return o.share === 'Y'; }).sort(taskOrder_).slice(0, 20).map(function (o) { return taskPublic_(o, today); });
  const recent = taskRows_(ensureTaskSheet_(ss)).filter(function (o) { return o.share === 'Y' && o.status === TST.DONE && String(o.doneAt).slice(0, 10) >= ymdAdd_(today, -7); })
    .sort(function (a, b) { return a.doneAt < b.doneAt ? 1 : -1; }).slice(0, 10).map(function (o) { return taskPublic_(o, today); });
  return { monday: mon, week: week, tasks: shared.concat(recent), canEdit: me.role === MANAGER_ROLE || me.role === '공무', kinds: WEEK_KINDS };
}
function saveWeek_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '작업계획·일정은 현장소장과 공무만 적을 수 있습니다.');
  const a = String(req.start || '').trim(), b0 = String(req.end || '').trim(), site = cleanText_(req.site, 20).replace(/[<>]/g, '');
  const kind = WEEK_KINDS.indexOf(String(req.kind)) >= 0 ? String(req.kind) : '기타';
  // v2.34: 여러 줄을 한 번에(texts, 한 줄 = 한 건) · 고치기(id) · 갑자기 생긴 일정 표시(urgent)
  const raw = Array.isArray(req.texts) ? req.texts : [req.text];
  const texts = raw.map(function (t) { return cleanText_(t, 80).replace(/[<>]/g, ''); }).filter(function (t) { return t; });
  const editId = String(req.id || '').trim();
  if (!validDate_(a)) return fail_('INVALID', '날짜를 골라 주세요.');
  const b = b0 ? b0 : a;
  if (!validDate_(b) || b < a) return fail_('INVALID', '끝 날짜는 시작 날짜와 같거나 뒤여야 합니다.');
  if (ymdAdd_(a, 31) < b) return fail_('INVALID', '한 줄은 31일까지만 적을 수 있습니다. 긴 일정은 공정표에 넣어 주세요.');
  if (!texts.length || texts.some(function (t) { return t.length < 2; })) return fail_('INVALID', '내용을 2자 이상 적어 주세요.');
  if (texts.length > WEEK_MAX_LINES) return fail_('INVALID', '한 번에 ' + WEEK_MAX_LINES + '줄까지만 적을 수 있습니다.');
  if (editId && texts.length !== 1) return fail_('INVALID', '고칠 때는 한 줄만 적어 주세요.');
  const urgent = req.urgent ? 'Y' : '';
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getDb_(), sh = ensureWeekSheet_(ss);
    const ids = [];
    if (editId) {
      if (!/^WK-\d{4}-\d{3,}$/.test(editId)) return fail_('INVALID', '고칠 줄을 찾지 못했습니다. (ERP에서 적은 줄만 여기서 고칠 수 있습니다.)');
      const w = weekRows_(ss).filter(function (x) { return x.id === editId; })[0];
      if (!w) return fail_('NOT_FOUND', '이미 지워졌거나 없는 줄입니다.');
      if (me.role !== MANAGER_ROLE && w.by !== me.name) return fail_('FORBIDDEN', '적은 사람 또는 현장소장만 고칠 수 있습니다.');
      sh.getRange(w.row, 2, 1, 6).setNumberFormat('@');
      sh.getRange(w.row, 2, 1, 6).setValues([[a, b === a ? '' : b, kind, site, texts[0], req.pub ? '게시' : 'ERP만']]); // 날짜~현황판. ID·작성·작성일시는 그대로
      sh.getRange(w.row, WEEK_HEADERS.length).setNumberFormat('@'); sh.getRange(w.row, WEEK_HEADERS.length).setValue(urgent);
      ids.push(editId);
      audit_(me.id, '주간계획수정', editId + ' / ' + a + (req.pub ? ' / 현황판게시' : ''));
    } else {
      texts.forEach(function (text) {
        const id = 'WK-' + a.slice(0, 4) + '-' + pad_(nextSeq_('WK:' + a.slice(0, 4)), 3);
        const row = sh.getLastRow() + 1;
        sh.getRange(row, 1, 1, WEEK_HEADERS.length).setNumberFormat('@');
        sh.getRange(row, 1, 1, WEEK_HEADERS.length).setValues([[id, a, b === a ? '' : b, kind, site, text, req.pub ? '게시' : 'ERP만', me.name, nowStr_(), urgent]]);
        ids.push(id);
      });
      audit_(me.id, '주간계획', ids.join(',') + ' / ' + a + (req.pub ? ' / 현황판게시' : '') + (urgent ? ' / 갑자기 생긴 일정' : ''));
    }
    try { CacheService.getScriptCache().remove('publicPlan_v2'); } catch (e) { /* 캐시는 60초 뒤 저절로 바뀜 */ }
    return { ok: true, id: ids[0], ids: ids };
  } finally {
    lock.releaseLock();
  }
}
/** v2.34 「작업계획·일정」 화면: from부터 days일 동안 걸친 줄(직원 모두 보기). 현장소장·공무가 적고, 고치기·지우기는 적은 사람 또는 현장소장. */
function listPlan_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, today = nowStr_().slice(0, 10);
  const from = validDate_(String(req.from || '')) ? String(req.from) : today;
  const days = Math.min(62, Math.max(1, intOrNull_(req.days) || 14)), to = ymdAdd_(from, days - 1);
  const ss = getDb_(); ensureWeekSheet_(ss);
  const canEdit = me.role === MANAGER_ROLE || me.role === '공무';
  const items = weekRows_(ss).filter(function (w) { return w.end >= from && w.start <= to; }).map(function (w) {
    return { id: w.id, start: w.start, end: w.end, kind: w.kind, site: w.site, text: w.text, pub: w.pub, urgent: w.urgent, by: w.by, at: w.at,
      mine: canEdit && /^WK-\d{4}-\d{3,}$/.test(w.id) && (me.role === MANAGER_ROLE || w.by === me.name) };
  });
  return { ok: true, today: today, from: from, to: to, days: days, canEdit: canEdit, kinds: WEEK_KINDS, maxLines: WEEK_MAX_LINES, items: items, holidays: opsHolidays_() };
}
function delWeek_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '주간계획은 현장소장과 공무만 지울 수 있습니다.');
  const id = String(req.id || '').trim();
  if (!/^WK-\d{4}-\d{3,}$/.test(id)) return fail_('INVALID', '지울 줄을 찾지 못했습니다. (ERP에서 적은 줄만 여기서 지울 수 있습니다.)');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getDb_(), sh = ss.getSheetByName(SHEET_WEEK);
    const w = sh ? weekRows_(ss).filter(function (x) { return x.id === id; })[0] : null;
    if (!w) return fail_('NOT_FOUND', '이미 지워졌거나 없는 줄입니다.');
    if (me.role !== MANAGER_ROLE && w.by !== me.name) return fail_('FORBIDDEN', '적은 사람 또는 현장소장만 지울 수 있습니다.');
    sh.deleteRow(w.row);
    audit_(me.id, '주간계획삭제', id + ' / ' + w.start + ' / ' + w.text.slice(0, 30));
    try { CacheService.getScriptCache().remove('publicPlan_v2'); } catch (e) { /* 무시 */ }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}


// ═════════════════════════════ 업무 지시 ═════════════════════════════
// 현장소장·공무가 팀원에게 할 일(제목·기한·긴급)을 내리면 담당자 대시보드의 「오늘 처리할 일」에 뜬다. 담당자가 완료하면 사라진다.
const SHEET_TASK = '업무지시';
const TST = { OPEN: '진행', DONE: '완료', CANCEL: '취소' };
const TASK_FIELDS = [['id', 'ID'], ['title', '제목'], ['memo', '내용'], ['toId', '담당자ID'], ['to', '담당자'], ['due', '기한'], ['urgent', '긴급'], ['status', '상태'],
  ['byId', '지시자ID'], ['by', '지시자'], ['created', '지시일시'], ['doneBy', '완료자'], ['doneAt', '완료일시'], ['doneMemo', '완료메모'], ['reason', '취소사유'], ['updated', '수정일시'],
  ['share', '전체공개'], ['board', '현황판게시']]; // v2.24: 전체공개=직원 모두 보기, 현황판게시=공개 현황판에 제목·기한만
const TASK_HEADERS = TASK_FIELDS.map(function (f) { return f[1]; });

function ensureTaskSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_TASK);
  if (!sh) {
    sh = ss.insertSheet(SHEET_TASK);
    sh.getRange(1, 1, sh.getMaxRows(), TASK_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, TASK_HEADERS.length).setValues([TASK_HEADERS]);
  } else if (sh.getLastColumn() < TASK_HEADERS.length) { // 옛 시트: 뒤에 새 열 머리만 덧붙인다(기존 행은 그대로)
    if (sh.getMaxColumns() < TASK_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), TASK_HEADERS.length - sh.getMaxColumns());
    sh.getRange(1, 1, sh.getMaxRows(), TASK_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, TASK_HEADERS.length).setValues([TASK_HEADERS]);
  }
  return sh;
}

function taskRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, TASK_HEADERS.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    TASK_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] === null || r[k] === undefined ? '' : String(r[k]); });
    return o;
  });
}

function taskWrite_(sh, o, rowNo) {
  o.updated = nowStr_();
  const arr = TASK_FIELDS.map(function (f) { return o[f[0]] === undefined || o[f[0]] === null ? '' : String(o[f[0]]); });
  const row = rowNo || (sh.getLastRow() + 1);
  sh.getRange(row, 1, 1, TASK_HEADERS.length).setNumberFormat('@');
  sh.getRange(row, 1, 1, TASK_HEADERS.length).setValues([arr]);
  o._row = row;
}

function taskFind_(rows, id) {
  for (let i = 0; i < rows.length; i++) if (rows[i].id === id && rows[i].status !== TST.CANCEL) return rows[i];
  return null;
}

/** 급한 것 먼저: 기한이 이른 순(기한 없음은 맨 뒤) → 긴급 → 지시 순서 */
function taskOrder_(a, b) {
  const da = a.due || '9999-12-31', db = b.due || '9999-12-31';
  if (da !== db) return da < db ? -1 : 1;
  if ((a.urgent === 'Y') !== (b.urgent === 'Y')) return a.urgent === 'Y' ? -1 : 1;
  return a.created < b.created ? -1 : a.created > b.created ? 1 : (a.id < b.id ? -1 : 1);
}

function taskPublic_(o, today) {
  const open = o.status === TST.OPEN;
  return { id: o.id, title: o.title, memo: o.memo, toId: o.toId, to: o.to, due: o.due, urgent: o.urgent === 'Y', status: o.status, byId: o.byId, by: o.by, created: o.created,
    doneBy: o.doneBy, doneAt: o.doneAt, doneMemo: o.doneMemo, daysLeft: open && o.due ? dashDays_(today, o.due) : null,
    share: o.share === 'Y', board: o.board === 'Y' };
}

function taskTodo_(o, today) {
  const days = o.due ? dashDays_(today, o.due) : null, urgent = o.urgent === 'Y';
  let tag, tone;
  if (days === null) { tag = urgent ? '긴급' : '기한 없음'; tone = urgent ? 'act' : 'warn'; }
  else if (days < 0) { tag = (-days) + '일 지남'; tone = 'late'; }
  else if (days === 0) { tag = '오늘까지'; tone = 'act'; }
  else if (days === 1) { tag = '내일까지'; tone = 'act'; }
  else { tag = 'D-' + days; tone = urgent ? 'act' : 'warn'; }
  return { key: 'task:' + o.id, label: (urgent ? '[긴급] ' : '') + '지시: ' + o.title + ' (' + o.by + ')', n: 1, unit: '', tone: tone, go: 'task', tag: tag };
}

function taskCanManage_(o, me) { return me.role === MANAGER_ROLE || o.byId === me.id; }

function listTasks_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, isMgr = me.role === MANAGER_ROLE, isGm = isMgr || me.role === '공무';
  const today = nowStr_().slice(0, 10);
  const rows = taskRows_(ensureTaskSheet_(getDb_())).filter(function (o) { return o.status !== TST.CANCEL && (isMgr || o.toId === me.id || o.byId === me.id || o.share === 'Y'); });
  const open = rows.filter(function (o) { return o.status === TST.OPEN; }).sort(taskOrder_);
  const done = rows.filter(function (o) { return o.status === TST.DONE; }).sort(function (a, b) { return a.doneAt < b.doneAt ? 1 : a.doneAt > b.doneAt ? -1 : 0; }).slice(0, 100);
  let staff = [];
  if (isGm) staff = readUsers_(ensureUsersSheet_(getDb_())).filter(function (r) { return r[COL.active] === 'Y'; }).map(function (r) { return { id: String(r[COL.id]), name: String(r[COL.name]), role: String(r[COL.role]), title: String(r[COL.title] || ''), duty: splitDuty_(r[COL.duty]).join(', ') }; });
  return { ok: true, today: today, items: open.concat(done).map(function (o) { return taskPublic_(o, today); }), staff: staff, canAssign: isGm };
}

function saveTask_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '업무 지시는 현장소장과 공무만 할 수 있습니다.');
  const today = nowStr_().slice(0, 10);
  const title = cleanText_(req.title, 60), memo = cleanMulti_(req.memo, 500), due = String(req.due || '').trim(), toId = String(req.toId || '').trim();
  if (title.length < 2) return fail_('INVALID', '업무 제목을 2자 이상 입력해 주세요.');
  if (due && !validDate_(due)) return fail_('INVALID', '기한 날짜가 올바르지 않습니다.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getDb_();
    const u = findUser_(ensureUsersSheet_(ss), toId);
    if (!u || u.row[COL.active] !== 'Y') return fail_('INVALID', '담당자를 선택해 주세요. (사용 중인 직원만 지정할 수 있습니다.)');
    const sh = ensureTaskSheet_(ss), rows = taskRows_(sh);
    let o = null;
    if (req.id) {
      o = taskFind_(rows, String(req.id));
      if (!o) return fail_('NOT_FOUND', '없는 업무 지시입니다.');
      if (!taskCanManage_(o, me)) return fail_('FORBIDDEN', '지시한 사람 또는 현장소장만 고칠 수 있습니다.');
      if (o.status !== TST.OPEN) return fail_('STATE', '진행 중인 업무만 고칠 수 있습니다. 완료된 업무는 다시 진행으로 돌린 뒤 고쳐 주세요.');
    }
    if (due && due < today && (!o || o.due !== due)) return fail_('INVALID', '기한은 오늘 이후 날짜로 정해 주세요.');
    if (!o) o = { id: 'TSK-' + today.slice(0, 4) + '-' + pad_(nextSeq_('TSK:' + today.slice(0, 4)), 3), status: TST.OPEN, byId: me.id, by: me.name, created: nowStr_(), doneBy: '', doneAt: '', doneMemo: '', reason: '' };
    o.title = title; o.memo = memo; o.toId = String(u.row[COL.id]); o.to = String(u.row[COL.name]); o.due = due; o.urgent = req.urgent ? 'Y' : '';
    o.board = req.board ? 'Y' : ''; o.share = (req.share || req.board) ? 'Y' : ''; // 현황판에 거는 업무는 직원에게도 공개
    const isNew = !o._row;
    taskWrite_(sh, o, o._row);
    audit_(me.id, isNew ? '업무지시' : '업무수정', o.id + ' / ' + o.to + (o.due ? ' / ~' + o.due : '') + (o.board ? ' / 현황판게시' : o.share ? ' / 전체공개' : ''));
    return { ok: true, item: taskPublic_(o, today) };
  } finally {
    lock.releaseLock();
  }
}

function taskChange_(req, action, apply) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, today = nowStr_().slice(0, 10);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureTaskSheet_(getDb_()), o = taskFind_(taskRows_(sh), String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 업무 지시입니다.');
    const bad = apply(o, me); if (bad) return bad;
    taskWrite_(sh, o, o._row);
    audit_(me.id, action, o.id + ' / ' + o.to);
    return { ok: true, item: taskPublic_(o, today) };
  } finally {
    lock.releaseLock();
  }
}

function doneTask_(req) {
  return taskChange_(req, '업무완료', function (o, me) {
    if (o.toId !== me.id && !taskCanManage_(o, me)) return fail_('FORBIDDEN', '담당자, 지시한 사람 또는 현장소장만 완료 처리할 수 있습니다.');
    if (o.status !== TST.OPEN) return fail_('STATE', '이미 완료된 업무입니다.');
    o.status = TST.DONE; o.doneBy = me.name; o.doneAt = nowStr_(); o.doneMemo = cleanText_(req.memo, 200);
    return null;
  });
}

function reopenTask_(req) {
  return taskChange_(req, '업무재개', function (o, me) {
    if (!taskCanManage_(o, me)) return fail_('FORBIDDEN', '지시한 사람 또는 현장소장만 다시 진행으로 돌릴 수 있습니다.');
    if (o.status !== TST.DONE) return fail_('STATE', '완료된 업무만 다시 진행으로 돌릴 수 있습니다.');
    o.status = TST.OPEN; o.doneBy = ''; o.doneAt = ''; o.doneMemo = '';
    return null;
  });
}

function cancelTask_(req) {
  return taskChange_(req, '업무취소', function (o, me) {
    if (!taskCanManage_(o, me)) return fail_('FORBIDDEN', '지시한 사람 또는 현장소장만 취소할 수 있습니다.');
    if (o.status !== TST.OPEN) return fail_('STATE', '진행 중인 업무만 취소할 수 있습니다.');
    const reason = cleanText_(req.reason, 100);
    if (reason.length < 2) return fail_('INVALID', '취소 사유를 2자 이상 적어 주세요.');
    o.status = TST.CANCEL; o.reason = reason;
    return null;
  });
}

// ───────────────────────────── v2.20: 결재함 · 자동처리 기록 ─────────────────────────────
/** 결재함: 내가 지금 검토·승인·확인할 경비·문서·작업일보를 한 건씩 돌려준다(읽기 전용). */
function approvalQueue_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, isMgr = me.role === MANAGER_ROLE, isGm = isMgr || me.role === '공무';
  const ss = getDb_(), items = [];
  if (isGm) {
    const mgrIds = managerIds_();
    expRows_(ensureExpSheet_(ss)).forEach(function (o) {
      let step = '';
      if (o.status === ST.REVIEW && (isMgr || (o.authorId !== me.id && !expByManager_(o, mgrIds)))) step = 'review'; // 소장 경비는 소장이 직접 검토
      else if (o.status === ST.APPROVAL && isMgr) step = 'approve';
      if (step) items.push({ kind: 'exp', id: o.id, step: step, no: o.docNo, title: o.vendor || o.memo || '(거래처 없음)', date: o.date, author: o.author, amount: Number(o.total) || 0, jeolgyeol: expIsJeolgyeol_(o), sub: [o.category, o.site === '' ? '' : (o.site === '0' ? '공통' : '#' + o.site)].filter(String).join(' · ') });
    });
    docRows_(ensureDocSheet_(ss)).forEach(function (o) {
      let step = '';
      if (o.status === DST.REVIEW && o.authorId !== me.id) step = 'review';
      else if (o.status === DST.APPROVAL && isMgr) step = 'approve';
      if (step) items.push({ kind: 'doc', id: o.id, step: step, no: o.docNo, title: o.title, date: o.date, author: o.author, amount: o.amount || '', sub: [o.kind, o.cat, o.party].filter(String).join(' · ') });
    });
    opsRows_(ensureOpsSheet_(ss)).forEach(function (o) {
      if (o.status === OST.WAIT && o.authorId !== me.id) {
        const people = (Number(o.staff) || 0) + (Number(o.worker) || 0) + (Number(o.safety) || 0);
        items.push({ kind: 'ops', id: o.id, step: 'confirm', no: o.docNo, title: String(o.date).slice(5).replace('-', '. ') + '. 작업일보', date: o.date, author: o.author, amount: '', sub: [Number(o.site) ? '#' + o.site : '공통', o.kind, '출역 ' + people + '명'].filter(String).join(' · ') });
      }
    });
  }
  items.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  return { ok: true, items: items, canApprove: isMgr, canReview: isGm };
}

const SHEET_WORK = '작업물기록';
const WORK_FIELDS = [['at', '일시'], ['title', '작업물'], ['ver', '버전'], ['date', '기준일'], ['link', '링크'], ['change', '변경 내용'], ['by', '작성']];
/** 작업물 기록 읽기(시트가 없으면 빈 목록). 링크는 https 주소만 넘긴다. */
function workRows_(ss) {
  const sh = ss.getSheetByName(SHEET_WORK);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, WORK_FIELDS.length).getValues().map(function (r) {
    const o = {};
    WORK_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] instanceof Date ? Utilities.formatDate(r[k], 'Asia/Seoul', k === 0 ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd') : String(r[k] === null || r[k] === undefined ? '' : r[k]).trim(); });
    if (!/^https:\/\//.test(o.link)) o.link = '';
    return o;
  }).filter(function (o) { return o.title; });
}

const SHEET_AUTO = '자동처리기록';
const AUTO_FIELDS = [['at', '일시'], ['file', '파일'], ['action', '처리'], ['where', '위치·문서번호'], ['todo', '사람이 할 일'], ['status', '상태'], ['by', '확인자'], ['doneAt', '확인일시']];
const AUTO_HEADERS = AUTO_FIELDS.map(function (f) { return f[1]; });
const AUTO_OPEN = '확인 필요', AUTO_DONE = '확인함';

function autoRows_(ss) {
  const sh = ss.getSheetByName(SHEET_AUTO); // 시트가 없으면 아직 기록이 없는 것(예약 작업이 처음 기록할 때 만든다)
  if (!sh) return [];
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, AUTO_HEADERS.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    AUTO_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] === null || r[k] === undefined ? '' : (r[k] instanceof Date ? Utilities.formatDate(r[k], 'Asia/Seoul', 'yyyy-MM-dd HH:mm') : String(r[k])); });
    return o;
  }).filter(function (o) { return o.file || o.action; });
}

function autoPublic_(o) {
  return { row: o._row, at: o.at, file: o.file, action: o.action, where: o.where, todo: o.todo, status: o.status || (o.todo ? AUTO_OPEN : ''), by: o.by, doneAt: o.doneAt };
}

/** 자동처리 기록의 「사람이 할 일」을 확인함으로 표시(공무·현장소장). */
function doneAuto_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (me.role !== '공무' && me.role !== MANAGER_ROLE) return fail_('FORBIDDEN', '공무 또는 현장소장만 표시할 수 있습니다.');
  const row = Number(req.row) || 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = getDb_().getSheetByName(SHEET_AUTO);
    if (!sh || row < 2 || row > sh.getLastRow()) return fail_('NOT_FOUND', '없는 기록입니다.');
    const file = String(sh.getRange(row, 2).getValue() || '');
    if (req.file !== undefined && String(req.file) !== file) return fail_('STATE', '기록이 바뀌었습니다. 새로고침한 뒤 다시 눌러 주세요.');
    sh.getRange(row, 6, 1, 3).setValues([[AUTO_DONE, me.name, nowStr_()]]);
    audit_(me.id, '자동처리확인', file);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}


// ═════════════════════════════ 소장 작업일지 (본인만 보는 개인 기록) ═════════════════════════════
// 현장소장이 하루 한 장씩 남기는 개인 일지. 작업일보(감리 제출용)와 별개로, 협의·지시·문제·설계변경 근거·계약외 투입을 날짜별로 쌓아 검색한다.
// 서버는 작성자 본인 것만 돌려준다(같은 현장소장 역할이라도 남의 일지는 못 본다). 감사 기록에는 날짜만 남기고 내용은 남기지 않는다.
const SHEET_JNL = '소장작업일지';
const JNL_FIELDS = [['id', 'ID'], ['date', '일자'], ['weather', '날씨'], ['temp', '기온'], ['sites', '개소'], ['work', '오늘 한 일'], ['crew', '인원·장비'],
  ['meet', '협의·지시'], ['issue', '문제·특이사항'], ['safety', '안전'], ['change', '설계변경근거'], ['extra', '계약외투입'], ['cost', '비용메모'],
  ['plan', '내일 할 일'], ['tags', '태그'], ['star', '중요'], ['authorId', '작성자ID'], ['author', '작성자'], ['status', '상태'], ['created', '작성일시'], ['updated', '수정일시']];
const JNL_HEADERS = JNL_FIELDS.map(function (f) { return f[1]; });
const JNL_TEXT = { work: 3000, crew: 1000, meet: 2000, issue: 2000, safety: 1000, cost: 1000, plan: 1500 };
const JNL_DEL = '삭제';

function jnlAuth_(req) {
  const g = expAuth_(req); if (g.err) return g;
  if (g.s.role !== MANAGER_ROLE) return { err: fail_('FORBIDDEN', '작업일지는 현장소장만 쓰고 볼 수 있습니다.') };
  return g;
}

function ensureJnlSheet_(ss) {
  let sh = ss.getSheetByName(SHEET_JNL);
  if (!sh) {
    sh = ss.insertSheet(SHEET_JNL);
    sh.getRange(1, 1, sh.getMaxRows(), JNL_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, JNL_HEADERS.length).setValues([JNL_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function jnlRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, JNL_HEADERS.length).getValues().map(function (r, i) {
    const o = { _row: i + 2 };
    JNL_FIELDS.forEach(function (f, k) { o[f[0]] = r[k] === null || r[k] === undefined ? '' : String(r[k]); });
    return o;
  });
}

function jnlWrite_(sh, o, rowNo) {
  o.updated = nowStr_();
  const arr = JNL_FIELDS.map(function (f) { return o[f[0]] === undefined || o[f[0]] === null ? '' : String(o[f[0]]); });
  const row = rowNo || (sh.getLastRow() + 1);
  sh.getRange(row, 1, 1, JNL_HEADERS.length).setNumberFormat('@');
  sh.getRange(row, 1, 1, JNL_HEADERS.length).setValues([arr]);
  o._row = row;
}

function jnlMine_(rows, me) { return rows.filter(function (o) { return o.authorId === me.id && o.status !== JNL_DEL; }); }

function jnlPublic_(o) {
  const out = {};
  JNL_FIELDS.forEach(function (f) { if (f[0] !== 'authorId' && f[0] !== 'author' && f[0] !== 'status') out[f[0]] = o[f[0]] || ''; });
  out.change = o.change === 'Y'; out.extra = o.extra === 'Y'; out.star = o.star === 'Y';
  return out;
}

/** 그날 작업일보(삭제 제외)를 모아 일지 초안 재료로 만든다: 날씨, 개소, 인원·장비, 작업내용 */
function jnlFromOps_(ss, date) {
  const rows = opsRows_(ensureOpsSheet_(ss)).filter(function (o) { return o.date === date && o.status !== OST.DEL; }).map(opsPublic_);
  if (!rows.length) return null;
  const wc = {}; rows.forEach(function (o) { if (o.weather) wc[o.weather] = (wc[o.weather] || 0) + 1; });
  const weather = Object.keys(wc).sort(function (a, b) { return wc[b] - wc[a]; })[0] || '';
  rows.sort(function (a, b) { return a.site - b.site; });
  const sites = [], crew = [], work = [];
  rows.forEach(function (o) {
    const tag = o.site ? '#' + o.site : '공통';
    if (o.site && sites.indexOf(o.site) < 0) sites.push(o.site);
    const ppl = []; if (o.staff) ppl.push('직원 ' + o.staff); if (o.worker) ppl.push('기능공 ' + o.worker); if (o.safety) ppl.push('감시원·신호수 ' + o.safety);
    if (ppl.length || o.equip) crew.push(tag + ' ' + ppl.join(' · ') + (o.equip ? (ppl.length ? ' / ' : '') + o.equip : ''));
    if (o.memo) work.push(tag + (o.kind ? ' [' + o.kind + ']' : '') + ' ' + o.memo + (o.progress !== null ? ' (누계 ' + o.progress + '%)' : ''));
  });
  return { weather: weather, sites: sites.join(', '), crew: crew.join('\n'), work: work.join('\n'), count: rows.length };
}

function listJournal_(req) {
  const g = jnlAuth_(req); if (g.err) return g.err;
  const mine = jnlMine_(jnlRows_(ensureJnlSheet_(getDb_())), g.s).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return { ok: true, today: nowStr_().slice(0, 10), items: mine.map(jnlPublic_) };
}

function getJournal_(req) {
  const g = jnlAuth_(req); if (g.err) return g.err;
  const date = String(req.date || '').trim();
  if (!validDate_(date)) return fail_('INVALID', '날짜가 올바르지 않습니다.');
  const ss = getDb_();
  const mine = jnlMine_(jnlRows_(ensureJnlSheet_(ss)), g.s);
  let item = null, prev = null;
  mine.forEach(function (o) {
    if (o.date === date) item = o;
    else if (o.date < date && (!prev || o.date > prev.date)) prev = o;
  });
  return { ok: true, item: item ? jnlPublic_(item) : null, ops: jnlFromOps_(ss, date), prevPlan: prev && prev.plan ? { date: prev.date, plan: prev.plan } : null };
}

function saveJournal_(req) {
  const g = jnlAuth_(req); if (g.err) return g.err;
  const me = g.s, date = String(req.date || '').trim(), today = nowStr_().slice(0, 10);
  if (!validDate_(date)) return fail_('INVALID', '날짜가 올바르지 않습니다.');
  if (date > today) return fail_('INVALID', '앞으로의 날짜에는 일지를 쓸 수 없습니다. 내일 계획은 「내일 할 일」에 적어 주세요.');
  const v = {
    weather: OPS_WEATHER.indexOf(String(req.weather || '')) >= 0 ? String(req.weather) : '',
    temp: cleanText_(req.temp, 20), tags: cleanText_(req.tags, 120),
    sites: String(req.sites || '').split(/[,\s]+/).map(function (s) { return Number(s); })
      .filter(function (n, i, a) { return n > 0 && a.indexOf(n) === i && SITES.some(function (r) { return r[0] === n; }); }).sort(function (a, b) { return a - b; }).join(', '),
    change: req.change ? 'Y' : '', extra: req.extra ? 'Y' : '', star: req.star ? 'Y' : ''
  };
  Object.keys(JNL_TEXT).forEach(function (k) { v[k] = cleanMulti_(req[k], JNL_TEXT[k]); });
  if (!v.work && !v.meet && !v.issue && !v.safety && !v.cost && !v.plan) return fail_('INVALID', '오늘 한 일, 협의·지시, 문제, 안전, 비용, 내일 할 일 중 하나는 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureJnlSheet_(getDb_());
    let o = null;
    jnlMine_(jnlRows_(sh), me).forEach(function (r) { if (r.date === date) o = r; });
    const isNew = !o;
    if (!o) o = { id: 'JNL-' + date.replace(/-/g, '') + '-' + me.id, date: date, authorId: me.id, author: me.name, status: '작성', created: nowStr_() };
    Object.keys(v).forEach(function (k) { o[k] = v[k]; });
    jnlWrite_(sh, o, o._row);
    audit_(me.id, isNew ? '작업일지작성' : '작업일지수정', date);
    return { ok: true, item: jnlPublic_(o) };
  } finally {
    lock.releaseLock();
  }
}

function deleteJournal_(req) {
  const g = jnlAuth_(req); if (g.err) return g.err;
  const me = g.s, date = String(req.date || '').trim();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureJnlSheet_(getDb_());
    let o = null;
    jnlMine_(jnlRows_(sh), me).forEach(function (r) { if (r.date === date) o = r; });
    if (!o) return fail_('NOT_FOUND', '그 날짜의 일지가 없습니다.');
    o.status = JNL_DEL;
    jnlWrite_(sh, o, o._row);
    audit_(me.id, '작업일지삭제', date);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────────── 공구 자료(개소별 착공내역·설계도면) v2.26 ─────────────────────────────
// 착공내역서(총괄분)의 개소별 내역과 설계도면 이미지를 로그인한 직원에게만 보여 준다(역할 무관, 읽기 전용).
// 자료: 드라이브 폴더 「01_계약·설계도서\공구별도면_ERP」의 site_boq.json · site_dwg.json · 도면 JPG(192매).
// 공유 링크는 만들지 않는다. 서버가 대신 읽어 base64로 보낸다. 자료를 고치면 같은 이름으로 덮어쓰고 캐시(6시간)가 지나면 반영된다.
const SITE_DOC_ROOT = '1kG9dsiNszKCD6U62u_2TtebB4ndr9-YI';
const SITE_DOC_TTL = 21600;
const SITE_DOC_VER = 'v1';

function siteFolder_() { return DriveApp.getFolderById(SITE_DOC_ROOT); }
function siteReadJson_(folder, name) {
  const it = folder.getFilesByName(name);
  if (!it.hasNext()) return null;
  return JSON.parse(it.next().getBlob().getDataAsString('UTF-8'));
}

/** 개소 하나의 내역·도면 목록. 처음 한 번 두 JSON을 읽어 개소별로 나눠 캐시에 넣는다(개소당 약 10KB). */
function siteData_(no) {
  const cache = CacheService.getScriptCache(), key = 'site_' + SITE_DOC_VER + '_' + no;
  try { const hit = cache.get(key); if (hit) return JSON.parse(hit); } catch (e) { /* 캐시 실패는 무시 */ }
  const folder = siteFolder_();
  const boq = siteReadJson_(folder, 'site_boq.json'), dwg = siteReadJson_(folder, 'site_dwg.json');
  if (!boq || !dwg || !boq.sites || !dwg.sites) return null;
  const all = {};
  Object.keys(boq.sites).forEach(function (k) {
    const b = boq.sites[k];
    const d = (dwg.sites[k] || []).map(function (r) { return { seq: Number(r[0]), serial: String(r[1]), code: String(r[2]), title: String(r[3]), scale: String(r[4] || ''), file: String(r[5]) }; });
    all['site_' + SITE_DOC_VER + '_' + k] = JSON.stringify({ no: Number(b.no), name: String(b.name), kind: String(b.kind || ''), total: Number(b.total) || 0, cols: boq.cols, rows: b.rows, src: String(boq.src || ''), made: String(boq.made || ''), drawings: d });
  });
  try { cache.putAll(all, SITE_DOC_TTL); } catch (e) { /* 너무 크면 개소별로 다시 읽는다 */ }
  return all[key] ? JSON.parse(all[key]) : { missing: true };
}

function siteNo_(v) { const n = Number(v); return (n >= 1 && n <= 27 && Math.floor(n) === n) ? n : 0; }

function siteInfo_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const no = siteNo_(req.no); if (!no) return fail_('PARAM', '개소 번호가 올바르지 않습니다.');
  let d;
  try { d = siteData_(no); } catch (e) { return fail_('NOT_READY', '공구 자료를 읽지 못했습니다: ' + String(e && e.message || e)); }
  if (!d) return fail_('NOT_READY', '공구 자료 파일(site_boq.json · site_dwg.json)이 아직 없습니다.');
  if (d.missing) return fail_('NOT_FOUND', no + '번 개소의 내역이 없습니다.');
  return { ok: true, no: d.no, name: d.name, kind: d.kind, total: d.total, cols: d.cols, rows: d.rows, src: d.src, made: d.made,
    drawings: d.drawings.map(function (x) { return { seq: x.seq, serial: x.serial, code: x.code, title: x.title, scale: x.scale }; }) };
}

function siteDrawing_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const no = siteNo_(req.no), seq = Number(req.seq);
  if (!no || !(seq >= 1 && seq <= 30)) return fail_('PARAM', '도면을 고르지 못했습니다.');
  let d;
  try { d = siteData_(no); } catch (e) { return fail_('NOT_READY', '공구 자료를 읽지 못했습니다.'); }
  if (!d || d.missing) return fail_('NOT_FOUND', '도면 목록이 없습니다.');
  const x = d.drawings.filter(function (r) { return r.seq === seq; })[0];
  if (!x) return fail_('NOT_FOUND', '없는 도면입니다.');
  const cache = CacheService.getScriptCache(), ck = 'sdf_' + x.file;
  let blob = null, fid = '';
  try { fid = cache.get(ck) || ''; } catch (e) { fid = ''; }
  if (fid) { try { blob = DriveApp.getFileById(fid).getBlob(); } catch (e) { blob = null; } }
  if (!blob) {
    const it = siteFolder_().getFilesByName(x.file);
    if (!it.hasNext()) return fail_('NOT_FOUND', '도면 파일을 찾을 수 없습니다: ' + x.file);
    const f = it.next(); fid = f.getId(); blob = f.getBlob();
    try { cache.put(ck, fid, SITE_DOC_TTL); } catch (e) { /* 무시 */ }
  }
  return { ok: true, no: no, seq: seq, title: x.title, code: x.code, scale: x.scale, mime: blob.getContentType() || 'image/jpeg', data: Utilities.base64Encode(blob.getBytes()) };
}

// ═══════════════ v2.33: 기준 자료 — 제출서류 기한 · 개소별 조회 · 검색 · 설계변경 이력 · 내역·수량 확인 · 안전보건대장 ═══════════════
// 공무·계약 쪽이 HN28_ERP_DB에 넣은 조회용 시트를 읽는다. 「읽기」 시트는 고치지 않고, 입력 칸으로 정한 열만 쓴다.
// 열은 머리글 이름으로 찾는다(열 순서가 바뀌어도 된다). 금액 열은 현장소장·공무에게만 보낸다.
const REF = { DOCS: '기준_제출서류', SITE: '기준_개소', BOQ: '기준_내역서', QTY: '기준_수량산출', LINK: '연결_내역수량', CHG: '설계변경이력',
  DWG: '기준_도면색인', PUM: '기준_품셈색인', PUMTOC: '기준_품셈목차', HAZ: '기준_안전보건대장' };
const REF_SOON_DAYS = 14;
const CHG_STATUS = { DRAFT: '검토(미제출)', SENT: '제출', TALK: '협의 중', OK: '승인', NO: '반려', DROP: '철회' };
const CHG_NEXT = { '검토(미제출)': ['제출', '철회'], '제출': ['협의 중', '승인', '반려', '철회'], '협의 중': ['승인', '반려', '철회'], '승인': [], '반려': ['검토(미제출)'], '철회': ['검토(미제출)'] };
const CHG_KINDS = ['수량 증가', '수량 감소', '신규 비목', '공법 변경', '신규 항목'];
const LINK_VERDICTS = ['이상 없음', '내역 부족', '내역 과다', '산출서 오류', '보류'];

function refTable_(name) {
  const sh = getDb_().getSheetByName(name);
  if (!sh) return null;
  const lr = sh.getLastRow(), lc = sh.getLastColumn();
  const v = (lr < 1 || lc < 1) ? [[]] : sh.getRange(1, 1, lr, lc).getDisplayValues();
  const head = v[0].map(function (x) { return String(x).trim(); });
  return { sh: sh, head: head, rows: v.slice(1), col: function (n) { return head.indexOf(n); },
    get: function (r, n) { const i = head.indexOf(n); return i < 0 || r[i] === undefined || r[i] === null ? '' : String(r[i]).trim(); } };
}
function refMissing_(name) { return fail_('NO_SHEET', '「' + name + '」 시트가 없습니다. 기준 자료 시트를 확인해 주세요.'); }
function refNum_(v) { const n = Number(String(v === undefined || v === null ? '' : v).replace(/[,\s]/g, '')); return isFinite(n) ? n : 0; }
function refHasNum_(v) { const t = String(v === undefined || v === null ? '' : v).replace(/[,\s]/g, ''); return t !== '' && isFinite(Number(t)); }
function refSiteNo_(v) { const m = /\d+/.exec(String(v || '')); return m ? Number(m[0]) : 0; }
function refMoney_(me) { return me.role === MANAGER_ROLE || me.role === '공무'; }
function refIsDate_(d) { return validDate_(String(d || '')); }
function refAddDays_(d, n) { const t = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)) + n)); return t.toISOString().slice(0, 10); }
function refDayDiff_(a, b) { return Math.round((Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10))) - Date.UTC(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10)))) / 86400000); }
function refKey_(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
/** 정해 둔 입력 칸만 쓴다. 글자는 글자 서식으로(날짜가 다른 모양으로 바뀌지 않게), 숫자는 숫자로. 머리글이 없으면 쓰지 않고 오류. */
function refSet_(t, rowIdx, map) {
  const names = Object.keys(map);
  for (let i = 0; i < names.length; i++) if (t.col(names[i]) < 0) throw new Error('「' + names[i] + '」 열이 없습니다.');
  if (rowIdx + 2 > t.sh.getMaxRows()) t.sh.insertRowsAfter(t.sh.getMaxRows(), rowIdx + 2 - t.sh.getMaxRows());
  names.forEach(function (n) {
    const cell = t.sh.getRange(rowIdx + 2, t.col(n) + 1), v = map[n];
    if (typeof v === 'number') cell.setValue(v); else { cell.setNumberFormat('@'); cell.setValue(String(v)); }
  });
}

// ── ① 제출서류 기한 ──
function refDocItems_() {
  const t = refTable_(REF.DOCS); if (!t) return null;
  const items = [];
  t.rows.forEach(function (r, i) {
    const name = t.get(r, '제출서류'); if (!name) return;
    items.push({ no: t.get(r, '순서'), group: t.get(r, '구분'), name: name, rule: t.get(r, '제출기한(원본)'), base: t.get(r, '기준'), due: t.get(r, '기한일'), advise: t.get(r, '제출 권장일'),
      proc: t.get(r, '절차'), note: t.get(r, '비고'), mark: t.get(r, '수기 표시'), done: t.get(r, '제출일(입력)'), _i: i });
  });
  return { t: t, items: items };
}
/** 대시보드용: 제출일이 비어 있고 기한일이 날짜인 것 중 지난 것과 14일 안에 닥치는 것. */
function refDocDue_(today) {
  const d = refDocItems_(); if (!d) return { late: 0, soon: 0, min: null };
  let late = 0, soon = 0, min = null;
  const lim = refAddDays_(today, REF_SOON_DAYS);
  d.items.forEach(function (x) {
    if (x.done || !refIsDate_(x.due)) return;
    if (x.due < today) late += 1;
    else if (x.due <= lim) { soon += 1; const n = refDayDiff_(today, x.due); if (min === null || n < min) min = n; }
  });
  return { late: late, soon: soon, min: min };
}
function refDocs_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const d = refDocItems_(); if (!d) return refMissing_(REF.DOCS);
  const today = nowStr_().slice(0, 10);
  return { ok: true, today: today, soonDays: REF_SOON_DAYS, canEdit: refMoney_(g.s), items: d.items.map(function (x) { const o = {}; for (const k in x) if (k !== '_i') o[k] = x[k]; return o; }) };
}
function refDocDone_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (!refMoney_(me)) return fail_('FORBIDDEN', '제출일은 현장소장·공무만 적을 수 있습니다.');
  const date = cleanText_(req.date, 10), today = nowStr_().slice(0, 10);
  if (date && (!refIsDate_(date) || date > today)) return fail_('PARAM', '제출일은 오늘까지의 날짜로 적어 주세요.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const d = refDocItems_(); if (!d) return refMissing_(REF.DOCS);
    const hit = d.items.filter(function (x) { return x.no === String(req.no || ''); })[0];
    if (!hit) return fail_('NOT_FOUND', '없는 제출서류입니다.');
    refSet_(d.t, hit._i, { '제출일(입력)': date });
    audit_(me.id, '제출서류제출일', hit.no + ' ' + hit.name + ' → ' + (date || '지움'));
    return { ok: true, no: hit.no, done: date };
  } finally { lock.releaseLock(); }
}

// ── ② 기준 자료 조회(개소별 내역·수량·도면 쪽, 공종·품셈 검색) ──
function refBoqRow_(t, r, money) {
  const o = { id: t.get(r, 'ID'), site: refSiteNo_(t.get(r, '개소')), group: t.get(r, '세부공종'), name: t.get(r, '공종명'), spec: t.get(r, '규격'), qty: t.get(r, '수량'), unit: t.get(r, '단위'), tag: t.get(r, '작업구분'), ho: t.get(r, '일위대가호표') };
  if (money) { o.price = refNum_(t.get(r, '합계단가')); o.amount = refNum_(t.get(r, '금액')); }
  return o;
}
function refSite_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const money = refMoney_(g.s), no = intOrNull_(req.no);
  if (no === null || no < 1) return fail_('PARAM', '개소를 선택해 주세요.');
  const tb = refTable_(REF.BOQ); if (!tb) return refMissing_(REF.BOQ);
  const out = { ok: true, no: no, money: money, site: null, boq: [], qty: [], dwg: [], sum: null };
  const ts = refTable_(REF.SITE);
  if (ts) ts.rows.forEach(function (r) {
    if (refSiteNo_(ts.get(r, '개소')) !== no) return;
    out.site = { route: ts.get(r, '노선'), km: ts.get(r, '위치(km)'), work: ts.get(r, '주요공종'), addr: ts.get(r, '주소'), shift: ts.get(r, '설계작업구분'), team: ts.get(r, '시공조'), start: ts.get(r, '공정시작(v5)'), end: ts.get(r, '공정종료(v5)'), p1: ts.get(r, '도면쪽_시작'), p2: ts.get(r, '도면쪽_끝') };
    if (money) out.site.direct = refNum_(ts.get(r, '직접공사비(계약)'));
  });
  const link = {}, tl = refTable_(REF.LINK);
  if (tl) tl.rows.forEach(function (r) {
    if (refSiteNo_(tl.get(r, '개소')) !== no) return;
    link[tl.get(r, '내역ID')] = { qName: tl.get(r, '산출서 공종명'), qSpec: tl.get(r, '산출서 규격'), qQty: tl.get(r, '산출 수량'), diff: tl.get(r, '차이(내역합-산출)'), status: tl.get(r, '상태'), check: tl.get(r, '확인(입력)') };
  });
  let sum = 0;
  tb.rows.forEach(function (r) {
    if (refSiteNo_(tb.get(r, '개소')) !== no) return;
    const o = refBoqRow_(tb, r, money); o.link = link[o.id] || null; if (money) sum += o.amount; out.boq.push(o);
  });
  if (money) out.sum = sum;
  const tq = refTable_(REF.QTY);
  if (tq) tq.rows.forEach(function (r) {
    if (refSiteNo_(tq.get(r, '개소')) !== no) return;
    out.qty.push({ kind: tq.get(r, '구분'), group: tq.get(r, '공종 구분'), name: tq.get(r, '공종명'), spec: tq.get(r, '규격'), unit: tq.get(r, '단위'), qty: tq.get(r, '산출 수량'), sheet: tq.get(r, '산출서 시트') });
  });
  const td = refTable_(REF.DWG);
  if (td) td.rows.forEach(function (r) {
    if (refSiteNo_(td.get(r, '개소')) !== no) return;
    out.dwg.push({ page: td.get(r, 'PDF쪽'), title: td.get(r, '도면제목'), kind: td.get(r, '종류'), file: td.get(r, '파일'), state: td.get(r, '확인상태') });
  });
  return out;
}
function refSearch_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const money = refMoney_(g.s), q = refKey_(cleanText_(req.q, 40));
  if (q.length < 1) return fail_('PARAM', '찾을 말을 적어 주세요.');
  const MAX = 150;
  if (String(req.kind) === 'pum') {
    const out = { ok: true, kind: 'pum', idx: [], toc: [], more: false };
    const ti = refTable_(REF.PUM);
    if (ti) ti.rows.forEach(function (r) {
      if (refKey_(ti.get(r, '조항') + ti.get(r, '제목') + ti.get(r, '요지') + ti.get(r, '이 공사 적용처')).indexOf(q) < 0) return;
      out.idx.push({ no: ti.get(r, '조항'), title: ti.get(r, '제목'), year: ti.get(r, '판(연도)'), page: ti.get(r, '쪽'), gist: ti.get(r, '요지'), use: ti.get(r, '이 공사 적용처'), note: ti.get(r, '비고') });
    });
    const tt = refTable_(REF.PUMTOC);
    if (tt) tt.rows.forEach(function (r) {
      if (refKey_(tt.get(r, '조항') + tt.get(r, '제목')).indexOf(q) < 0) return;
      if (out.toc.length >= MAX) { out.more = true; return; }
      out.toc.push({ part: tt.get(r, '부문'), chap: tt.get(r, '장'), no: tt.get(r, '조항'), title: tt.get(r, '제목'), page: tt.get(r, '쪽'), year: tt.get(r, '판(연도)') });
    });
    return out;
  }
  const tb = refTable_(REF.BOQ); if (!tb) return refMissing_(REF.BOQ);
  const out = { ok: true, kind: 'boq', money: money, items: [], more: false };
  tb.rows.forEach(function (r) {
    if (refKey_(tb.get(r, '공종명') + tb.get(r, '규격') + tb.get(r, '세부공종')).indexOf(q) < 0) return;
    if (out.items.length >= MAX) { out.more = true; return; }
    out.items.push(refBoqRow_(tb, r, money));
  });
  return out;
}

// ── ③ 설계변경 이력 ──
function chgRows_() {
  const t = refTable_(REF.CHG); if (!t) return null;
  const items = [];
  t.rows.forEach(function (r, i) {
    const id = t.get(r, '변경ID'); if (!id) return;
    items.push({ id: id, status: t.get(r, '상태') || CHG_STATUS.DRAFT, site: t.get(r, '개소'), boqId: t.get(r, '내역ID'), name: t.get(r, '공종명'), spec: t.get(r, '규격'), unit: t.get(r, '단위'), kind: t.get(r, '구분'),
      before: t.get(r, '변경 전 수량'), after: t.get(r, '변경 후 수량'), delta: t.get(r, '증감 수량'), price: t.get(r, '적용 단가'), priceNote: t.get(r, '단가 근거'), amount: t.get(r, '증감 직접공사비'),
      why: t.get(r, '사유'), basis: t.get(r, '근거 문서'), docNo: t.get(r, '제출 문서번호'), sentAt: t.get(r, '제출일'), okAt: t.get(r, '승인일'), note: t.get(r, '비고'), _i: i });
  });
  return { t: t, items: items };
}
function chgPublic_(x, money) {
  const o = {}; for (const k in x) if (k !== '_i') o[k] = x[k];
  o.next = CHG_NEXT[x.status] || [];
  if (!money) { delete o.price; delete o.priceNote; delete o.amount; }
  return o;
}
function chgList_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const money = refMoney_(g.s), d = chgRows_(); if (!d) return refMissing_(REF.CHG);
  const out = { ok: true, money: money, canEdit: money, kinds: CHG_KINDS, statuses: Object.keys(CHG_NEXT), items: d.items.map(function (x) { return chgPublic_(x, money); }), today: nowStr_().slice(0, 10) };
  if (money) {
    const sums = {}; out.statuses.forEach(function (s) { sums[s] = { n: 0, amount: 0 }; });
    d.items.forEach(function (x) { const s = sums[x.status] || (sums[x.status] = { n: 0, amount: 0 }); s.n += 1; s.amount += refNum_(x.amount); });
    out.sums = sums;
  }
  return out;
}
function chgSave_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (!refMoney_(me)) return fail_('FORBIDDEN', '설계변경 건은 현장소장·공무만 적을 수 있습니다.');
  const v = { name: cleanText_(req.name, 60), spec: cleanText_(req.spec, 100), unit: cleanText_(req.unit, 10), kind: String(req.kind || ''), site: cleanText_(req.site, 20), boqId: cleanText_(req.boqId, 10).toUpperCase(),
    priceNote: cleanText_(req.priceNote, 100), why: cleanText_(req.why, 200), basis: cleanText_(req.basis, 200), note: cleanText_(req.note, 200) };
  if (v.name.length < 2) return fail_('PARAM', '공종명을 적어 주세요.');
  if (CHG_KINDS.indexOf(v.kind) < 0) return fail_('PARAM', '구분을 골라 주세요.');
  if (v.why.length < 2) return fail_('PARAM', '사유를 적어 주세요.');
  if (v.boqId && !/^N\d{4}$/.test(v.boqId)) return fail_('PARAM', '내역ID는 N0001 모양입니다. 신규 비목이면 비워 두세요.');
  if (/^\d{1,2}$/.test(v.site)) v.site = v.site + '번';
  const numOrBlank = function (x, name, allowNeg) {
    const t = String(x === undefined || x === null ? '' : x).replace(/[,\s]/g, '');
    if (t === '') return '';
    const n = Number(t);
    if (!isFinite(n) || (!allowNeg && n < 0) || Math.abs(n) > 1e11) throw new Error(name + '은(는) 숫자로 적어 주세요.');
    return n;
  };
  let before, after, price, amount;
  try { before = numOrBlank(req.before, '변경 전 수량'); after = numOrBlank(req.after, '변경 후 수량'); price = numOrBlank(req.price, '적용 단가'); amount = numOrBlank(req.amount, '증감 직접공사비', true); }
  catch (e) { return fail_('PARAM', e.message); }
  let delta = '';
  if (after !== '') delta = Math.round((after - (before === '' ? 0 : before)) * 1000) / 1000;
  if (amount === '' && delta !== '' && price !== '') amount = Math.round(delta * price);
  if (amount !== '') amount = Math.round(amount);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const d = chgRows_(); if (!d) return refMissing_(REF.CHG);
    const t = d.t;
    const cells = { '개소': v.site, '내역ID': v.boqId, '공종명': v.name, '규격': v.spec, '단위': v.unit, '구분': v.kind, '변경 전 수량': before, '변경 후 수량': after, '증감 수량': delta,
      '적용 단가': price, '단가 근거': v.priceNote, '증감 직접공사비': amount, '사유': v.why, '근거 문서': v.basis, '비고': v.note };
    let rowIdx, id;
    if (req.id) {
      const hit = d.items.filter(function (x) { return x.id === String(req.id); })[0];
      if (!hit) return fail_('NOT_FOUND', '없는 설계변경 건입니다.');
      if (hit.status !== CHG_STATUS.DRAFT) return fail_('STATE', '제출한 뒤에는 내용을 고칠 수 없습니다. 「검토(미제출)」일 때만 고칩니다.');
      rowIdx = hit._i; id = hit.id;
    } else {
      let max = 0; d.items.forEach(function (x) { const m = /^C(\d+)$/.exec(x.id); if (m) max = Math.max(max, Number(m[1])); });
      id = 'C' + pad_(max + 1, 3); rowIdx = t.sh.getLastRow() - 1; // 맨 아래 다음 줄
      cells['변경ID'] = id; cells['상태'] = CHG_STATUS.DRAFT;
    }
    refSet_(t, rowIdx, cells);
    audit_(me.id, req.id ? '설계변경수정' : '설계변경추가', id + ' ' + v.name);
    const again = chgRows_().items.filter(function (x) { return x.id === id; })[0];
    return { ok: true, item: chgPublic_(again, true) };
  } finally { lock.releaseLock(); }
}
function chgStatus_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (!refMoney_(me)) return fail_('FORBIDDEN', '상태는 현장소장·공무만 바꿀 수 있습니다.');
  const to = String(req.to || ''), today = nowStr_().slice(0, 10);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const d = chgRows_(); if (!d) return refMissing_(REF.CHG);
    const hit = d.items.filter(function (x) { return x.id === String(req.id || ''); })[0];
    if (!hit) return fail_('NOT_FOUND', '없는 설계변경 건입니다.');
    if ((CHG_NEXT[hit.status] || []).indexOf(to) < 0) return fail_('STATE', '「' + hit.status + '」에서 「' + to + '」(으)로는 바꿀 수 없습니다.');
    const cells = { '상태': to }, date = cleanText_(req.date, 10), reason = cleanText_(req.reason, 100);
    if (to === CHG_STATUS.SENT) {
      const docNo = cleanText_(req.docNo, 40);
      if (docNo.length < 2) return fail_('PARAM', '제출 문서번호를 적어 주세요.');
      if (!refIsDate_(date) || date > today) return fail_('PARAM', '제출일을 오늘까지의 날짜로 적어 주세요.');
      cells['제출 문서번호'] = docNo; cells['제출일'] = date;
    } else if (to === CHG_STATUS.OK) {
      if (!refIsDate_(date) || date > today) return fail_('PARAM', '승인일을 오늘까지의 날짜로 적어 주세요.');
      cells['승인일'] = date;
    } else if (to === CHG_STATUS.NO || to === CHG_STATUS.DROP || to === CHG_STATUS.DRAFT) {
      if (reason.length < 2) return fail_('PARAM', '사유를 적어 주세요.');
      cells['비고'] = (hit.note ? hit.note + ' / ' : '') + '[' + (to === CHG_STATUS.DRAFT ? '다시 검토' : to) + ' ' + today + '] ' + reason;
      if (to === CHG_STATUS.DRAFT) { cells['제출 문서번호'] = ''; cells['제출일'] = ''; cells['승인일'] = ''; }
    }
    refSet_(d.t, hit._i, cells);
    audit_(me.id, '설계변경상태', hit.id + ' ' + hit.status + ' → ' + to);
    const again = chgRows_().items.filter(function (x) { return x.id === hit.id; })[0];
    return { ok: true, item: chgPublic_(again, true) };
  } finally { lock.releaseLock(); }
}

// ── ④ 내역·수량 확인(연결_내역수량의 일치하지 않는 줄) ──
function linkRows_() {
  const t = refTable_(REF.LINK); if (!t) return null;
  const items = [];
  t.rows.forEach(function (r, i) {
    const id = t.get(r, '내역ID'), st = t.get(r, '상태'); if (!id || st.indexOf('일치') === 0) return;
    items.push({ id: id, site: refSiteNo_(t.get(r, '개소')), name: t.get(r, '내역 공종명'), spec: t.get(r, '내역 규격'), qty: t.get(r, '내역 수량'), unit: t.get(r, '단위'), qName: t.get(r, '산출서 공종명'), qSpec: t.get(r, '산출서 규격'),
      qQty: t.get(r, '산출 수량'), bundle: t.get(r, '같은 산출 항목에 묶인 내역 수량 합'), diff: t.get(r, '차이(내역합-산출)'), score: t.get(r, '이름 일치도'), status: st, rows: t.get(r, '묶인 내역 행 수'), check: t.get(r, '확인(입력)'), _i: i });
  });
  return { t: t, items: items };
}
function linkList_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const d = linkRows_(); if (!d) return refMissing_(REF.LINK);
  return { ok: true, canEdit: refMoney_(g.s), verdicts: LINK_VERDICTS, items: d.items.map(function (x) { const o = {}; for (const k in x) if (k !== '_i') o[k] = x[k]; return o; }) };
}
function linkConfirm_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  if (!refMoney_(me)) return fail_('FORBIDDEN', '확인은 현장소장·공무만 적을 수 있습니다.');
  const verdict = String(req.verdict || ''), memo = cleanText_(req.memo, 100);
  if (verdict && LINK_VERDICTS.indexOf(verdict) < 0) return fail_('PARAM', '확인 결과를 골라 주세요.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const d = linkRows_(); if (!d) return refMissing_(REF.LINK);
    const hit = d.items.filter(function (x) { return x.id === String(req.id || ''); })[0];
    if (!hit) return fail_('NOT_FOUND', '확인 대상이 아닌 줄입니다.');
    const text = verdict ? verdict + (memo ? ' · ' + memo : '') + ' (' + me.name + ' ' + nowStr_().slice(0, 10) + ')' : '';
    refSet_(d.t, hit._i, { '확인(입력)': text });
    audit_(me.id, '내역수량확인', hit.id + ' → ' + (verdict || '지움'));
    return { ok: true, id: hit.id, check: text };
  } finally { lock.releaseLock(); }
}

// ── ⑤ 안전보건대장 이행 확인 ──
function hazRows_() {
  const t = refTable_(REF.HAZ); if (!t) return null;
  const items = [];
  t.rows.forEach(function (r, i) {
    const id = t.get(r, 'ID'); if (!id) return;
    items.push({ id: id, field: t.get(r, '분야'), type: t.get(r, '유형'), risk: t.get(r, '유해·위험요인'), design: t.get(r, '설계 위험성 감소대책'), plan: t.get(r, '시공자 이행계획'), note: t.get(r, '비고'),
      date: t.get(r, '이행 확인일(입력)'), who: t.get(r, '확인자(입력)'), action: t.get(r, '조치 내용(입력)'), _i: i });
  });
  return { t: t, items: items };
}
function hazList_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const d = hazRows_(); if (!d) return refMissing_(REF.HAZ);
  return { ok: true, today: nowStr_().slice(0, 10), me: g.s.name, items: d.items.map(function (x) { const o = {}; for (const k in x) if (k !== '_i') o[k] = x[k]; return o; }) };
}
function hazSave_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, today = nowStr_().slice(0, 10);
  const date = cleanText_(req.date, 10), action = cleanText_(req.text, 300); // 요청의 action은 요청 종류라서 조치 내용은 text로 받는다
  let who = cleanText_(req.who, 20);
  if (date) {
    if (!refIsDate_(date) || date > today) return fail_('PARAM', '이행 확인일은 오늘까지의 날짜로 적어 주세요.');
    if (action.length < 2) return fail_('PARAM', '조치 내용을 적어 주세요.');
    if (!who) who = me.name;
  } else if (action || who) return fail_('PARAM', '이행 확인일을 적어 주세요.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const d = hazRows_(); if (!d) return refMissing_(REF.HAZ);
    const hit = d.items.filter(function (x) { return x.id === String(req.id || ''); })[0];
    if (!hit) return fail_('NOT_FOUND', '없는 항목입니다.');
    refSet_(d.t, hit._i, { '이행 확인일(입력)': date, '확인자(입력)': who, '조치 내용(입력)': action });
    audit_(me.id, '안전보건이행확인', hit.id + ' → ' + (date || '지움'));
    return { ok: true, id: hit.id, date: date, who: who, action: action };
  } finally { lock.releaseLock(); }
}

// ═══════════════ v2.35: 공문 번호 받기 ═══════════════
// 구성원이 한글로 공문을 쓰고 CPMS에 올려 보낼 때, 마지막 번호를 기억하지 않아도 되게 번호만 순서대로 내준다.
// 번호는 「공문 쓰기」와 같은 일련번호(호남-공문-연도-NNN)를 쓴다. 폴더·서식은 만들지 않는다. 안 쓰게 된 번호는 결번(voidDoc)으로 남긴다.
const DOCNO_REMIND_DAYS = 3;   // 번호를 받고 이만큼 지나도 발송 기록이 없으면 받은 사람의 「오늘 처리할 일」에 띄운다
const DOCNO_DUP_MIN = 3;       // 같은 사람이 같은 제목으로 이 시간(분) 안에 다시 누르면 새 번호를 내지 않고 방금 번호를 돌려준다
function docNoRow_(o, me) {
  return { id: o.id, docNo: o.docNo, date: o.date, title: o.title, party: o.party, attach: o.ext === 'Y' ? String(o.attach || '').split('\n').filter(function (t) { return t; }) : [], status: o.status, author: o.author, ext: o.ext === 'Y', cpmsNo: o.cpmsNo || '', sentAt: o.sentAt || '', reason: o.status === DST.VOID ? o.reason : '',
    mine: o.authorId === me.id, canSend: o.ext === 'Y' && (o.status === DST.TAKEN || o.status === DST.SENT) && (o.authorId === me.id || me.role === MANAGER_ROLE || me.role === '공무'),
    canVoid: o.ext === 'Y' && o.status === DST.TAKEN && (o.authorId === me.id || me.role === MANAGER_ROLE) };
}
function listDocNo_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, today = nowStr_().slice(0, 10), y = today.slice(0, 4);
  const rows = docRows_(ensureDocSheet_(getDb_())).filter(function (o) { return o.kind === '공문' && String(o.docNo).indexOf('-' + y + '-') > 0; });
  rows.sort(function (a, b) { return a.docNo < b.docNo ? 1 : a.docNo > b.docNo ? -1 : 0; });
  const parties = {}; rows.forEach(function (o) { if (o.party) parties[o.party] = (parties[o.party] || 0) + 1; });
  return { ok: true, today: today, next: '호남-공문-' + y + '-' + pad_(peekSeq_('DOC:공문:' + y) + 1, 3), items: rows.map(function (o) { return docNoRow_(o, me); }),
    parties: Object.keys(parties).sort(function (a, b) { return parties[b] - parties[a]; }).slice(0, 12) };
}
function takeDocNo_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const title = cleanText_(req.title, 80), party = cleanText_(req.party, 60);
  if (title.length < 2) return fail_('PARAM', '공문 제목을 적어 주세요. 나중에 어떤 공문의 번호인지 알 수 있어야 합니다.');
  const att = docNoAttach_(req.attach); if (att.err) return att.err;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_()), now = nowStr_();
    const recent = docRows_(sh).filter(function (o) { return o.ext === 'Y' && o.status === DST.TAKEN && o.authorId === me.id && o.title === title && docNoMinutes_(o.created, now) < DOCNO_DUP_MIN; })[0];
    if (recent) return { ok: true, item: docNoRow_(recent, me), again: true }; // 두 번 누른 것
    const o = { id: 'DOC-' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), docNo: nextDocNo_('공문'), kind: '공문', status: DST.TAKEN, date: now.slice(0, 10), title: title, party: party,
      replied: '', link: '', docId: '', folderId: '', pdf: '', ref: '', summary: '', attach: att.list.join('\n'), note: '', due: '', cat: '', amount: '', reviewer: '', reviewedAt: '', approver: '', approvedAt: '', reason: '',
      hq: '', hqBy: '', hqAt: '', hqSubmitAt: '', hqNote: '', authorId: me.id, author: me.name, created: now, ext: 'Y', cpmsNo: '', sentAt: '' };
    docWrite_(sh, o);
    audit_(me.id, '공문번호발급', o.docNo + ' ' + title);
    return { ok: true, item: docNoRow_(o, me) };
  } finally {
    lock.releaseLock();
  }
}
function docNoMinutes_(a, b) {
  const t = function (s) { const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(String(s)); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : NaN; };
  const d = (t(b) - t(a)) / 60000; return isNaN(d) ? 1e9 : d;
}
/** CPMS에 올려 보낸 뒤 CPMS 문서번호와 발송일을 적는다. 다시 적으면 고쳐진다. 발송일을 비우면 「번호발급」으로 되돌린다. */
function sentDocNo_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s, today = nowStr_().slice(0, 10);
  const cpmsNo = cleanText_(req.cpmsNo, 40), sentAt = cleanText_(req.sentAt, 10);
  if (sentAt && (!validDate_(sentAt) || sentAt > today)) return fail_('PARAM', '발송일은 오늘까지의 날짜로 적어 주세요.');
  if (!sentAt && cpmsNo) return fail_('PARAM', '발송일을 적어 주세요.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 번호입니다.');
    if (o.ext !== 'Y' || (o.status !== DST.TAKEN && o.status !== DST.SENT)) return fail_('STATE', '번호만 받은 공문에만 발송을 기록할 수 있습니다.');
    if (o.authorId !== me.id && me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '번호를 받은 사람 또는 공무·현장소장만 적을 수 있습니다.');
    o.cpmsNo = cpmsNo; o.sentAt = sentAt; o.status = sentAt ? DST.SENT : DST.TAKEN;
    docWrite_(sh, o, o._row);
    audit_(me.id, '공문발송기록', o.docNo + ' / ' + (sentAt ? sentAt + (cpmsNo ? ' / CPMS ' + cpmsNo : '') : '기록 지움'));
    return { ok: true, item: docNoRow_(o, me) };
  } finally {
    lock.releaseLock();
  }
}

// ── v2.36: 번호가 들어간 한글 공문 양식 ──
// 대외 제출 공문 양식(호남-공문-2026-004 양식에서 내용만 비운 것). 회사 주소·대표자·직인 그림이 들어 있어 공개 저장소에 두지 않고 드라이브에서 읽는다.
const DOCNO_TEMPLATE_ID = '1jbHGnnJisyI7h1DF4nnCEk7xZXXXljno'; // _템플릿·자동화\동우_공문양식_v4(대외제출용)_2026-11-27.hwpx — 발신 명의 대표이사 박해림 (v3 1KxZaIvyiu_1w52fQHTlbwrspIH8CF2gR 현장대리인 임석인, v2 1_-Bd7IkspAOyG0AOQBvWZmCwU-Z1_SEu, 둘 다 그대로 보관)
// 양식 안에서 바꿔 넣을 자리(양식에 딱 한 번 나오는 글자). 양식을 바꾸면 여기도 맞춘다.
// 양식을 받을 때마다 늘 바꿔 넣는 글자(현장소장 지시 2026-11-27: 발신 명의는 현장대리인). 드라이브의 양식 파일은 고치지 않는다.
const DOCNO_FIXED = []; // v4 양식에는 발신 명의 「대표이사 박 해 림」이 이미 들어 있다. 명의를 바꿀 때는 양식 파일을 새 판으로 만들거나 여기에 {find, put}을 넣는다
// title은 제목 줄 전체를 찾아 「titlePre + 적은 제목」으로 바꾼다(제목 뒤에 「제출의 건」을 붙이지 않는다 — 최종 양식 기준).
const DOCNO_TITLE_PRE = '제   목 : “호남고속선 정읍~광주송정 등 28개소 재해예방공사” ';
const DOCNO_MARKS = { no: '문서번호 : 호남-공문-2026-', date: '시행일자 : 2026년 11월    일', party: ' : 책임건설사업관리기술인', title: DOCNO_TITLE_PRE + 'ㅇㅇㅇ', titlePre: DOCNO_TITLE_PRE, attach: '◆ 붙임 : ㅇㅇㅇ 1부.  끝.' };
function docNoTemplate_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  try {
    const f = DriveApp.getFileById(DOCNO_TEMPLATE_ID), bytes = f.getBlob().getBytes();
    if (!bytes.length || bytes.length > 1500000) return fail_('DRIVE', '공문 양식 파일의 크기가 맞지 않습니다.');
    return { ok: true, name: f.getName(), size: bytes.length, data: Utilities.base64Encode(bytes), marks: DOCNO_MARKS, fixed: DOCNO_FIXED };
  } catch (e) {
    return fail_('DRIVE', '공문 양식 파일을 읽지 못했습니다. 드라이브 _템플릿·자동화 폴더의 「동우_공문양식_v3(대외제출용)_2026-11-27.hwpx」를 확인해 주세요.');
  }
}

// ── v2.38: 붙임(첨부 자료 제목) ──
// 파일은 ERP에 올리지 않는다(CPMS에 직접 올린다). 제목만 적어 두었다가 한글 공문의 붙임 줄에 넣는다.
const DOCNO_ATTACH_MAX = 10;
function docNoAttach_(raw) {
  const arr = Array.isArray(raw) ? raw : String(raw === undefined || raw === null ? '' : raw).split(/\n/);
  const list = arr.map(function (t) { return cleanText_(t, 80).replace(/[<>]/g, ''); }).filter(function (t) { return t; });
  if (list.length > DOCNO_ATTACH_MAX) return { err: fail_('PARAM', '붙임은 ' + DOCNO_ATTACH_MAX + '건까지 적을 수 있습니다.') };
  return { list: list };
}
function setDocNoAttach_(req) {
  const g = expAuth_(req); if (g.err) return g.err;
  const me = g.s;
  const att = docNoAttach_(req.attach); if (att.err) return att.err;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = ensureDocSheet_(getDb_());
    const o = docFind_(sh, String(req.id || ''));
    if (!o) return fail_('NOT_FOUND', '없는 번호입니다.');
    if (o.ext !== 'Y' || (o.status !== DST.TAKEN && o.status !== DST.SENT)) return fail_('STATE', '번호만 받은 공문의 붙임만 고칠 수 있습니다.');
    if (o.authorId !== me.id && me.role !== MANAGER_ROLE && me.role !== '공무') return fail_('FORBIDDEN', '번호를 받은 사람 또는 공무·현장소장만 고칠 수 있습니다.');
    o.attach = att.list.join('\n');
    docWrite_(sh, o, o._row);
    audit_(me.id, '공문붙임수정', o.docNo + ' / ' + att.list.length + '건');
    return { ok: true, item: docNoRow_(o, me) };
  } finally {
    lock.releaseLock();
  }
}
