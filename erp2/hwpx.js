/* HN28 현장 ERP v2.36 — 한글(hwpx) 양식에 글자만 바꿔 넣기.
 * hwpx는 zip 묶음이다. 본문(Contents/section0.xml) 하나만 풀어 글자를 바꾸고 다시 눌러 담는다.
 * 나머지 파일(머리말 서식·그림·미리보기)은 눌린 그대로 한 바이트도 바꾸지 않고 옮긴다. mimetype은 맨 앞에 누르지 않은 채로 둔다.
 * 글자를 바꾼 문단은 줄 배치 정보(linesegarray)를 지운다. 남겨 두면 한글이 「변조 가능성」 경고를 내거나 글자가 겹친다. */
(function (root) {
  'use strict';
  var SECTION = 'Contents/section0.xml';
  var CRC_T = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pipe(u8, Stream, fmt) {
    var s = new Blob([u8]).stream().pipeThrough(new Stream(fmt));
    return new Response(s).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  /** zip의 파일 목록(가운데 목록)을 읽는다. 각 항목: 이름, 누르는 방식, crc, 눌린 크기, 원래 크기, 눌린 자료. */
  function readZip(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), end = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('양식 파일을 읽지 못했습니다(zip 끝을 찾지 못함).');
    var n = dv.getUint16(end + 10, true), p = dv.getUint32(end + 16, true), out = [], td = new TextDecoder('utf-8');
    for (var k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('양식 파일을 읽지 못했습니다(목록 오류).');
      var flag = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
      var nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      var name = td.decode(u8.subarray(p + 46, p + 46 + nl));
      if (dv.getUint32(off, true) !== 0x04034b50) throw new Error('양식 파일을 읽지 못했습니다(항목 오류).');
      var start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      out.push({ name: name, flag: flag & 0x0800, method: method, crc: crc, csize: csize, usize: usize, data: u8.subarray(start, start + csize) });
      p += 46 + nl + el + cl;
    }
    return out;
  }
  function writeZip(items) {
    var te = new TextEncoder(), parts = [], cen = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    items.forEach(function (it) {
      var nm = te.encode(it.name);
      var common = [].concat(u16(20), u16(it.flag), u16(it.method), u16(0), u16(0x21), u32(it.crc), u32(it.csize), u32(it.usize), u16(nm.length), u16(0)); // 시각은 1980-01-01 고정
      parts.push(new Uint8Array([].concat(u32(0x04034b50), common)), nm, it.data);
      cen.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += 30 + nm.length + it.data.length;
    });
    var csz = 0; cen.forEach(function (c) { csz += c.length; });
    var tail = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(items.length), u16(items.length), u32(csz), u32(off), u16(0)));
    var all = parts.concat(cen, [tail]), len = 0; all.forEach(function (a) { len += a.length; });
    var out = new Uint8Array(len), q = 0; all.forEach(function (a) { out.set(a, q); q += a.length; });
    return out;
  }

  /** 본문 XML에서 정해진 글자를 바꾼다. edits: [{find, put}] — find는 양식에 딱 한 번 나오는 글자, put은 넣을 글자(자동으로 XML 처리).
   *  못 찾았거나 여러 번 나오면 그 항목은 바꾸지 않고 miss에 적는다. */
  function fillXml(xml, edits) {
    var miss = [];
    edits.forEach(function (e) {
      var f = esc(e.find), first = xml.indexOf(f);
      if (first < 0 || xml.indexOf(f, first + f.length) >= 0) { miss.push(e.find); return; }
      if (e.lines && e.lines.length > 1) {
        // 여러 줄: 이 글자가 든 문단을 통째로 줄 수만큼 복사해 줄마다 글자를 넣는다(문단 모양·글자 모양은 그대로)
        var p0 = xml.lastIndexOf('<hp:p ', first), p1 = xml.indexOf('</hp:p>', first);
        if (p0 >= 0 && p1 > 0) {
          var para = xml.slice(p0, p1 + 7).replace(/<hp:linesegarray>[\s\S]*?<\/hp:linesegarray>/g, '').replace(/<hp:linesegarray[^>]*\/>/g, '');
          if (para.indexOf('<hp:p ', 1) < 0 && para.split(f).length === 2) {
            xml = xml.slice(0, p0) + e.lines.map(function (l) { return para.split(f).join(esc(l)); }).join('') + xml.slice(p1 + 7);
            return;
          }
        }
        e = { find: e.find, put: e.lines.join(' ') }; // 문단이 단순하지 않으면 한 줄로 잇는다
      } else if (e.lines) e = { find: e.find, put: e.lines[0] || '' };
      var put = esc(e.put);
      xml = xml.slice(0, first) + put + xml.slice(first + f.length);
      // 이 글자가 든 문단의 줄 배치 정보를 지운다(문단 끝 </hp:p> 앞에 있다)
      var pEnd = xml.indexOf('</hp:p>', first + put.length);
      if (pEnd > 0) {
        var a = xml.lastIndexOf('<hp:linesegarray', pEnd);
        if (a > first) {
          var b = xml.indexOf('</hp:linesegarray>', a);
          if (b > 0 && b < pEnd) xml = xml.slice(0, a) + xml.slice(b + 18);
          else { var c = xml.indexOf('/>', a); if (c > 0 && c < pEnd) xml = xml.slice(0, a) + xml.slice(c + 2); }
        }
      }
    });
    return { xml: xml, miss: miss };
  }

  /** 양식(Uint8Array)과 바꿀 글자를 받아 새 hwpx(Uint8Array)를 돌려준다. */
  function fill(u8, edits) {
    if (typeof DecompressionStream === 'undefined' || typeof CompressionStream === 'undefined') return Promise.reject(new Error('이 브라우저에서는 한글 파일을 만들 수 없습니다. 크롬이나 엣지 최신판에서 열어 주세요.'));
    var items = readZip(u8), sec = null;
    items.forEach(function (it) { if (it.name === SECTION) sec = it; });
    if (!sec) return Promise.reject(new Error('양식에 본문이 없습니다.'));
    if (!items.length || items[0].name !== 'mimetype' || items[0].method !== 0) return Promise.reject(new Error('양식 파일의 구성이 한글 문서와 다릅니다.'));
    var raw = sec.method === 8 ? pipe(sec.data, DecompressionStream, 'deflate-raw') : Promise.resolve(sec.data);
    return raw.then(function (plain) {
      if (crc32(plain) !== sec.crc) throw new Error('양식 본문을 읽는 중 오류가 났습니다.');
      var r = fillXml(new TextDecoder('utf-8').decode(plain), edits);
      var bytes = new TextEncoder().encode(r.xml);
      return pipe(bytes, CompressionStream, 'deflate-raw').then(function (packed) {
        sec.method = 8; sec.data = packed; sec.csize = packed.length; sec.usize = bytes.length; sec.crc = crc32(bytes);
        return { bytes: writeZip(items), miss: r.miss };
      });
    });
  }

  var api = { fill: fill, fillXml: fillXml, readZip: readZip, crc32: crc32 };
  if (root.ERP2) root.ERP2.hwpx = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
