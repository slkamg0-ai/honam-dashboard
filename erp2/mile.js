/* HN28 현장 ERP v2.42 — 차량운행일지(개인차량 주유비 지원 기록·월마감)
 * index.html 이 열어 둔 window.ERP2(api·me·showView 등)만 쓴다. 서버가 보낸 글자는 모두 textContent 로만 넣는다. */
(function () {
  'use strict';
  var E = window.ERP2; if (!E) return;
  var $ = E.$, el = E.el;
  var month = '';
  var filter = 'mine';     // mine | all (all = 현장소장만, 인원별 집계)
  var items = [];
  var closedList = [];
  var cfg = null;          // { literPrice, econ, rate, canEdit }
  var busy = false;

  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  var km = function (n) { return Number(n || 0).toLocaleString('ko-KR') + 'km'; };
  function setMsg(id, text, info) { var m = $(id); m.className = 'msg' + (info ? ' info' : ''); m.textContent = text || ''; }
  function show(id, on) { $(id).classList.toggle('hide', !on); }
  function fail(msgId, r) { if (E.authLost(r)) return true; if (r && r.ok) return false; setMsg(msgId, (r && r.message) || '처리하지 못했습니다.'); return false; }
  function today() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function isMgr() { var me = E.me(); return !!me && me.role === '현장소장'; }

  function pane(name) { show('mList', name === 'list'); show('mForm', name === 'form'); window.scrollTo(0, 0); }

  function openList() {
    E.showView('vMile'); pane('list');
    if (!month) month = today().slice(0, 7);
    $('mMonth').value = month;
    show('mFilters', isMgr());
    show('mCfgBox', isMgr());
    show('mCloseBox', isMgr());
    loadCfg();
    load();
  }
  $('tileMile').onclick = openList;
  $('mBack').onclick = function () { E.showView('vHome'); };
  E.onLeave.push(function () {
    items = []; closedList = []; cfg = null; month = ''; filter = 'mine';
    $('mItems').textContent = ''; $('mPeople').textContent = ''; $('mSum').textContent = ''; setMsg('mMsg', '');
  });

  function shiftMonth(d) {
    if (!month) return;
    var y = +month.slice(0, 4), m = +month.slice(5, 7) + d;
    if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
    month = y + '-' + (m < 10 ? '0' : '') + m; $('mMonth').value = month; load();
  }
  $('mPrev').onclick = function () { shiftMonth(-1); };
  $('mNext').onclick = function () { shiftMonth(1); };
  $('mThis').onclick = function () { month = today().slice(0, 7); $('mMonth').value = month; load(); };
  $('mMonth').onchange = function () { if (/^\d{4}-\d{2}$/.test($('mMonth').value)) { month = $('mMonth').value; load(); } };

  $('mFAll').onclick = function () { filter = 'all'; drawFilterSel(); load(); };
  $('mFMine').onclick = function () { filter = 'mine'; drawFilterSel(); load(); };
  function drawFilterSel() { $('mFAll').className = filter === 'all' ? 'sel' : ''; $('mFMine').className = filter === 'mine' ? 'sel' : ''; }
  drawFilterSel();

  function loadCfg() {
    E.api('mileCfg', {}, 20000).then(function (r) {
      if (E.authLost(r)) return;
      if (!r.ok) { cfg = null; return; }
      cfg = r;
      if (isMgr()) {
        $('mCfgLp').value = r.literPrice; $('mCfgEc').value = r.econ;
        $('mCfgNote').textContent = '적용 단가: ' + r.rate + '원/km' + (r.updated ? ' (최근 수정: ' + r.by + ', ' + r.updated.slice(0, 16) + ')' : '') + ' — 이미 저장된 기록의 단가는 바뀌지 않고, 새로 쓰는 기록부터 적용됩니다.';
      }
    });
  }

  $('mCfgSave').onclick = function () {
    var lp = Number($('mCfgLp').value), ec = Number($('mCfgEc').value);
    setMsg('mCfgMsg', '저장 중…', true); $('mCfgSave').disabled = true;
    E.api('saveMileCfg', { literPrice: lp, econ: ec }, 20000).then(function (r) {
      $('mCfgSave').disabled = false;
      if (fail('mCfgMsg', r)) return;
      cfg = r.cfg; $('mCfgLp').value = cfg.literPrice; $('mCfgEc').value = cfg.econ;
      $('mCfgNote').textContent = '적용 단가: ' + cfg.rate + '원/km — 저장했습니다.';
      setMsg('mCfgMsg', '', false);
    });
  };

  function load() {
    setMsg('mMsg', '불러오는 중…', true);
    var req = { month: month, all: filter === 'all' };
    E.api('listMileage', req, 25000).then(function (r) {
      if (E.authLost(r)) return;
      if (!r.ok) { items = []; render(); setMsg('mMsg', r.message || '목록을 불러오지 못했습니다.'); return; }
      items = r.items; closedList = r.closed || [];
      setMsg('mMsg', '');
      if (cfg) cfg.rate = r.rate || cfg.rate;
      renderClose();
      if (filter === 'all') loadSummary(); else render();
    });
  }

  function loadSummary() {
    E.api('mileMonthSummary', { month: month }, 25000).then(function (r) {
      if (E.authLost(r)) return;
      if (!r.ok) { setMsg('mMsg', r.message || '집계를 불러오지 못했습니다.'); return; }
      renderSummary(r);
    });
  }

  function closedOf(ym) { return closedList.filter(function (c) { return c.ym === ym; })[0] || null; }

  function renderClose() {
    if (!isMgr()) return;
    var c = closedOf(month);
    $('mCloseInfo').textContent = c ? (month + ' 마감됨 · ' + c.by + ' · ' + c.at.slice(0, 16) + ' · ' + c.count + '건 ' + won(c.total)) : month + '은(는) 아직 마감되지 않았습니다.';
    show('mClose', !c); show('mReopen', !!c);
  }

  $('mClose').onclick = function () {
    if (busy) return;
    if (!confirm(month + '을(를) 마감합니다. 마감하면 이 달 기록은 새로 쓰거나 지울 수 없습니다. 계속할까요?')) return;
    busy = true; $('mClose').disabled = true;
    E.api('closeMileMonth', { ym: month }, 20000).then(function (r) {
      busy = false; $('mClose').disabled = false;
      if (fail('mMsg', r)) return;
      setMsg('mMsg', month + ' 마감 완료 · ' + r.count + '건 ' + won(r.total), true);
      load();
    });
  };
  $('mReopen').onclick = function () {
    if (busy) return;
    var reason = prompt(month + ' 마감을 해제합니다.\n해제 사유를 적어 주세요 (필수, 기록으로 남습니다):');
    if (reason === null) return;
    if (reason.trim().length < 2) { setMsg('mMsg', '해제 사유를 2자 이상 적어 주세요.'); return; }
    busy = true; $('mReopen').disabled = true;
    E.api('reopenMileMonth', { ym: month, reason: reason.trim() }, 20000).then(function (r) {
      busy = false; $('mReopen').disabled = false;
      if (fail('mMsg', r)) return;
      setMsg('mMsg', month + ' 마감을 해제했습니다.', true);
      load();
    });
  };

  function render() {
    var sum = $('mSum'); sum.textContent = '';
    var box = $('mItems'); box.textContent = '';
    $('mPeople').textContent = '';
    var total = items.reduce(function (a, i) { return a + i.amount; }, 0);
    var totalKm = items.reduce(function (a, i) { return a + i.km; }, 0);
    sum.appendChild(document.createTextNode(month.replace('-', '년 ') + '월 · ' + items.length + '건 · 주행거리 ' + km(totalKm) + ' · 지원금액 ' + won(total)));
    var c = closedOf(month);
    if (c) { sum.appendChild(document.createElement('br')); sum.appendChild(document.createTextNode('이 달은 마감되었습니다 (' + c.by + ', ' + c.at.slice(0, 16) + '). 새 기록을 쓸 수 없습니다.')); }
    if (!items.length) { box.appendChild(el('div', 'desc', '이 달에 등록된 기록이 없습니다.')); return; }
    items.forEach(function (i) {
      var row = el('div', 'xi');
      var r1 = el('div', 'r1'); r1.appendChild(el('span', '', i.purpose || '(용무 없음)')); r1.appendChild(el('span', '', won(i.amount)));
      var r2 = el('div', 'r2');
      var route = (i.from || '') && (i.to || '') ? (i.from + ' → ' + i.to + ' · ') : '';
      r2.appendChild(document.createTextNode(i.date.slice(5) + ' · ' + route + km(i.km) + ' · ' + i.rate + '원/km' + (i.plate ? ' · ' + i.plate : '')));
      row.appendChild(r1); row.appendChild(r2);
      if (!c && (i.authorId === (E.me() || {}).loginId || isMgr())) {
        var del = el('button', 'sm'); del.type = 'button'; del.textContent = '지우기'; del.style.marginTop = '6px';
        del.onclick = function (ev) { ev.stopPropagation(); delItem(i); };
        row.appendChild(del);
      }
      box.appendChild(row);
    });
  }

  function renderSummary(r) {
    var sum = $('mSum'); sum.textContent = '';
    sum.appendChild(document.createTextNode(month.replace('-', '년 ') + '월 전체 · ' + r.count + '건 · 주행거리 ' + km(r.totalKm) + ' · 지원금액 ' + won(r.total)));
    var c = closedOf(month);
    if (c) { sum.appendChild(document.createElement('br')); sum.appendChild(document.createTextNode('이 달은 마감되었습니다 (' + c.by + ', ' + c.at.slice(0, 16) + ').')); }
    $('mItems').textContent = '';
    var box = $('mPeople'); box.textContent = '';
    if (!r.byPerson.length) { box.appendChild(el('div', 'desc', '이 달에 등록된 기록이 없습니다.')); return; }
    r.byPerson.forEach(function (p) {
      var row = el('div', 'xi');
      var r1 = el('div', 'r1'); r1.appendChild(el('span', '', p.name)); r1.appendChild(el('span', '', won(p.amount)));
      var r2 = el('div', 'r2'); r2.appendChild(document.createTextNode(p.count + '건 · 주행거리 ' + km(p.km)));
      row.appendChild(r1); row.appendChild(r2); box.appendChild(row);
    });
  }

  function delItem(i) {
    if (!confirm(i.date + ' · ' + (i.purpose || '') + ' (' + won(i.amount) + ') 기록을 지울까요?')) return;
    E.api('deleteMileage', { id: i.id }, 20000).then(function (r) {
      if (fail('mMsg', r)) return;
      load();
    });
  }

  // ── 등록 폼 ──
  $('mNew').onclick = function () {
    pane('form');
    $('mDate').value = today(); $('mPlate').value = ''; $('mPurpose').value = ''; $('mFrom').value = ''; $('mTo').value = '';
    $('mStart').value = ''; $('mEnd').value = ''; $('mPreview').textContent = ''; setMsg('mFMsg', '');
    if (!cfg) loadCfg();
  };
  $('mCancel').onclick = function () { pane('list'); };
  function updatePreview() {
    var s = Number($('mStart').value), e = Number($('mEnd').value);
    if (!$('mStart').value || !$('mEnd').value || !isFinite(s) || !isFinite(e) || e <= s) { $('mPreview').textContent = ''; return; }
    var k = e - s, rate = (cfg && cfg.rate) || 0;
    $('mPreview').textContent = '주행거리 ' + km(k) + (rate ? ' · 지원금액(예상) ' + won(k * rate) + ' (' + rate + '원/km)' : '');
  }
  $('mStart').oninput = updatePreview; $('mEnd').oninput = updatePreview;

  $('mSave').onclick = function () {
    if (busy) return;
    var p = {
      date: $('mDate').value, plate: $('mPlate').value.trim(), purpose: $('mPurpose').value.trim(),
      from: $('mFrom').value.trim(), to: $('mTo').value.trim(), startOdo: $('mStart').value.trim(), endOdo: $('mEnd').value.trim()
    };
    if (!p.date) { setMsg('mFMsg', '날짜를 입력해 주세요.'); return; }
    if (p.purpose.length < 2) { setMsg('mFMsg', '용무(출장 목적)를 입력해 주세요.'); return; }
    busy = true; $('mSave').disabled = true; setMsg('mFMsg', '저장 중…', true);
    E.api('saveMileage', p, 20000).then(function (r) {
      busy = false; $('mSave').disabled = false;
      if (fail('mFMsg', r)) return;
      pane('list'); load();
    });
  };
})();
