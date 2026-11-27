/* HN28 현장 ERP v2.35 — 공문 번호 받기: 한글로 따로 써서 CPMS로 보내는 대외 공문의 번호를 순서대로 받아 간다.
 * 마지막 번호를 기억하거나 찾아볼 필요가 없고, 여러 사람이 동시에 받아도 겹치지 않는다(번호는 서버가 한 번에 한 사람씩 내준다).
 * 보낸 뒤 CPMS 문서번호와 발송일을 적어 현장 번호와 짝을 맞춘다. 서버가 보낸 글자는 모두 textContent 로만 넣는다. */
(function () {
  'use strict';
  var E = window.ERP2; if (!E) return;
  var $ = E.$, el = E.el;
  var R = null, busy = false, seq = 0, got = null, filter = 'mine';
  var TPL = null; // 한글 공문 양식(서버에서 한 번 받아 둔다)

  function msg(t, info) { var m = $('nMsg'); m.className = 'msg' + (info ? ' info' : ''); m.textContent = t || ''; }
  function btn(text, cls, fn) { var b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; }
  function input(type, value, ph, max) { var i = document.createElement('input'); i.type = type; i.value = value || ''; if (ph) i.placeholder = ph; if (max) i.maxLength = max; i.autocomplete = 'off'; return i; }

  function open() { E.showView('vNo'); window.scrollTo(0, 0); got = null; $('nGot').classList.add('hide'); load(); }
  $('tileNo').onclick = open;
  $('nBack').onclick = function () { E.showView('vHome'); };
  E.onLeave.push(function () { R = null; got = null; busy = false; seq++; filter = 'mine'; $('nList').textContent = ''; $('nGot').classList.add('hide'); $('nTitle').value = ''; $('nParty').value = ''; $('nAttach').value = ''; });
  E.openItem = E.openItem || {}; E.openItem.docno = open;

  function load(note) {
    var my = ++seq; if (!note) msg('불러오는 중…', true);
    E.api('listDocNo', {}, 25000).then(function (r) {
      if (my !== seq) return;
      if (E.authLost(r)) return;
      if (!r || !r.ok) { R = null; $('nList').textContent = ''; $('nNext').textContent = ''; msg(r && r.error === 'UNKNOWN_ACTION' ? '서버를 v2.35로 배포하면 쓸 수 있습니다.' : (r && r.message) || '불러오지 못했습니다.'); $('nTake').disabled = true; return; }
      R = r; $('nTake').disabled = false; msg(note || '', true);
      $('nNext').textContent = '다음 번호: ' + r.next;
      var dl = $('nParties'); dl.textContent = ''; r.parties.forEach(function (p) { var o = document.createElement('option'); o.value = p; dl.appendChild(o); });
      draw();
    });
  }

  // ── 번호 받기 ──
  $('nTake').onclick = function () {
    if (busy || !R) return;
    var title = $('nTitle').value.trim(), party = $('nParty').value.trim(), attach = attLines($('nAttach').value);
    if (attach.length > 10) { msg('붙임은 10건까지 적을 수 있습니다.'); return; }
    if (title.length < 2) { msg('공문 제목을 적어 주세요.'); $('nTitle').focus(); return; }
    busy = true; $('nTake').disabled = true; msg('번호를 받는 중…', true);
    E.api('takeDocNo', { title: title, party: party, attach: attach }, 30000).then(function (r) {
      busy = false; $('nTake').disabled = false;
      if (E.authLost(r)) return;
      if (!r || !r.ok) { msg((r && r.message) || '번호를 받지 못했습니다.'); return; }
      got = r.item; $('nTitle').value = ''; $('nParty').value = ''; $('nAttach').value = '';
      showGot(r.again); load(' ');
    });
  };
  $('nTitle').onkeydown = $('nParty').onkeydown = function (ev) { if (ev.key === 'Enter') $('nTake').click(); };
  function showGot(again) {
    var g = $('nGot'); g.textContent = ''; g.classList.remove('hide');
    g.appendChild(el('div', 'ngl', again ? '방금 받은 번호입니다 (새로 내지 않았습니다)' : '받은 문서번호'));
    g.appendChild(el('div', 'ngn', got.docNo));
    g.appendChild(el('div', 'ngt', got.title + (got.party ? ' · 수신 ' + got.party : '')));
    if (got.attach && got.attach.length) g.appendChild(el('div', 'ngt', '붙임 ' + got.attach.length + '건: ' + got.attach.join(' / ')));
    var hb = btn('한글 공문 받기 (번호·제목이 들어간 양식)', 'pri', function () { hwp(got, hb); }); hb.style.marginTop = '10px'; g.appendChild(hb);
    var b = btn('번호 복사', '', function () { copy(got.docNo, b); }); b.style.width = '100%'; b.style.marginTop = '8px'; g.appendChild(b);
    g.appendChild(el('div', 'desc', '「한글 공문 받기」를 누르면 문서번호·시행일자·수신·제목이 채워진 대외 공문 양식(hwpx)이 내려받아집니다. 본문을 쓰고 CPMS에 올려 보낸 뒤, 아래 목록에서 CPMS 번호와 발송일을 적어 주세요.'));
    copy(got.docNo, b, true);
  }
  function copy(text, b, quiet) {
    var done = function () { b.textContent = '복사했습니다 ✓'; setTimeout(function () { b.textContent = '번호 복사'; }, 2500); };
    var fallback = function () {
      try { var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); var ok = document.execCommand('copy'); document.body.removeChild(t); if (ok) done(); else if (!quiet) msg('복사하지 못했습니다. 번호를 길게 눌러 복사해 주세요.'); }
      catch (e) { if (!quiet) msg('복사하지 못했습니다. 번호를 길게 눌러 복사해 주세요.'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }

  // ── 붙임(첨부 자료 제목) ──
  function attLines(text) { return String(text || '').split(/\n/).map(function (t) { return t.trim(); }).filter(Boolean); }
  /** 파일 이름에서 붙임 제목을 뽑는다: 확장자, 앞의 「붙임01_」, 뒤의 「_v3_2026-11-19」를 뗀다. */
  function attName(name) {
    var t = String(name).replace(/\.[A-Za-z0-9]{1,6}$/, '').replace(/^\s*(붙임|첨부)\s*\d*\s*[._\-)\s]*/, '').replace(/_v\d+(_\d{4}-\d{2}-\d{2})?$/i, '').replace(/_\d{4}-\d{2}-\d{2}$/, '').replace(/_/g, ' ').trim();
    return t || String(name);
  }
  /** 공문의 붙임 줄: 1건이면 한 줄, 여러 건이면 번호를 붙여 줄마다. 마지막 줄에 「끝.」 */
  function attText(list) {
    var one = function (t) { return /\d+\s*(부|매|식|권|장)\.?$/.test(t) ? t.replace(/\.?$/, '.') : t + ' 1부.'; };
    if (list.length === 1) return ['◆ 붙임 : ' + one(list[0]) + '  끝.'];
    return list.map(function (t, k) { return (k === 0 ? '◆ 붙임 : ' : '          ') + (k + 1) + '. ' + one(t) + (k === list.length - 1 ? '  끝.' : ''); });
  }
  $('nAttachPick').onclick = function () { $('nAttachFiles').click(); };
  $('nAttachFiles').onchange = function () {
    var names = Array.prototype.map.call($('nAttachFiles').files || [], function (f) { return attName(f.name); }); $('nAttachFiles').value = '';
    if (!names.length) return;
    var cur = attLines($('nAttach').value); names.forEach(function (n) { if (cur.indexOf(n) < 0) cur.push(n); });
    $('nAttach').value = cur.join('\n'); $('nAttach').rows = Math.max(2, Math.min(8, cur.length));
  };
  function attBox(box, x) {
    box.textContent = ''; var w = el('div', 'rask');
    w.appendChild(el('label', '', '붙임 (첨부 자료 제목 · 한 줄에 하나)'));
    var t = document.createElement('textarea'); t.rows = Math.max(2, Math.min(8, (x.attach || []).length + 1)); t.maxLength = 900; t.value = (x.attach || []).join('\n'); w.appendChild(t);
    var f = document.createElement('input'); f.type = 'file'; f.multiple = true; f.className = 'hide'; w.appendChild(f);
    f.onchange = function () { var cur = attLines(t.value); Array.prototype.forEach.call(f.files || [], function (q) { var n = attName(q.name); if (cur.indexOf(n) < 0) cur.push(n); }); f.value = ''; t.value = cur.join('\n'); };
    var row = el('div', 'rrow');
    row.appendChild(btn('첨부 파일에서 제목 가져오기', 'sm', function () { f.click(); }));
    row.appendChild(btn('취소', 'sm', function () { box.textContent = ''; }));
    row.appendChild(btn('저장', 'sm ok', function () { var list = attLines(t.value); if (list.length > 10) { msg('붙임은 10건까지 적을 수 있습니다.'); return; } act('setDocNoAttach', { id: x.id, attach: list }, x.docNo + ' 붙임을 저장했습니다. 「한글 공문」을 다시 받으면 반영됩니다.'); }));
    w.appendChild(row); box.appendChild(w); t.focus();
  }

  // ── 한글 공문 양식에 번호·시행일자·수신·제목을 넣어 내려받기 ──
  function b64bytes(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function fileName(x) { return (x.docNo + '_' + x.title).replace(/[\\/:*?"<>|~\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) + '.hwpx'; }
  function hwp(x, b) {
    if (busy) return;
    if (!E.hwpx) { msg('한글 파일을 만드는 기능을 불러오지 못했습니다. 화면을 새로 고쳐 주세요.'); return; }
    busy = true; var old = b.textContent; b.disabled = true; b.textContent = '만드는 중…';
    var done = function (text, ok) { busy = false; b.disabled = false; b.textContent = old; msg(text, ok); };
    var need = TPL ? Promise.resolve(TPL) : E.api('docNoTemplate', {}, 40000).then(function (r) { if (r && r.ok) TPL = { bytes: b64bytes(r.data), marks: r.marks, fixed: r.fixed || [] }; return r && r.ok ? TPL : r; });
    need.then(function (t) {
      if (!t || !t.bytes) { if (E.authLost(t)) return; done(t && t.error === 'UNKNOWN_ACTION' ? '서버를 v2.36으로 배포하면 한글 공문을 받을 수 있습니다.' : (t && t.message) || '양식을 받지 못했습니다.'); return; }
      var d = String(x.date || '').split('-'), m = t.marks, edits = [{ find: m.no, put: '문서번호 : ' + x.docNo }];
      if (d.length === 3) edits.push({ find: m.date, put: '시행일자 : ' + d[0] + '년 ' + d[1] + '월 ' + d[2] + '일' });
      if (x.party) edits.push({ find: m.party, put: ' : ' + x.party });
      edits.push({ find: m.title, put: (m.titlePre || '') + x.title });
      if (m.attach && x.attach && x.attach.length) edits.push({ find: m.attach, lines: attText(x.attach) });
      t.fixed.forEach(function (f) { edits.push({ find: f.find, put: f.put }); }); // 발신 명의처럼 늘 바꿔 넣는 글자
      return E.hwpx.fill(t.bytes, edits).then(function (r) {
        var url = URL.createObjectURL(new Blob([r.bytes], { type: 'application/haansofthwpx' })), a = document.createElement('a');
        a.href = url; a.download = fileName(x); document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
        done(r.miss.length ? '한글 공문을 내려받았습니다. 양식에서 찾지 못한 칸이 ' + r.miss.length + '곳 있어 그 칸은 직접 적어 주세요.' : x.docNo + ' 한글 공문을 내려받았습니다. 본문과 붙임을 적어 주세요.', !r.miss.length);
      });
    }).catch(function (e) { done((e && e.message) || '한글 파일을 만들지 못했습니다.'); });
  }

  // ── 대장 ──
  var ST_CLS = { '번호발급': 'st-검토대기', '발송': 'st-승인', '결번': 'st-결번', '확정': 'st-확정', '작성중': 'st-작성중', '검토대기': 'st-검토대기', '승인대기': 'st-승인대기', '반려': 'st-반려' };
  var ST_LABEL = { '번호발급': '발송 전' };
  function draw() {
    var box = $('nList'); box.textContent = '';
    var open = R.items.filter(function (x) { return x.mine && x.ext && x.status === '번호발급'; });
    var chips = $('nFilters'); chips.textContent = '';
    [['mine', '내가 받은 번호 · 발송 전 ' + open.length], ['all', '올해 공문 대장 ' + R.items.length]].forEach(function (f) { chips.appendChild(btn(f[1], filter === f[0] ? 'sel' : '', function () { filter = f[0]; draw(); })); });
    var list = filter === 'mine' ? R.items.filter(function (x) { return x.mine && x.ext; }) : R.items;
    if (!list.length) { box.appendChild(el('div', 'desc', filter === 'mine' ? '받은 번호가 없습니다.' : '올해 등록된 공문이 없습니다.')); return; }
    list.forEach(function (x) { box.appendChild(card(x)); });
  }
  function card(x) {
    var c = el('div', 'xi rc'); if (x.status === '결번') c.style.opacity = '.6';
    var r1 = el('div', 'r1'); r1.appendChild(el('span', '', x.docNo)); r1.appendChild(el('span', '', x.date.slice(5).replace('-', '.'))); c.appendChild(r1);
    c.appendChild(el('div', 'r2 ntitle', x.title));
    var r2 = el('div', 'r2'); r2.appendChild(el('span', 'st ' + (ST_CLS[x.status] || 'st-작성중'), ST_LABEL[x.status] || x.status));
    r2.appendChild(document.createTextNode(' ' + [x.party ? '수신 ' + x.party : '', x.author, x.ext ? '' : 'ERP에서 작성', x.sentAt ? '발송 ' + x.sentAt : '', x.cpmsNo ? 'CPMS ' + x.cpmsNo : '', x.reason ? '결번 사유: ' + x.reason : ''].filter(Boolean).join(' · ')));
    c.appendChild(r2);
    if (x.attach && x.attach.length) c.appendChild(el('div', 'r2', '붙임: ' + x.attach.join(' / ')));
    var box = el('div');
    if (x.canSend || x.canVoid) {
      var row = el('div', 'rrow');
      row.appendChild(btn('번호 복사', 'sm', function () { var b = this; copy(x.docNo, b); }));
      if (x.status !== '결번') row.appendChild(btn('한글 공문', 'sm', function () { hwp(x, this); }));
      if (x.canSend) row.appendChild(btn(x.status === '발송' ? '발송 기록 고치기' : '발송 기록', 'sm' + (x.status === '발송' ? '' : ' ok'), function () { sendBox(box, x); }));
      if (x.canSend) row.appendChild(btn(x.attach && x.attach.length ? '붙임 고치기' : '붙임 적기', 'sm', function () { attBox(box, x); }));
      if (x.canVoid) row.appendChild(btn('결번', 'sm', function () { voidBox(box, x); }));
      c.appendChild(row);
    }
    c.appendChild(box);
    return c;
  }
  function act(action, data, okText) {
    if (busy) return; busy = true; msg('저장하는 중…', true);
    E.api(action, data, 30000).then(function (r) {
      busy = false;
      if (E.authLost(r)) return;
      if (!r || !r.ok) { msg((r && r.message) || '저장하지 못했습니다.'); return; }
      load(okText);
    });
  }
  function sendBox(box, x) {
    box.textContent = ''; var w = el('div', 'rask'), g = el('div', 'grid2');
    var no = input('text', x.cpmsNo, 'CPMS에서 받은 번호', 40), d = input('date', x.sentAt || R.today); d.max = R.today;
    var a = el('div'); a.appendChild(el('label', '', 'CPMS 문서번호')); a.appendChild(no); g.appendChild(a);
    var b = el('div'); b.appendChild(el('label', '', '발송일')); b.appendChild(d); g.appendChild(b); w.appendChild(g);
    var row = el('div', 'rrow');
    row.appendChild(btn('취소', 'sm', function () { box.textContent = ''; }));
    if (x.status === '발송') row.appendChild(btn('기록 지우기', 'sm', function () { if (confirm('발송 기록을 지우고 「발송 전」으로 되돌릴까요?')) act('sentDocNo', { id: x.id, cpmsNo: '', sentAt: '' }, '발송 기록을 지웠습니다.'); }));
    row.appendChild(btn('저장', 'sm ok', function () { if (!d.value) { msg('발송일을 골라 주세요.'); return; } act('sentDocNo', { id: x.id, cpmsNo: no.value.trim(), sentAt: d.value }, x.docNo + ' 발송을 기록했습니다.'); }));
    w.appendChild(row); box.appendChild(w); no.focus();
  }
  function voidBox(box, x) {
    box.textContent = ''; var w = el('div', 'rask');
    w.appendChild(el('div', 'desc', '쓰지 않게 된 번호는 지우지 않고 결번으로 남깁니다. 이 번호는 다시 쓰지 않습니다.'));
    var why = input('text', '', '결번 사유 (예: 공문을 보내지 않기로 함)', 200); w.appendChild(why);
    var row = el('div', 'rrow');
    row.appendChild(btn('취소', 'sm', function () { box.textContent = ''; }));
    row.appendChild(btn('결번 처리', 'sm', function () { if (why.value.trim().length < 2) { msg('결번 사유를 적어 주세요.'); return; } act('voidDoc', { id: x.id, reason: why.value.trim() }, x.docNo + ' 결번 처리했습니다.'); }));
    w.appendChild(row); box.appendChild(w); why.focus();
  }
})();
