/* HN28 현장 ERP v2.33 — 기준 자료: 제출서류 기한 · 개소별 내역/수량/도면 쪽 · 공종/품셈 검색 · 설계변경 이력 · 내역·수량 확인 · 안전보건대장.
 * 공무·계약 쪽이 ERP DB에 넣은 기준 시트를 본다. 기준 시트는 화면에서 고치지 못하고, 입력 칸으로 정한 곳만 적는다.
 * 금액은 서버가 현장소장·공무에게만 보낸다. 서버가 보낸 글자는 모두 textContent 로만 넣는다. */
(function () {
  'use strict';
  var E = window.ERP2; if (!E) return;
  var $ = E.$, el = E.el;
  var TABS = [['docs', '제출서류'], ['site', '개소 자료'], ['find', '검색'], ['chg', '설계변경'], ['link', '내역·수량 확인'], ['haz', '안전보건']];
  var tab = 'docs', M = null, busy = false, seq = 0;
  var S = { siteNo: 0, sitePart: 'boq', findKind: 'boq', findQ: '', chgFilter: '', linkPos: 0, linkAll: false };
  var D = {}; // 탭별로 마지막에 받은 값

  var won = function (n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; };
  function msg(t, info) { var m = $('rMsg'); m.className = 'msg' + (info ? ' info' : ''); m.textContent = t || ''; }
  function body() { var b = $('rBody'); b.textContent = ''; return b; }
  function btn(text, cls, fn) { var b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; }
  function field(label, node) { var w = el('div'); w.appendChild(el('label', '', label)); w.appendChild(node); return w; }
  function input(type, value, ph, max) { var i = document.createElement('input'); i.type = type; i.value = value || ''; if (ph) i.placeholder = ph; if (max) i.maxLength = max; i.autocomplete = 'off'; return i; }
  function select(values, cur) { var s = document.createElement('select'); values.forEach(function (v) { var o = el('option', '', v); o.value = v; s.appendChild(o); }); if (cur) s.value = cur; return s; }
  function card(title, right) { var c = el('div', 'xi rc'); var r1 = el('div', 'r1'); r1.appendChild(el('span', '', title)); if (right !== undefined) r1.appendChild(el('span', '', right)); c.appendChild(r1); return c; }
  function line(c, text, cls) { if (text) c.appendChild(el('div', cls || 'r2', text)); }
  function badge(text, cls) { return el('span', 'st ' + cls, text); }
  function head(b, text) { b.appendChild(el('div', 'rg', text)); }

  /** 서버 호출. 늦게 온 옛 응답은 버린다. 옛 서버면 배포 안내를 보여 준다. */
  function call(action, data, cb, quiet) {
    var my = ++seq; if (!quiet) msg('불러오는 중…', true);
    return E.api(action, data || {}, 30000).then(function (r) {
      if (E.authLost(r)) return;
      if (my !== seq && !quiet) return;
      if (!r || !r.ok) { msg(r && r.error === 'UNKNOWN_ACTION' ? '서버를 v2.33으로 배포하면 쓸 수 있습니다.' : (r && r.message) || '불러오지 못했습니다.'); if (quiet) cb(null); return; }
      if (!quiet) msg(''); cb(r);
    });
  }
  /** 저장 호출. 끝나면 cb(응답 또는 null). */
  function save(action, data, cb) {
    if (busy) return; busy = true; msg('저장하는 중…', true);
    E.api(action, data, 30000).then(function (r) {
      busy = false;
      if (E.authLost(r)) return;
      if (!r || !r.ok) { msg((r && r.message) || '저장하지 못했습니다.'); cb(null); return; }
      msg('저장했습니다.', true); cb(r);
    });
  }

  function paintTabs() {
    var box = $('rTabs'); box.textContent = '';
    TABS.forEach(function (t) { var b = btn(t[1], tab === t[0] ? 'sel' : '', function () { tab = t[0]; paintTabs(); show(); }); box.appendChild(b); });
  }
  function open(t) { E.showView('vRef'); window.scrollTo(0, 0); if (t) tab = t; paintTabs(); show(); }
  function show() { msg(''); body(); ({ docs: showDocs, site: showSite, find: showFind, chg: showChg, link: showLink, haz: showHaz })[tab](); }
  $('tileRef').onclick = function () { open(); };
  $('rBack').onclick = function () { E.showView('vHome'); };
  E.onLeave.push(function () { D = {}; M = null; tab = 'docs'; S.linkPos = 0; $('rBody').textContent = ''; });
  E.openItem = E.openItem || {}; E.openItem.ref = function (t) { open(t || 'docs'); };

  // ───────── ① 제출서류 ─────────
  function dday(today, due) { return Math.round((Date.parse(due + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000); }
  function showDocs() { call('refDocs', {}, function (r) { D.docs = r; drawDocs(); }); }
  function drawDocs() {
    var r = D.docs, b = body(), isDate = function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); };
    var g = { late: [], soon: [], later: [], work: [], done: [] };
    r.items.forEach(function (x) {
      if (x.done) g.done.push(x); else if (!isDate(x.due)) g.work.push(x);
      else { var n = dday(r.today, x.due); x._d = n; (n < 0 ? g.late : n <= r.soonDays ? g.soon : g.later).push(x); }
    });
    ['late', 'soon', 'later'].forEach(function (k) { g[k].sort(function (a, c) { return a.due < c.due ? -1 : a.due > c.due ? 1 : 0; }); });
    b.appendChild(el('div', 'xsum', '제출 전 ' + (r.items.length - g.done.length) + '건 · 기한 지남 ' + g.late.length + '건 · ' + r.soonDays + '일 안 ' + g.soon.length + '건 · 제출 완료 ' + g.done.length + '건'));
    if (!r.canEdit) b.appendChild(el('div', 'desc', '제출일은 현장소장·공무가 적습니다.'));
    [['late', '기한이 지난 서류'], ['soon', r.soonDays + '일 안에 기한이 오는 서류'], ['later', '기한이 남은 서류'], ['work', '작업에 맞춰 내는 서류(날짜 없음)'], ['done', '제출 완료']].forEach(function (grp) {
      var list = g[grp[0]]; if (!list.length) return;
      head(b, grp[1] + ' ' + list.length + '건');
      list.forEach(function (x) {
        var c = card(x.name, isDate(x.due) ? x.due.slice(2).replace(/-/g, '.') : x.due);
        var r2 = el('div', 'r2');
        if (x.done) r2.appendChild(badge('제출 ' + x.done.slice(5), 'st-승인'));
        else if (grp[0] === 'late') r2.appendChild(badge(-x._d + '일 지남', 'st-반려'));
        else if (grp[0] === 'soon') r2.appendChild(badge(x._d === 0 ? '오늘까지' : 'D-' + x._d, 'st-검토대기'));
        else if (grp[0] === 'later') r2.appendChild(badge('D-' + x._d, 'st-작성중'));
        r2.appendChild(document.createTextNode(' ' + [x.group, x.proc, x.rule, x.note].filter(Boolean).join(' · ')));
        c.appendChild(r2);
        if (x.mark) line(c, '수기 표시: ' + x.mark);
        if (r.canEdit) {
          var row = el('div', 'rrow'), d = input('date', x.done || r.today); d.max = r.today;
          row.appendChild(d);
          row.appendChild(btn(x.done ? '제출일 고치기' : '제출일 저장', 'sm', function () { if (!d.value) { msg('제출일을 골라 주세요.'); return; } save('refDocDone', { no: x.no, date: d.value }, function (s) { if (s) showDocs(); }); }));
          if (x.done) row.appendChild(btn('지우기', 'sm', function () { if (confirm('제출일을 지울까요?')) save('refDocDone', { no: x.no, date: '' }, function (s) { if (s) showDocs(); }); }));
          c.appendChild(row);
        }
        b.appendChild(c);
      });
    });
  }

  // ───────── ② 개소 자료 ─────────
  function withMaster(cb) {
    if (M) { cb(); return; }
    call('getMaster', {}, function (m) { M = m; cb(); });
  }
  function showSite() {
    withMaster(function () {
      if (!S.siteNo) S.siteNo = (E.workSite && E.workSite()) || (M.sites[0] && M.sites[0].no) || 1;
      call('refSite', { no: S.siteNo }, function (r) { D.site = r; drawSite(); });
    });
  }
  function drawSite() {
    var r = D.site, b = body();
    var pick = document.createElement('select');
    M.sites.forEach(function (s) { var o = el('option', '', s.no + '번 · ' + (s.route || '') + ' ' + (s.location || '')); o.value = String(s.no); pick.appendChild(o); });
    pick.value = String(S.siteNo); pick.onchange = function () { S.siteNo = Number(pick.value); showSite(); };
    b.appendChild(field('개소', pick));
    if (r.site) {
      var info = el('div', 'site-now');
      info.textContent = [r.site.work, r.site.addr, r.site.shift ? r.site.shift + ' 작업' : '', r.site.team ? r.site.team + '조' : '', r.site.start ? '공정 ' + r.site.start + ' ~ ' + r.site.end : '', r.site.p1 ? '도면 ' + r.site.p1 + '~' + r.site.p2 + '쪽' : ''].filter(Boolean).join(' · ');
      b.appendChild(info);
    }
    var chips = el('div', 'chips');
    [['boq', '내역 ' + r.boq.length], ['qty', '수량산출 ' + r.qty.length], ['dwg', '도면 쪽 ' + r.dwg.length]].forEach(function (p) { chips.appendChild(btn(p[1], S.sitePart === p[0] ? 'sel' : '', function () { S.sitePart = p[0]; drawSite(); })); });
    b.appendChild(chips);
    if (S.sitePart === 'boq') {
      if (r.money) b.appendChild(el('div', 'xsum', '직접공사비 합계 ' + won(r.sum) + ' (계약단가)'));
      else b.appendChild(el('div', 'desc', '금액은 현장소장·공무에게만 보입니다.'));
      var g = '';
      r.boq.forEach(function (x) {
        if (x.group !== g) { g = x.group; head(b, g || '공종'); }
        b.appendChild(boqCard(x, r.money, false));
      });
      if (!r.boq.length) b.appendChild(el('div', 'desc', '이 개소의 내역이 없습니다.'));
    } else if (S.sitePart === 'qty') {
      var q = '';
      r.qty.forEach(function (x) {
        var k = x.kind + ' · ' + x.group; if (k !== q) { q = k; head(b, k); }
        var c = card(x.name, x.qty + ' ' + x.unit); line(c, x.spec); b.appendChild(c);
      });
      if (!r.qty.length) b.appendChild(el('div', 'desc', '이 개소의 수량산출 집계가 없습니다.'));
    } else {
      r.dwg.forEach(function (x) { var c = card(x.title, x.page + '쪽'); line(c, [x.kind, x.file, x.state].filter(Boolean).join(' · ')); b.appendChild(c); });
      if (!r.dwg.length) b.appendChild(el('div', 'desc', '이 개소의 도면 색인이 없습니다.'));
      else b.appendChild(el('div', 'desc', '도면 그림은 「공구 자료」 화면에서 봅니다.'));
    }
  }
  function boqCard(x, money, withSite) {
    var c = card((withSite ? x.site + '번 · ' : '') + x.name, money ? won(x.amount) : x.qty + ' ' + x.unit);
    line(c, x.spec);
    line(c, (money ? x.qty + ' ' + x.unit + ' × ' + Number(x.price || 0).toLocaleString('ko-KR') + '원 · ' : '') + x.id + (x.ho ? ' · 일위대가 ' + x.ho + '호' : ''));
    if (x.link) {
      var r2 = el('div', 'r2'), ok = x.link.status.indexOf('일치') === 0;
      r2.appendChild(badge(x.link.status, ok ? 'st-승인' : 'st-검토대기'));
      r2.appendChild(document.createTextNode(' ' + (x.link.qName ? '산출서 ' + x.link.qName + ' ' + x.link.qQty + (x.link.diff ? ' (차이 ' + x.link.diff + ')' : '') : '산출서에 짝이 없습니다') + (x.link.check ? ' · 확인: ' + x.link.check : '')));
      c.appendChild(r2);
    }
    return c;
  }

  // ───────── 검색(공종 · 품셈) ─────────
  function showFind() {
    var b = body();
    var chips = el('div', 'chips');
    [['boq', '내역 공종'], ['pum', '품셈 조항']].forEach(function (k) { chips.appendChild(btn(k[1], S.findKind === k[0] ? 'sel' : '', function () { S.findKind = k[0]; showFind(); })); });
    b.appendChild(chips);
    var q = input('search', S.findQ, S.findKind === 'boq' ? '공종명·규격 (예: 유로폼, U형수로)' : '조항·제목 (예: 작업제한, 야간)', 40);
    var row = el('div', 'rrow'); row.appendChild(q);
    var go = function () { S.findQ = q.value.trim(); if (!S.findQ) { msg('찾을 말을 적어 주세요.'); return; } call('refSearch', { q: S.findQ, kind: S.findKind }, function (r) { D.find = r; drawFind(); }); };
    row.appendChild(btn('찾기', 'sm', go)); q.onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
    b.appendChild(row);
    var out = el('div'); out.id = 'rFindOut'; b.appendChild(out);
    if (D.find && D.find.kind === S.findKind && S.findQ) drawFind();
  }
  function drawFind() {
    var r = D.find, out = $('rFindOut'); if (!out) return; out.textContent = '';
    if (r.kind === 'boq') {
      out.appendChild(el('div', 'xsum', '「' + S.findQ + '」 ' + r.items.length + '건' + (r.more ? ' (더 있습니다. 말을 더 자세히 적어 주세요)' : '')));
      r.items.forEach(function (x) { out.appendChild(boqCard(x, r.money, true)); });
    } else {
      out.appendChild(el('div', 'xsum', '「' + S.findQ + '」 요지 정리 ' + r.idx.length + '건 · 목차 ' + r.toc.length + '건' + (r.more ? ' (더 있습니다)' : '')));
      if (r.idx.length) head(out, '할증 조항 요지');
      r.idx.forEach(function (x) { var c = card(x.no + ' ' + x.title, x.year + '년판 ' + x.page + '쪽'); line(c, x.gist); line(c, x.use ? '이 공사 적용: ' + x.use : ''); line(c, x.note); out.appendChild(c); });
      if (r.toc.length) head(out, '표준품셈 목차');
      r.toc.forEach(function (x) { var c = card(x.no + ' ' + x.title, x.page + '쪽'); line(c, [x.part, x.chap, x.year + '년판'].filter(Boolean).join(' · ')); out.appendChild(c); });
    }
  }

  // ───────── ③ 설계변경 이력 ─────────
  var CHG_CLS = { '검토(미제출)': 'st-작성중', '제출': 'st-승인대기', '협의 중': 'st-검토대기', '승인': 'st-승인', '반려': 'st-반려', '철회': 'st-작성중' };
  function showChg() { call('chgList', {}, function (r) { D.chg = r; drawChg(); }); }
  function drawChg() {
    var r = D.chg, b = body();
    if (r.money) {
      var sum = el('div', 'kv rsum');
      r.statuses.forEach(function (s) { var v = r.sums[s]; if (!v || !v.n) return; sum.appendChild(el('b', '', s + ' ' + v.n + '건')); sum.appendChild(el('span', '', won(v.amount))); });
      b.appendChild(sum);
      b.appendChild(el('div', 'desc', '직접공사비 기준입니다. 「검토(미제출)」 금액은 내부 검토값이라 대외 문서에 쓰지 않습니다.'));
    } else b.appendChild(el('div', 'desc', '금액은 현장소장·공무에게만 보입니다.'));
    var chips = el('div', 'chips');
    [''].concat(r.statuses).forEach(function (s) {
      var n = s ? r.items.filter(function (x) { return x.status === s; }).length : r.items.length; if (s && !n) return;
      chips.appendChild(btn((s || '전체') + ' ' + n, S.chgFilter === s ? 'sel' : '', function () { S.chgFilter = s; drawChg(); }));
    });
    b.appendChild(chips);
    if (r.canEdit) b.appendChild(btn('+ 설계변경 건 추가', 'pri', function () { chgForm(null); }));
    var list = r.items.filter(function (x) { return !S.chgFilter || x.status === S.chgFilter; });
    if (!list.length) b.appendChild(el('div', 'desc', '해당하는 건이 없습니다.'));
    list.forEach(function (x) {
      var c = card(x.id + ' · ' + x.name, r.money && x.amount !== '' ? won(String(x.amount).replace(/,/g, '')) : '');
      var r2 = el('div', 'r2'); r2.appendChild(badge(x.status, CHG_CLS[x.status] || 'st-작성중'));
      r2.appendChild(document.createTextNode(' ' + [x.site, x.kind, x.spec, x.boqId].filter(Boolean).join(' · '))); c.appendChild(r2);
      if (x.after !== '' || x.delta !== '') line(c, '수량 ' + (x.before || '0') + ' → ' + x.after + ' ' + x.unit + ' (증감 ' + x.delta + ')' + (r.money && x.price !== '' ? ' × ' + Number(String(x.price).replace(/,/g, '')).toLocaleString('ko-KR') + '원' : ''));
      if (r.money) line(c, x.priceNote ? '단가 근거: ' + x.priceNote : '');
      line(c, '사유: ' + x.why); line(c, x.basis ? '근거: ' + x.basis : '');
      line(c, x.docNo ? '제출 ' + x.docNo + ' · ' + x.sentAt + (x.okAt ? ' · 승인 ' + x.okAt : '') : ''); line(c, x.note ? '비고: ' + x.note : '');
      if (r.canEdit) {
        var row = el('div', 'rrow'), box = el('div');
        if (x.status === '검토(미제출)') row.appendChild(btn('고치기', 'sm', function () { chgForm(x); }));
        x.next.forEach(function (to) { row.appendChild(btn(to === '검토(미제출)' ? '다시 검토' : to + '(으)로', 'sm', function () { chgAsk(box, x, to); })); });
        c.appendChild(row); c.appendChild(box);
      }
      b.appendChild(c);
    });
  }
  /** 상태를 바꿀 때 필요한 값(문서번호·날짜·사유)을 그 자리에서 묻는다. */
  function chgAsk(box, x, to) {
    box.textContent = ''; var r = D.chg, f = {}, w = el('div', 'rask');
    if (to === '제출') { f.docNo = input('text', '', '제출 문서번호 (예: 호남-공문-2026-007)', 40); w.appendChild(field('제출 문서번호', f.docNo)); }
    if (to === '제출' || to === '승인') { f.date = input('date', r.today); f.date.max = r.today; w.appendChild(field(to === '제출' ? '제출일' : '승인일', f.date)); }
    if (to === '반려' || to === '철회' || to === '검토(미제출)') { f.reason = input('text', '', '사유', 100); w.appendChild(field('사유', f.reason)); }
    var row = el('div', 'rrow');
    row.appendChild(btn('취소', 'sm', function () { box.textContent = ''; }));
    row.appendChild(btn('「' + to + '」(으)로 바꾸기', 'sm ok', function () {
      save('chgStatus', { id: x.id, to: to, docNo: f.docNo ? f.docNo.value.trim() : '', date: f.date ? f.date.value : '', reason: f.reason ? f.reason.value.trim() : '' }, function (s) { if (s) showChg(); });
    }));
    w.appendChild(row); box.appendChild(w);
  }
  function chgForm(x) {
    var r = D.chg, b = body(), f = {};
    b.appendChild(el('h3', '', x ? x.id + ' 고치기' : '설계변경 건 추가'));
    b.appendChild(el('div', 'desc', '한 건에 한 줄입니다. 기준 내역서는 고치지 않고 여기에 쌓습니다. 금액은 직접공사비 기준(제경비·부가세 제외)입니다.'));
    var v = function (k) { return x ? String(x[k] === undefined ? '' : x[k]).replace(/,/g, '') : ''; };
    var g1 = el('div', 'grid2'); f.site = input('text', x ? x.site : '', '예: 21번, 공통', 20); f.kind = select(r.kinds, x ? x.kind : r.kinds[0]); g1.appendChild(field('개소', f.site)); g1.appendChild(field('구분', f.kind)); b.appendChild(g1);
    f.name = input('text', x ? x.name : '', '공종명', 60); b.appendChild(field('공종명', f.name));
    var g2 = el('div', 'grid2'); f.spec = input('text', x ? x.spec : '', '규격', 100); f.unit = input('text', x ? x.unit : '', '단위', 10); g2.appendChild(field('규격', f.spec)); g2.appendChild(field('단위', f.unit)); b.appendChild(g2);
    f.boqId = input('text', x ? x.boqId : '', 'N0001 (신규 비목이면 비움)', 10); b.appendChild(field('내역ID', f.boqId));
    var g3 = el('div', 'grid2'); f.before = input('text', v('before'), '변경 전', 14); f.after = input('text', v('after'), '변경 후', 14); f.before.inputMode = f.after.inputMode = 'decimal'; g3.appendChild(field('변경 전 수량', f.before)); g3.appendChild(field('변경 후 수량', f.after)); b.appendChild(g3);
    var g4 = el('div', 'grid2'); f.price = input('text', v('price'), '원', 14); f.amount = input('text', v('amount'), '비우면 증감 수량 × 단가', 16); f.price.inputMode = 'numeric'; g4.appendChild(field('적용 단가', f.price)); g4.appendChild(field('증감 직접공사비', f.amount)); b.appendChild(g4);
    f.priceNote = input('text', x ? x.priceNote : '', '계약단가 / 설계 일위대가 × 0.88477 / 협의 단가 / 실비', 100); b.appendChild(field('단가 근거', f.priceNote));
    f.why = input('text', x ? x.why : '', '무엇이 왜 바뀌는지', 200); b.appendChild(field('사유', f.why));
    f.basis = input('text', x ? x.basis : '', '검토 문서나 산출서 이름', 200); b.appendChild(field('근거 문서', f.basis));
    f.note = input('text', x ? x.note : '', '', 200); b.appendChild(field('비고', f.note));
    var row = el('div', 'row-btns');
    row.appendChild(btn('취소', '', function () { drawChg(); }));
    var sv = btn(x ? '고친 내용 저장' : '추가', 'pri', function () {
      var d = { id: x ? x.id : undefined }; for (var k in f) d[k] = f[k].value.trim();
      if (d.name.length < 2) { msg('공종명을 적어 주세요.'); return; }
      if (d.why.length < 2) { msg('사유를 적어 주세요.'); return; }
      save('chgSave', d, function (s) { if (s) showChg(); });
    }); sv.style.marginTop = '0'; row.appendChild(sv); b.appendChild(row);
    window.scrollTo(0, 0);
  }

  // ───────── ④ 내역·수량 확인 ─────────
  function showLink() { call('linkList', {}, function (r) { D.link = r; drawLink(); }); }
  function linkTodo() { return D.link.items.filter(function (x) { return S.linkAll || !x.check; }); }
  function drawLink() {
    var r = D.link, b = body(), list = linkTodo(), doneN = r.items.filter(function (x) { return x.check; }).length;
    b.appendChild(el('div', 'xsum', '확인 대상 ' + r.items.length + '건 · 확인함 ' + doneN + '건 · 남음 ' + (r.items.length - doneN) + '건'));
    var chips = el('div', 'chips');
    chips.appendChild(btn('남은 것만', S.linkAll ? '' : 'sel', function () { S.linkAll = false; S.linkPos = 0; drawLink(); }));
    chips.appendChild(btn('확인한 것도', S.linkAll ? 'sel' : '', function () { S.linkAll = true; S.linkPos = 0; drawLink(); }));
    b.appendChild(chips);
    if (!list.length) { b.appendChild(el('div', 'desc', '확인할 줄이 남아 있지 않습니다.')); return; }
    if (S.linkPos >= list.length) S.linkPos = 0; if (S.linkPos < 0) S.linkPos = list.length - 1;
    var x = list[S.linkPos];
    var c = el('div', 'xi rc rbig');
    var top = el('div', 'r2'); top.appendChild(badge(x.status, x.status === '짝 없음' ? 'st-반려' : 'st-검토대기')); top.appendChild(document.createTextNode(' ' + (S.linkPos + 1) + ' / ' + list.length + ' · ' + x.site + '번 · ' + x.id)); c.appendChild(top);
    var kvb = el('div', 'kv');
    var put = function (k, v) { kvb.appendChild(el('b', '', k)); kvb.appendChild(el('span', '', v || '—')); };
    put('내역', x.name + ' ' + x.qty + ' ' + x.unit); put('내역 규격', x.spec);
    put('산출서', x.qName ? x.qName + ' ' + x.qQty : '짝이 없습니다'); put('산출서 규격', x.qSpec);
    if (x.rows && Number(x.rows) > 1) put('묶인 내역', x.rows + '줄 합계 ' + x.bundle);
    put('차이(내역−산출)', x.diff); if (x.score) put('이름 일치도', x.score);
    if (x.check) put('확인', x.check);
    c.appendChild(kvb);
    if (r.canEdit) {
      var memo = input('text', '', '메모(선택)', 100); c.appendChild(field('메모', memo));
      var row = el('div', 'rrow');
      r.verdicts.forEach(function (v) {
        row.appendChild(btn(v, 'sm' + (v === '이상 없음' ? ' ok' : ''), function () {
          save('linkConfirm', { id: x.id, verdict: v, memo: memo.value.trim() }, function (s) {
            if (!s) return; x.check = s.check; if (S.linkAll) S.linkPos += 1; drawLink(); // 남은 것만 볼 때는 이 줄이 빠지므로 자리가 다음 줄이 된다
          });
        }));
      });
      if (x.check) row.appendChild(btn('확인 지우기', 'sm', function () { save('linkConfirm', { id: x.id, verdict: '' }, function (s) { if (s) { x.check = ''; drawLink(); } }); }));
      c.appendChild(row);
    } else c.appendChild(el('div', 'desc', '확인은 현장소장·공무가 적습니다.'));
    b.appendChild(c);
    var nav = el('div', 'row-btns');
    nav.appendChild(btn('← 이전', '', function () { S.linkPos -= 1; drawLink(); }));
    nav.appendChild(btn('건너뛰기 →', '', function () { S.linkPos += 1; drawLink(); }));
    b.appendChild(nav);
  }

  // ───────── ⑤ 안전보건대장 ─────────
  function showHaz() { call('hazList', {}, function (r) { D.haz = r; drawHaz(); }); }
  function drawHaz() {
    var r = D.haz, b = body(), doneN = r.items.filter(function (x) { return x.date; }).length, f = '';
    b.appendChild(el('div', 'xsum', '유해·위험요인 ' + r.items.length + '건 · 이행 확인 ' + doneN + '건 · 남음 ' + (r.items.length - doneN) + '건'));
    r.items.forEach(function (x) {
      if (x.field !== f) { f = x.field; head(b, f || '분야'); }
      var c = card(x.id + ' · ' + x.risk, x.type);
      line(c, '설계 대책: ' + x.design); line(c, '이행계획: ' + x.plan); line(c, x.note ? '비고: ' + x.note : '');
      var st = el('div', 'r2'); st.appendChild(x.date ? badge('확인 ' + x.date, 'st-승인') : badge('확인 전', 'st-작성중')); if (x.date) st.appendChild(document.createTextNode(' ' + x.who + ' · ' + x.action)); c.appendChild(st);
      var box = el('div');
      c.appendChild(btn(x.date ? '고치기' : '이행 확인 적기', 'sm', function () {
        box.textContent = ''; var w = el('div', 'rask');
        var g = el('div', 'grid2'), d = input('date', x.date || r.today), who = input('text', x.who || r.me, '확인자', 20); d.max = r.today; g.appendChild(field('이행 확인일', d)); g.appendChild(field('확인자', who)); w.appendChild(g);
        var t = document.createElement('textarea'); t.rows = 2; t.maxLength = 300; t.value = x.action || ''; t.placeholder = '현장에서 확인한 조치 내용'; w.appendChild(field('조치 내용', t));
        var row = el('div', 'rrow');
        row.appendChild(btn('취소', 'sm', function () { box.textContent = ''; }));
        if (x.date) row.appendChild(btn('지우기', 'sm', function () { if (confirm('이 항목의 이행 확인을 지울까요?')) save('hazSave', { id: x.id }, function (s) { if (s) showHaz(); }); }));
        row.appendChild(btn('저장', 'sm ok', function () {
          if (!d.value) { msg('이행 확인일을 골라 주세요.'); return; }
          if (t.value.trim().length < 2) { msg('조치 내용을 적어 주세요.'); return; }
          save('hazSave', { id: x.id, date: d.value, who: who.value.trim(), text: t.value.trim() }, function (s) { if (s) showHaz(); });
        }));
        w.appendChild(row); box.appendChild(w);
      }));
      c.appendChild(box); b.appendChild(c);
    });
  }
})();
