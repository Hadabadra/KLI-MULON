/* File writers for OCR exports: a stored (uncompressed) ZIP, a Word .docx
 * with right-to-left (or left-to-right) paragraphs, and a searchable PDF (page
 * images with an invisible text layer). Our own code, no libraries.
 *
 * ONE source, two users: the app loads this file as web/ocr/formats.js, and
 * the plugin keeps a byte-for-byte copy at plugins-src/katvan/js/ocr-formats.js
 * (node tools/katvan/sync-formats.js; the tests fail when they differ). So it
 * stays a classic script: no import/export, it sets globalThis.OcrFormats.
 */
(function () {
  'use strict';

  var encoder = null;
  var enc = { encode: function (s) { return (encoder || (encoder = new TextEncoder())).encode(s); } };

  // ------------------------------------------------------------------ zip (store)
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(b) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name);
      var data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      var crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var size = central.reduce(function (s, p) { return s + p.length; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, size, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: 'application/zip' });
  }

  // ------------------------------------------------------------------ docx
  function xml(s) {
    return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // The direction of a text: by its first letter; `fallback` when it has none.
  function isRtl(text, fallback) {
    var m = /[A-Za-zÀ-ɏͰ-ԯ]|[א-תװ-ײؠ-يٱ-ۓיִ-ﷻ]/.exec(String(text || ''));
    return m ? m[0] >= '֐' : fallback;
  }
  function run(text, extra, rtl) {
    return '<w:r><w:rPr>' + (extra || '') + (rtl === false ? '' : '<w:rtl/>') + '</w:rPr><w:t xml:space="preserve">' + xml(text) + '</w:t></w:r>';
  }
  // rtl false: a left-to-right paragraph.
  function para(text, style, rtl) {
    return '<w:p><w:pPr>' + (style ? '<w:pStyle w:val="' + style + '"/>' : '') + (rtl === false ? '<w:bidi w:val="0"/>' : '<w:bidi/>') + '</w:pPr>' + run(text, '', rtl) + '</w:p>';
  }
  // doc: {title, sections: [{heading, text}], footer?: {note, links: [{label, url}]},
  //       rtl?, creator?}
  // rtl: the document's direction; each paragraph then follows its own first
  // letter. Left out, every paragraph is right-to-left.
  function docx(doc) {
    var rels = [], body = [];
    var auto = typeof doc.rtl === 'boolean';
    var docRtl = auto ? doc.rtl : true;
    var add = function (text, style) { body.push(para(text, style, auto ? isRtl(text, docRtl) : true)); };
    add(doc.title, 'Title');
    doc.sections.forEach(function (s) {
      if (s.heading) add(s.heading, 'Heading1');
      if (s.text) String(s.text).split('\n').forEach(function (line) { add(line); });
    });
    var f = doc.footer || {};
    if (f.note) body.push('<w:p><w:pPr><w:pStyle w:val="Note"/><w:bidi/></w:pPr>' + run(f.note) + '</w:p>');
    (f.links || []).forEach(function (l, i) {
      var id = 'rIdL' + (i + 1);
      rels.push('<Relationship Id="' + id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="' + xml(l.url) + '" TargetMode="External"/>');
      body.push('<w:p><w:pPr><w:pStyle w:val="Note"/><w:bidi/></w:pPr>' + run(l.label + ': ') +
        '<w:hyperlink r:id="' + id + '">' + run(l.url, '<w:rStyle w:val="Hyperlink"/>') + '</w:hyperlink></w:p>');
    });
    var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    var document = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ' + NS + '><w:body>' + body.join('') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/>' + (docRtl ? '<w:bidi/>' : '') + '</w:sectPr></w:body></w:document>';
    var latin = docRtl ? 'David' : 'Calibri';
    var font = '<w:rFonts w:ascii="' + latin + '" w:hAnsi="' + latin + '" w:cs="David"/>';
    var bidi = docRtl ? '<w:bidi/>' : '';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles ' + NS + '>' +
      '<w:docDefaults><w:rPrDefault><w:rPr>' + font + '<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="' + (docRtl ? 'he-IL' : 'en-US') + '" w:bidi="he-IL"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr>' + bidi + '<w:spacing w:after="80" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr>' + bidi + '</w:pPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Note"><w:name w:val="Note"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="120"/></w:pPr><w:rPr><w:color w:val="666666"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style>' +
      '</w:styles>';
    return zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
        '<dc:title>' + xml(doc.title) + '</dc:title><dc:creator>' + xml(doc.creator || 'KolScribe') + '</dc:creator><dc:rights>' + xml(f.note || '') + '</dc:rights></cp:coreProperties>' },
      { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + rels.join('') + '</Relationships>' },
      { name: 'word/document.xml', data: document },
      { name: 'word/styles.xml', data: styles },
    ]);
  }

  // ------------------------------------------------------------------ searchable PDF
  // Each page is the scanned image (JPEG) with the recognised words drawn on top
  // in text render mode 3 (invisible), so viewers can search and copy them.
  // The font is a Type 3 font with empty glyphs and a ToUnicode map: no font
  // file is needed and any character can be written. Right-to-left words are
  // written in visual order, the way PDF viewers expect stored Hebrew.
  var RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
  var LTR_PART = /[A-Za-z0-9À-ɏ]+(?:[.,:\/'][A-Za-z0-9À-ɏ]+)*|[^A-Za-z0-9À-ɏ]+/g;
  // A word in visual (left-to-right) order: a Hebrew word is reversed; in a
  // mixed word ("ב-1948") the parts swap places and the numbers and Latin
  // letters keep their own order.
  function visual(word) {
    if (!RTL.test(word)) return word;
    return String(word).match(LTR_PART).reverse().map(function (p) {
      return /^[A-Za-z0-9À-ɏ]/.test(p) ? p : Array.from(p).reverse().join('');
    }).join('');
  }
  function hex4(n) { return ('0000' + n.toString(16).toUpperCase()).slice(-4); }
  function utf16hex(ch) {
    var cp = ch.codePointAt(0);
    if (cp < 0x10000) return hex4(cp);
    cp -= 0x10000;
    return hex4(0xD800 + (cp >> 10)) + hex4(0xDC00 + (cp & 0x3FF));
  }
  // Nikud and other marks sit on their letter: they have no width.
  var MARK = /\p{M}/u;
  function pdfText(s) { return '(' + String(s).replace(/[\\()]/g, '\\$&') + ')'; }

  // ------------------------------------------------------------------ word order (I07)
  // lineOrder(words, rtl): the words of a page as the hidden PDF text wants
  // them: line after line, each line from left to right as printed, so a PDF
  // viewer sees one line, puts the spaces back between the words and turns
  // Hebrew into reading order when it is copied. A box that holds a whole
  // line ("שלום עולם", as a handwriting or KolScribe reading gives it) is
  // split into its words first, each with its share of the box. Lines are
  // the words' `ln` when given (Tesseract's own lines), else words whose
  // boxes overlap in height; the lines keep the order they came in.
  function splitBox(w, rtl) {
    var parts = String(w.text || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length < 2) return parts.length ? [{ text: parts[0], bbox: w.bbox, ln: w.ln }] : [];
    var b = w.bbox, total = b[2] - b[0];
    var dir = isRtl(w.text, rtl !== false);
    // runs of one direction: in a right-to-left line an English run still reads left to right
    var runs = [];
    parts.forEach(function (p, i) {
      var own = /[A-Za-z0-9À-ɏ]/.test(p) && !RTL.test(p) ? false : RTL.test(p) ? true : null;
      var d = own === null ? dir : own, last = runs[runs.length - 1];
      if (last && last.rtl === d) last.ids.push(i); else runs.push({ rtl: d, ids: [i] });
    });
    var order = (dir ? runs.slice().reverse() : runs).reduce(function (a, r) { return a.concat(r.rtl ? r.ids.slice().reverse() : r.ids); }, []);
    var letters = parts.reduce(function (n, p) { return n + Array.from(p).filter(function (c) { return !MARK.test(c); }).length; }, 0);
    var unit = total / (letters + parts.length - 1), out = new Array(parts.length), x = b[0];
    order.forEach(function (i) {
      var wd = Array.from(parts[i]).filter(function (c) { return !MARK.test(c); }).length * unit;
      out[i] = { text: parts[i], bbox: [x, b[1], x + wd, b[3]], ln: w.ln };
      x += wd + unit;
    });
    return out;
  }
  function lineOrder(words, rtl) {
    var lines = [], byLn = {};
    (words || []).forEach(function (w) {
      if (!w || !w.bbox || !String(w.text || '').trim()) return;
      splitBox(w, rtl).forEach(function (p) {
        var line = null;
        if (p.ln != null) line = byLn[p.ln];
        else {
          var h = p.bbox[3] - p.bbox[1];
          line = lines.filter(function (l) {
            if (l.ln != null) return false;
            var o = Math.min(l.y1, p.bbox[3]) - Math.max(l.y0, p.bbox[1]);
            return o > 0.5 * Math.min(h, l.y1 - l.y0);
          })[0] || null;
        }
        if (!line) {
          line = { ln: p.ln, y0: p.bbox[1], y1: p.bbox[3], words: [] };
          lines.push(line);
          if (p.ln != null) byLn[p.ln] = line;
        }
        line.y0 = Math.min(line.y0, p.bbox[1]); line.y1 = Math.max(line.y1, p.bbox[3]);
        line.words.push({ text: p.text, bbox: p.bbox });
      });
    });
    return lines.reduce(function (out, l) {
      return out.concat(l.words.map(function (w, i) { return { w: w, i: i }; })
        .sort(function (a, b) { return (a.w.bbox[0] - b.w.bbox[0]) || (a.i - b.i); }).map(function (x) { return x.w; }));
    }, []);
  }

  // pages: [{jpeg: Uint8Array, w, h (image px), dpi, words: [{text, bbox: [x0,y0,x1,y1] in image px}],
  //          links: [{url, bbox}]}]
  // meta: {title, note?, rtl? (default true), lang? (default 'he'), creator?}
  function searchablePdf(pages, meta) {
    // Character codes 1..255 per Type 3 font; more distinct characters open another font.
    var fonts = [], map = new Map();
    function code(ch) {
      var c = map.get(ch);
      if (c) return c;
      if (!fonts.length || fonts[fonts.length - 1].length >= 255) fonts.push([]);
      var f = fonts[fonts.length - 1];
      f.push(ch);
      c = { font: fonts.length - 1, code: f.length };
      map.set(ch, c);
      return c;
    }
    var pageOps = pages.map(function (p) {
      var k = 72 / p.dpi, H = p.h * k, ops = [];
      ops.push('q ' + (p.w * k).toFixed(2) + ' 0 0 ' + H.toFixed(2) + ' 0 0 cm /Im0 Do Q');
      ops.push('BT 3 Tr');
      (p.words || []).forEach(function (w) {
        var text = String(w.text || '').trim();
        if (!text) return;
        var b = w.bbox, size = Math.max(1, (b[3] - b[1]) * k);
        var chars = Array.from(visual(text));
        var runs = [], cur = null;
        chars.forEach(function (ch) {
          var c = code(ch);
          if (!cur || cur.font !== c.font) { cur = { font: c.font, hex: '' }; runs.push(cur); }
          cur.hex += ('0' + c.code.toString(16)).slice(-2);
        });
        var natural = Math.max(1, chars.filter(function (ch) { return !MARK.test(ch); }).length) * 0.5 * size;
        var tz = Math.max(1, Math.min(1000, 100 * ((b[2] - b[0]) * k) / natural));
        ops.push(tz.toFixed(1) + ' Tz 1 0 0 1 ' + (b[0] * k).toFixed(2) + ' ' + (H - b[3] * k + size * 0.2).toFixed(2) + ' Tm');
        runs.forEach(function (r) { ops.push('/F' + r.font + ' ' + size.toFixed(2) + ' Tf <' + r.hex + '> Tj'); });
      });
      ops.push('ET');
      return ops.join('\n');
    });

    var objs = [];
    function add(body) { objs.push(body); return objs.length; }
    var catalog = add(null), pagesId = add(null);
    var fontIds = fonts.map(function (chars) {
      var procs = add('<< /empty ' + (objs.length + 2) + ' 0 R >>');
      add({ stream: '500 0 d0' });
      var cmap = ['/CIDInit /ProcSet findresource begin 12 dict begin begincmap',
        '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /OcrUCS def /CMapType 2 def',
        '1 begincodespacerange <01> <FF> endcodespacerange',
        chars.length + ' beginbfchar'];
      chars.forEach(function (ch, i) { cmap.push('<' + ('0' + (i + 1).toString(16)).slice(-2).toUpperCase() + '> <' + utf16hex(ch) + '>'); });
      cmap.push('endbfchar endcmap CMapName currentdict /CMap defineresource pop end end');
      var tu = add({ stream: cmap.join('\n') });
      var diffs = '[1' + chars.map(function () { return ' /empty'; }).join('') + ']';
      var widths = '[' + chars.map(function (ch) { return MARK.test(ch) ? '0' : '500'; }).join(' ') + ']';
      return add('<< /Type /Font /Subtype /Type3 /FontBBox [0 0 500 1000] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs ' + procs +
        ' 0 R /Encoding << /Type /Encoding /Differences ' + diffs + ' >> /FirstChar 1 /LastChar ' + chars.length +
        ' /Widths ' + widths + ' /ToUnicode ' + tu + ' 0 R /Resources << >> >>');
    });
    var fontDict = '<< ' + fontIds.map(function (id, i) { return '/F' + i + ' ' + id + ' 0 R'; }).join(' ') + ' >>';
    var kids = pages.map(function (p, i) {
      var k = 72 / p.dpi;
      var img = add({ stream: p.jpeg, dict: '/Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode' });
      var content = add({ stream: pageOps[i] });
      var H = p.h * k;
      var annots = (p.links || []).length ? ' /Annots [' + p.links.map(function (l) {
        var b = l.bbox;
        return add('<< /Type /Annot /Subtype /Link /Rect [' + [b[0] * k, H - b[3] * k, b[2] * k, H - b[1] * k].map(function (v) { return v.toFixed(2); }).join(' ') +
          '] /Border [0 0 0] /A << /S /URI /URI ' + pdfText(l.url) + ' >> >>') + ' 0 R';
      }).join(' ') + ']' : '';
      return add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + (p.w * k).toFixed(2) + ' ' + (p.h * k).toFixed(2) + '] /Resources << /XObject << /Im0 ' +
        img + ' 0 R >> /Font ' + fontDict + ' >> /Contents ' + content + ' 0 R' + annots + ' >>');
    });
    objs[catalog - 1] = '<< /Type /Catalog /Pages ' + pagesId + ' 0 R /Lang ' + pdfText(meta.lang || 'he') +
      (meta.rtl === false ? '' : ' /ViewerPreferences << /Direction /R2L >>') + ' >>';
    objs[pagesId - 1] = '<< /Type /Pages /Kids [' + kids.map(function (id) { return id + ' 0 R'; }).join(' ') + '] /Count ' + kids.length + ' >>';
    var info = add('<< /Title <FEFF' + Array.from(meta.title || '').map(utf16hex).join('') + '> /Creator ' + pdfText(meta.creator || 'KolScribe') + ' /Producer ' + pdfText(meta.creator || 'KolScribe') +
      (meta.note ? ' /Subject <FEFF' + Array.from(meta.note).map(utf16hex).join('') + '>' : '') + ' >>');

    var chunks = [], pos = 0, offs = [];
    function put(x) { var b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); pos += b.length; }
    put('%PDF-1.4\n%âãÏÓ\n');
    objs.forEach(function (o, i) {
      offs.push(pos);
      put((i + 1) + ' 0 obj\n');
      if (o && typeof o === 'object' && o.stream !== undefined) {
        var data = typeof o.stream === 'string' ? enc.encode(o.stream) : o.stream;
        put('<< ' + (o.dict || '') + ' /Length ' + data.length + ' >>\nstream\n');
        put(data);
        put('\nendstream');
      } else put(o);
      put('\nendobj\n');
    });
    var xref = pos;
    put('xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n');
    offs.forEach(function (o) { put(('0000000000' + o).slice(-10) + ' 00000 n \n'); });
    put('trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + catalog + ' 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(chunks, { type: 'application/pdf' });
  }

  globalThis.OcrFormats = { zip: zip, crc32: crc32, docx: docx, searchablePdf: searchablePdf, visual: visual, isRtl: isRtl, lineOrder: lineOrder };
})();
