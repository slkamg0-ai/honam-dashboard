/* HN28 현장 ERP v2.34 — 작업계획·일정: 내일과 앞으로 1~2주의 작업계획, 갑자기 생긴 일정을 적고 직원 모두가 본다.
 * 「주간계획」 시트를 그대로 쓴다(홈 「현장 게시판」, 공개 현황판 「이번 주」와 같은 자료). 적기·고치기·지우기는 현장소장·공무.
 * 예전 「작업일지」(현장소장만 보던 하루 기록) 자리에 들어왔다. 서버가 보낸 글자는 모두 textContent 로만 넣는다. */
(function () {
  'use strict';
  var E = window.ERP2; if (!E) return;
  var $ = E.$, el = E.el;
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var R = null, M = null, from = '', busy = false, seq = 0, editing = null;

  function msg(t, info) { var m = $('pMsg'); m.className = 'msg' + (info ? ' info' : ''); m.textContent = t || ''; }
  function dt(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function add(s, n) { var d = dt(s); d.setDate(d.getDate() + n); return ymd(d); }
  function md(s) { var d = dt(s); return (d.getMonth() + 1) + '.' + d.getDate() + '(' + DOW[d.getDay()] + ')'; }
  function diff(a, b) { return Math.round((dt(b) - dt(a)) / 86400000); }
  function btn(text, cls, fn) { var b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; }

  function open(newItem) { E.showView('vPlan'); window.scrollTo(0, 0); editing = null; from = ''; load(newItem); }
  $('tilePlan').onclick = function () { open(false); };
  $('pBack').onclick = function () { E.showView('vHome'); };
  E.onLeave.push(function () { R = null; M = null; from = ''; editing = null; busy = false; seq++; $('pList').textContent = ''; $('pForm').classList.add('hide'); });
  E.openItem = E.openItem || {}; E.openItem.plan = function () { open(false); };
  E.planNew = function () { open(true); };

  function load(focusForm) {
    var my = ++seq; msg('불러오는 중…', true);
    var need = M ? Promise.resolve(M) : E.api('getMaster', {}, 20000).then(function (m) { if (m && m.ok) M = m; return m; });
    need.then(function (m) {
      if (E.authLost(m)) return null;
      return E.api('listPlan', { from: from, days: 14 }, 25000);
    }).then(function (r) {
      if (!r || my !== seq) return;
      if (E.authLost(r)) return;
      if (!r.ok) { R = null; $('pList').textContent = ''; $('pForm').classList.add('hide'); msg(r.error === 'UNKNOWN_ACTION' ? '서버를 v2.34로 배포하면 쓸 수 있습니다.' : r.message || '불러오지 못했습니다.'); return; }
      R = r; from = r.from; msg(''); drawForm(); drawList();
      if (focusForm && r.canEdit) $('pText').focus();
    });
  }

  // ── 적는 칸(현장소장·공무) ──
  function drawForm() {
    var f = $('pForm'); f.classList.toggle('hide', !R.canEdit); if (!R.canEdit) return;
    var k = $('pKind'); if (!k.options.length) R.kinds.forEach(function (x) { var o = el('option', '', x); o.value = x; k.appendChild(o); });
    var s = $('pSite');
    if (!s.options.length) {
      var o0 = el('option', '', '공통 (개소 없음)'); o0.value = ''; s.appendChild(o0);
      ((M && M.sites) || []).forEach(function (x) { var o = el('option', '', x.no + '번 · ' + (x.route || '') + ' ' + (x.location || '')); o.value = String(x.no); s.appendChild(o); });
    }
    var q = $('pQuick'); q.textContent = '';
    [['오늘', 0], ['내일', 1], ['모레', 2]].forEach(function (c) {
      var d = add(R.today, c[1]);
      q.appendChild(btn(c[0] + ' ' + md(d), $('pStart').value === d ? 'sel' : '', function () { $('pStart').value = d; $('pEnd').value = ''; drawForm(); }));
    });
    q.appendChild(btn('내일부터 1주', '', function () { $('pStart').value = add(R.today, 1); $('pEnd').value = add(R.today, 7); drawForm(); }));
    if (!$('pStart').value) { $('pStart').value = add(R.today, 1); drawForm(); return; }
    $('pTitle').textContent = editing ? '고치기' : '계획·일정 적기';
    $('pSave').textContent = editing ? '고친 내용 저장' : '저장';
    $('pCancel').classList.toggle('hide', !editing);
    $('pText').rows = editing ? 2 : 3;
    $('pText').placeholder = editing ? '내용' : '한 줄에 한 건씩 적습니다 (최대 ' + R.maxLines + '줄)\n예: 10번 격자블럭 자재 반입\n예: 감리단 합동 현장 확인 14시';
  }
  function resetForm() { editing = null; $('pText').value = ''; $('pEnd').value = ''; $('pUrgent').checked = false; $('pPub').checked = false; drawForm(); }
  $('pCancel').onclick = function () { resetForm(); msg(''); };
  $('pSave').onclick = function () {
    if (busy || !R) return;
    var lines = $('pText').value.split(/\n/).map(function (t) { return t.trim(); }).filter(Boolean);
    if (!$('pStart').value) { msg('날짜를 골라 주세요.'); return; }
    if ($('pEnd').value && $('pEnd').value < $('pStart').value) { msg('끝 날짜는 시작 날짜와 같거나 뒤여야 합니다.'); return; }
    if (!lines.length || lines.some(function (t) { return t.length < 2; })) { msg('내용을 2자 이상 적어 주세요.'); return; }
    if (lines.length > R.maxLines) { msg('한 번에 ' + R.maxLines + '줄까지만 적을 수 있습니다.'); return; }
    if (editing && lines.length !== 1) { msg('고칠 때는 한 줄로 적어 주세요.'); return; }
    if ($('pPub').checked && !confirm('공정 현황판은 로그인 없이 누구나 봅니다. 차단 시간, 작업 위치(km), 이름, 연락처, 금액이 없는지 확인하셨습니까?')) return;
    var data = { id: editing ? editing.id : undefined, start: $('pStart').value, end: $('pEnd').value, kind: $('pKind').value, site: $('pSite').value, texts: lines, urgent: $('pUrgent').checked, pub: $('pPub').checked };
    busy = true; $('pSave').disabled = true; msg('저장하는 중…', true);
    E.api('saveWeek', data, 30000).then(function (r) {
      busy = false; $('pSave').disabled = false;
      if (E.authLost(r)) return;
      if (!r || !r.ok) { msg((r && r.message) || '저장하지 못했습니다.'); return; }
      var n = (r.ids || [1]).length; var start = data.start;
      resetForm();
      if (start < from || start > add(from, 13)) from = start; // 적은 날짜가 보이는 범위 밖이면 그 날짜로 옮긴다
      note = n + '건을 저장했습니다.'; load(false);
    });
  };
  var note = '';

  // ── 목록: 날짜별 ──
  function drawList() {
    var box = $('pList'); box.textContent = '';
    if (note) { msg(note, true); note = ''; }
    var to = R.to, hol = {}; (R.holidays || []).forEach(function (h) { hol[typeof h === 'string' ? h : (h && h[0])] = true; });
    $('pRange').textContent = md(R.from) + ' ~ ' + md(to);
    var tomorrow = add(R.today, 1), shown = {}, any = false;
    for (var i = 0; i < R.days; i++) {
      var day = add(R.from, i);
      var list = R.items.filter(function (w) { return w.start <= day && w.end >= day && !shown[w.id || (w.start + w.text)]; });
      if (!list.length && day !== tomorrow) continue;
      var label = md(day), n = diff(R.today, day);
      var tag = n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : n > 0 ? n + '일 뒤' : -n + '일 전';
      var h = el('div', 'pday' + (n === 0 ? ' today' : '') + (hol[day] ? ' hol' : ''), label + ' · ' + tag + (hol[day] ? ' · 휴무일' : ''));
      box.appendChild(h);
      if (!list.length) { box.appendChild(el('div', 'desc', '내일 계획이 아직 없습니다.')); continue; }
      list.forEach(function (w) { shown[w.id || (w.start + w.text)] = true; box.appendChild(row(w)); any = true; });
    }
    if (!any && !box.querySelector('.pday')) box.appendChild(el('div', 'desc', '이 기간에 적힌 계획·일정이 없습니다.'));
  }
  function row(w) {
    var c = el('div', 'xi rc' + (w.urgent ? ' purg' : ''));
    var r1 = el('div', 'r1'); r1.appendChild(el('span', '', (w.site ? w.site + '번 ' : '') + w.text)); c.appendChild(r1);
    var r2 = el('div', 'r2');
    if (w.urgent) r2.appendChild(el('span', 'st st-반려', '갑자기 생긴 일정'));
    if (w.pub) r2.appendChild(el('span', 'st st-승인대기', '현황판 게시'));
    r2.appendChild(document.createTextNode(' ' + w.kind + (w.end !== w.start ? ' · ' + md(w.start) + ' ~ ' + md(w.end) : '') + (w.by ? ' · ' + w.by : '')));
    c.appendChild(r2);
    if (w.mine) {
      var rr = el('div', 'rrow');
      rr.appendChild(btn('고치기', 'sm', function () {
        editing = w; $('pStart').value = w.start; $('pEnd').value = w.end !== w.start ? w.end : ''; $('pKind').value = w.kind; $('pSite').value = /^\d+$/.test(w.site) ? w.site : '';
        $('pText').value = w.text; $('pUrgent').checked = !!w.urgent; $('pPub').checked = !!w.pub; drawForm(); msg(''); window.scrollTo(0, 0); $('pText').focus();
      }));
      var del = btn('지우기', 'sm', function () {
        if (del.getAttribute('data-ask') !== '1') { del.setAttribute('data-ask', '1'); del.textContent = '한 번 더'; setTimeout(function () { del.removeAttribute('data-ask'); del.textContent = '지우기'; }, 4000); return; }
        if (busy) return; busy = true; msg('지우는 중…', true);
        E.api('delWeek', { id: w.id }, 30000).then(function (r) { busy = false; if (E.authLost(r)) return; if (!r || !r.ok) { msg((r && r.message) || '지우지 못했습니다.'); return; } if (editing && editing.id === w.id) resetForm(); note = '지웠습니다.'; load(false); });
      });
      rr.appendChild(del); c.appendChild(rr);
    }
    return c;
  }
  $('pPrev').onclick = function () { if (R) { from = add(R.from, -7); load(false); } };
  $('pNext').onclick = function () { if (R) { from = add(R.from, 7); load(false); } };
  $('pToday').onclick = function () { from = ''; load(false); };
})();
