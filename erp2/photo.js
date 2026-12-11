/* HN28 현장 ERP v2.47 — 홈 「현장사진 앱」 타일
 * 로그인한 직원에게 현장사진 앱 연결 주소(열쇠 포함)를 서버(photoLink)에서 받아 바로 연다.
 * 주소는 현장소장이 한 번 등록한다(savePhotoLink). 연결 주소는 화면에 글자로 보여 주지 않는다. */
(function () {
  'use strict';
  var E = window.ERP2; if (!E) return;
  var $ = E.$;
  var busy = false;

  function openApp(link) {
    var w = window.open(link, '_blank', 'noopener');
    if (!w) location.href = link;   // 팝업이 막히면 이 창에서 연다
  }

  function askLink(cur) {
    var v = window.prompt(
      (cur ? '새 연결 주소를 붙여넣으세요. (비우고 확인하면 등록 해제)' : '현장사진 앱 연결 주소가 아직 없습니다.\n현장사진 Apps Script에서 setup 을 실행해 나온 주소(…/photo/#k=…&api=…)를 붙여넣으세요.'),
      '');
    if (v === null) return;
    E.api('savePhotoLink', { link: v.trim() }, 20000).then(function (r) {
      if (E.authLost(r)) return;
      if (!r || !r.ok) { window.alert((r && r.message) || '등록하지 못했습니다.'); return; }
      if (!r.link) { window.alert('연결 주소 등록을 해제했습니다.'); return; }
      if (window.confirm('등록했습니다. 이제 직원들이 이 타일을 눌러 사진앱을 열 수 있습니다.\n지금 이 기기에서 사진앱을 열까요?')) openApp(r.link);
    });
  }

  $('tilePhoto').onclick = function () {
    if (busy) return; busy = true;
    var t = $('tilePhoto'); t.style.opacity = '.6';
    E.api('photoLink', {}, 20000).then(function (r) {
      busy = false; t.style.opacity = '';
      if (E.authLost(r)) return;
      if (!r || !r.ok) { window.alert((r && r.message) || '연결 주소를 받지 못했습니다.'); return; }
      if (!r.link) {
        if (r.canSet) askLink('');
        else window.alert('현장소장님이 아직 사진앱 연결을 등록하지 않았습니다. 소장님께 말씀해 주세요.');
        return;
      }
      if (r.canSet && !window.confirm('현장사진 앱을 엽니다.\n\n처음이면: 위치 권한 「허용」 → 크롬 ⋮ 메뉴 → 「홈 화면에 추가」\n\n(연결 주소를 바꾸려면 「취소」)')) { askLink(r.link); return; }
      if (!r.canSet) window.alert('현장사진 앱을 엽니다.\n\n처음이면: 위치 권한 「허용」 → 크롬 ⋮ 메뉴 → 「홈 화면에 추가」 → 앱 아래 「내 정보」에 이름 입력');
      openApp(r.link);
    });
  };
})();
