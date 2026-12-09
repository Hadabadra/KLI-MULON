/* כתבן — the "זיהוי טקסט" and "ייצוא" tabs and the viewer's text panel:
 * the text a PDF already carries, Hebrew OCR on the vendored Tesseract.js
 * (vendor/tesseract, Apache-2.0, fully offline), search and editing of the
 * result, and export to Word, plain text and a searchable PDF.
 * Classic script. Tesseract is loaded only when recognition first runs.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function t(s) { return window.__hltI18n ? window.__hltI18n.t(s) : s; }
  function fmt(s, a) { s = t(s); (a || []).forEach(function (v) { s = s.replace('{}', String(v)); }); return s; }
  var V = function () { return window.KatvanViewer; };
  var M = function () { return window.KatvanModels; };
  var HW = function () { return window.KatvanHandwriting; };
  var F = function () { return window.OcrFormats; };

  var LINKS = {
    store: 'https://otzaria.org/plugins',
    github: 'https://github.com/CESHLOMO/live-transcribe',
    models: 'https://github.com/tesseract-ocr/tessdata_best',
  };
  var RIGHTS = 'כל הזכויות שמורות';
  var CREDIT = 'נבנה על ידי חד בדרא, arye000001-boop · תרם: CESHLOMO';
  var DPI = { fast: 200, normal: 300, high: 400 };
  var NIKUD = /[֑-ׇֽֿׁׂׅׄ]/g;
  var BUILTIN = [
    { code: 'heb', label: 'עברית', langs: ['heb'] },
    { code: 'heb+eng', label: 'עברית ואנגלית', langs: ['heb', 'eng'] },
  ];

  // ------------------------------------------------------------------ storage
  function readJSON(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* convenience only */ } }
  var SET_KEY = 'katvan.ocr.settings';
  var DEFAULTS = { mode: 'ocr', script: 'heb', quality: 'normal', scope: 'page', columns: true, keepLines: true, ksSave: false, ksLayout: '', ksStudy: '', ksSuspect: true, ksSecond: '', ksQuotes: true };
  var settings = Object.assign({}, DEFAULTS, readJSON(SET_KEY, {}));
  function saveSettings() { writeJSON(SET_KEY, settings); }

  // Extra traineddata files the user added (a Rashi-script model, another
  // language). Kept in IndexedDB; if the WebView refuses it they last the session.
  var custom = [];
  var idb = null;
  function openIdb() {
    if (idb) return idb;
    idb = new Promise(function (resolve) {
      try {
        var r = indexedDB.open('katvan-ocr', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('models', { keyPath: 'code' }); };
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return idb;
  }
  async function idbDo(mode, fn) {
    var db = await openIdb();
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction('models', mode), st = tx.objectStore('models');
        var req = fn(st);
        tx.oncomplete = function () { resolve(req && req.result); };
        tx.onerror = tx.onabort = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }
  async function loadCustom() {
    var all = await idbDo('readonly', function (st) { return st.getAll(); });
    if (all) custom = all;
    renderScripts();
  }

  // ------------------------------------------------------------------ host
  function hasHost() { return !!(window.Otzaria && typeof window.Otzaria.call === 'function'); }
  async function call(name, args) {
    if (!hasHost()) throw new Error('no host');
    var r = await window.Otzaria.call(name, args || {});
    if (r && r.success === false) throw new Error((r.error && r.error.message) || name);
    return r && typeof r === 'object' && 'data' in r && 'success' in r ? r.data : r;
  }
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }
  async function confirmHost(title, content) {
    if (!hasHost()) return true;
    try {
      var r = await window.Otzaria.call('ui.showConfirm', { title: t(title), content: t(content) });
      var d = r && 'data' in r ? r.data : r;
      return !!(d && (d.confirmed || d === true));
    } catch (e) { return true; }
  }
  async function openUrl(url) {
    try {
      var r = hasHost() && await window.Otzaria.call('app.openUrl', { url: url });
      if (r === true || (r && r.success)) return;
    } catch (e) { /* no permission or an older Otzaria */ }
    try { await navigator.clipboard.writeText(url); toast(t('הקישור הועתק. הדביקו אותו בדפדפן.')); } catch (e) { toast(url); }
  }
  async function copy(s) {
    if (!s) return;
    try { await navigator.clipboard.writeText(s); }
    catch (e) {
      var ta = document.createElement('textarea');
      ta.value = s; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (x) { /* nothing more to try */ }
      ta.remove();
    }
    toast(t('הועתק'));
  }
  // Saves through Otzaria's "save as" dialog; a plain browser downloads.
  async function saveFile(blob, name, ext, title) {
    name = String(name || 'כתבן').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'כתבן';
    if (hasHost()) {
      var begin = await call('fs.beginBinaryWrite', { purpose: 'user-file', expectedSize: blob.size });
      var put = await fetch(begin.uploadUrl, { method: 'PUT', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob });
      if (!put.ok) throw new Error('upload ' + put.status);
      var res = await call('fs.commitUserFileWrite', { writeToken: begin.writeToken, suggestedName: name, extension: ext, title: t(title) });
      if (res && !res.cancelled) toast(fmt('נשמר: {}', [res.name || name + '.' + ext]));
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.' + ext;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  // ------------------------------------------------------------------ engine (Tesseract.js)
  var scripts = {};
  function loadScript(src) {
    if (scripts[src]) return scripts[src];
    scripts[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { delete scripts[src]; reject(new Error(src)); };
      document.head.appendChild(s);
    });
    return scripts[src];
  }
  function b64ToBytes(b) {
    var s = atob(b), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  var engine = { worker: null, key: '', starting: null, url: '', onLog: null };
  async function langObjects(script) {
    var b = BUILTIN.filter(function (x) { return x.code === script; })[0];
    if (b) {
      var out = [];
      for (var i = 0; i < b.langs.length; i++) {
        await loadScript('vendor/tesseract/' + b.langs[i] + '.js');
        out.push({ code: b.langs[i], data: b64ToBytes(window.KATVAN_TESSDATA[b.langs[i]]) });
      }
      return out;
    }
    if (/^m:/.test(script) && M()) {
      var id = script.slice(2), bytes = await M().bytes(id);
      if (bytes) return [{ code: 'kvdl_' + id, data: new Uint8Array(bytes) }];
      return langObjects('heb');
    }
    var c = custom.filter(function (x) { return x.code === script; })[0];
    if (!c) return langObjects('heb');
    return [{ code: c.code, data: new Uint8Array(c.data) }];
  }
  async function getWorker(script, psm) {
    var key = script;
    if (engine.worker && engine.key === key) {
      await engine.worker.setParameters({ tessedit_pageseg_mode: psm });
      return engine.worker;
    }
    if (engine.starting) await engine.starting.catch(function () {});
    if (engine.worker && engine.key === key) return getWorker(script, psm);
    stopEngine();
    engine.starting = (async function () {
      await loadScript('vendor/tesseract/tesseract.min.js');
      await loadScript('vendor/tesseract/engine.js');
      // The engine runs in a Blob worker: Otzaria's WebView will not let a
      // worker load packaged files, but a Blob made from a script tag is fine.
      if (!engine.url) engine.url = URL.createObjectURL(new Blob([window.KATVAN_TESS_ENGINE], { type: 'text/javascript' }));
      var langs = await langObjects(script);
      // A model that fails to initialise can leave createWorker pending forever.
      var w = await withTimeout(window.Tesseract.createWorker(langs, 1, {
        workerPath: engine.url, workerBlobURL: false, corePath: 'vendor/tesseract/', cacheMethod: 'none', gzip: true,
        logger: function (m) { if (engine.onLog) engine.onLog(m); },
        errorHandler: function () { /* surfaced by the failing promise */ },
      }), 90000);
      await w.setParameters({ tessedit_pageseg_mode: psm });
      engine.worker = w;
      engine.key = key;
      return w;
    })();
    try { return await engine.starting; } finally { engine.starting = null; }
  }
  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var tm = setTimeout(function () { reject(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(tm); resolve(v); }, function (e) { clearTimeout(tm); reject(e); });
    });
  }
  function stopEngine() {
    if (engine.worker) { try { engine.worker.terminate(); } catch (e) { /* gone */ } }
    engine.worker = null;
    engine.key = '';
  }

  // Tesseract's blocks → lines and words in image pixels.
  function linesOf(data) {
    var lines = [];
    var ln = 0;
    (data.blocks || []).forEach(function (b) {
      (b.paragraphs || []).forEach(function (p, pi) {
        (p.lines || []).forEach(function (l, li) {
          var words = (l.words || []).filter(function (w) { return String(w.text || '').trim(); })
            .map(function (w) { return { text: String(w.text).trim(), bbox: [w.bbox.x0, w.bbox.y0, w.bbox.x1, w.bbox.y1], ln: ln, conf: typeof w.confidence === 'number' ? w.confidence / 100 : undefined }; });
          ln++;
          // The line's own text can drop the space between two close words; the word list keeps them apart.
          lines.push({
            text: words.length ? words.map(function (w) { return w.text; }).join(' ') : String(l.text || '').trim(),
            para: li === 0, words: words, conf: typeof l.confidence === 'number' ? l.confidence / 100 : undefined,
          });
        });
      });
    });
    return lines;
  }
  // I07: the lines of a page with their confidence, for the text panel's tint.
  var LOW = 0.6; // the same as KolScribe's (web/ocr/ocrcore.js LOW_CONF)
  // I60: with each word's own confidence (wc) when the words are the line's
  // words, so the panel tints word by word.
  function lineInfo(lines) {
    return lines.filter(function (l) { return String(l.text || '').trim(); }).map(function (l, i) {
      var out = { text: l.text, para: !!l.para || i === 0, conf: typeof l.conf === 'number' && isFinite(l.conf) ? l.conf : null };
      var toks = String(l.text).split(/\s+/).filter(Boolean);
      var ws = l.words || [];
      if (ws.length === toks.length && ws.length > 1 && ws.every(function (w, k) { return w.text === toks[k] && typeof w.conf === 'number' && isFinite(w.conf); })) {
        out.wc = ws.map(function (w) { return w.conf; });
      }
      return out;
    });
  }
  function linesToText(lines, keepLines) {
    var out = '';
    lines.forEach(function (l, i) {
      if (i) out += l.para ? '\n\n' : keepLines ? '\n' : ' ';
      out += l.text;
    });
    return out.replace(/[ \t]+$/gm, '').trim();
  }

  // ------------------------------------------------------------------ KolScribe's OCR (K13)
  // While the KolScribe app is running and connected, its OCR models (Rashi,
  // handwriting, other languages, the ones downloaded there) show in the
  // script choice as "KolScribe's models" (values "ks:<id>"); a page is then
  // sent to the app as a picture and read there. When the app is not
  // running, כתבן reads with its own engine as before.
  var D = function () { return window.__katvanDictation; };
  var KS = { models: [], ready: false, loading: null };
  var KS_MAX = 20 * 1024 * 1024;
  function ksOn() { return !!(D() && D().has && D().has('ocr')); }
  function ksModel(script) {
    if (!/^ks:/.test(script || '')) return null;
    var id = script.slice(3);
    return KS.models.filter(function (m) { return m.id === id; })[0] || null;
  }
  function ksLabel(m) {
    var en = window.__hltI18n && window.__hltI18n.lang() === 'en';
    return (en ? m.name : (m.nameHe || m.name)) || m.id;
  }
  async function refreshKS() {
    if (!ksOn()) { KS.models = []; KS.ready = false; renderScripts(); renderSettings(); return; }
    if (KS.loading) return KS.loading;
    KS.loading = (async function () {
      try {
        var r = await D().api('/api/plugin/ocr/models');
        KS.models = r.status === 200 && r.json && Array.isArray(r.json.models) ? r.json.models : [];
        KS.ready = !!(r.json && r.json.ready);
      } catch (e) { KS.models = []; KS.ready = false; }
      KS.loading = null;
      renderScripts();
      renderSettings();
    })();
    return KS.loading;
  }
  // I07: the app's handwriting model (משקפת) while KolScribe is connected,
  // so כתבן need not download its own copy.
  function ksHandwriting() { return KS.models.filter(function (m) { return m.group === 'handwriting'; })[0] || null; }
  // "Read again with KolScribe": the KolScribe model chosen in "כתב ושפה",
  // else its best Hebrew model, else the first one it offers.
  function ksPick() {
    return ksModel(settings.script) || KS.models.filter(function (m) { return m.group === 'hebrew' && !m.builtin; })[0] ||
      KS.models.filter(function (m) { return m.group === 'hebrew'; })[0] ||
      KS.models.filter(function (m) { return m.group !== 'handwriting'; })[0] || null;
  }
  function ksAvailable() { return ksOn() && KS.models.length > 0; }
  // I60: the app understands the reading options (KolScribe 2.14.0 and newer).
  function ksOpts() { return ksOn() && !!(D().has && D().has('ocr-options')); }
  // I63: a second reader and the quotation check (KolScribe 2.15.0 and newer).
  function ksHas(f) { return ksOn() && !!(D().has && D().has(f)); }
  // Models in Hebrew letters (the quotation check is for them).
  function ksHebrew(m) { return !!m && /^(hebrew|handwriting|rashi|mixed)/.test(m.group || m.script || ''); }
  // The models that may be the second reader: KolScribe's other models of the same letters.
  function ksSecondChoices(m) { return !m ? [] : KS.models.filter(function (x) { return x.id !== m.id && (x.group || '') === (m.group || ''); }); }
  function ksSecondFor(m) {
    var v = settings.ksSecond;
    if (!v || !ksHas('ocr-second')) return '';
    if (v === 'auto') return 'auto';
    return ksSecondChoices(m).some(function (x) { return x.id === v; }) ? v : 'auto';
  }
  // The models the Text switch is for (as in KolScribe's OCR tab).
  function ksStudyModel(m) { return !!m && (m.engine === 'onnx' || m.engine === 'kraken') && /^hebrew/.test(m.script || ''); }
  // The KolScribe model the next reading uses (handwriting mode: משקפת).
  function ksInUse() { return settings.mode === 'hw' ? ksHandwriting() : settings.mode === 'ocr' ? ksModel(settings.script) : null; }
  function ksBodyOpts(model) {
    if (!ksOpts()) return {};
    var o = { suspect: !!settings.ksSuspect };
    if (model.group !== 'handwriting' && settings.ksLayout) o.layout = settings.ksLayout;
    if (ksStudyModel(model) && settings.ksStudy) o.study = settings.ksStudy;
    var sec = ksSecondFor(model);
    if (sec) o.second = sec;
    if (ksHas('ocr-quotes') && settings.ksQuotes && ksHebrew(model)) o.quotes = true;
    return o;
  }
  // One id per document, so KolScribe files all its pages as one Library item.
  // I19: kept across sessions (with the Library item KolScribe last saved the
  // document's pages to), so reading more pages tomorrow still joins the same
  // item, and "Pages read in KolScribe" can open it. At most DOCS_MAX documents.
  var DOCS_KEY = 'katvan.ocr.ksDocs', DOCS_MAX = 200;
  var ksDocs = readJSON(DOCS_KEY, {});
  if (!ksDocs || typeof ksDocs !== 'object' || Array.isArray(ksDocs)) ksDocs = {};
  var docIds = {};
  Object.keys(ksDocs).forEach(function (k) { if (ksDocs[k] && /^[A-Za-z0-9_-]{1,64}$/.test(ksDocs[k].doc || '')) docIds[k] = ksDocs[k].doc; });
  function saveDocs() {
    var keys = Object.keys(ksDocs);
    if (keys.length > DOCS_MAX) {
      keys.sort(function (a, b) { return (ksDocs[a].at || 0) - (ksDocs[b].at || 0); });
      keys.slice(0, keys.length - DOCS_MAX).forEach(function (k) { delete ksDocs[k]; });
    }
    writeJSON(DOCS_KEY, ksDocs);
  }
  function docId(key) {
    if (!docIds[key]) {
      docIds[key] = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      ksDocs[key] = { doc: docIds[key], item: '', at: Date.now() };
      saveDocs();
    }
    return docIds[key];
  }
  // The Library item KolScribe saved this document's pages to (I19).
  function docItem(key) { var d = ksDocs[key]; return d && /^[0-9A-Za-z_-]{1,64}$/.test(d.item || '') ? d.item : ''; }
  function setDocItem(key, item) {
    if (!item) return;
    var d = ksDocs[key] || { doc: docIds[key] || '', item: '', at: 0 };
    d.item = item; d.at = Date.now();
    ksDocs[key] = d;
    saveDocs();
  }
  // Opens that item in KolScribe's Library (only while the app is connected).
  async function openInKS(key) {
    var id = docItem(key);
    if (!id || !D() || !D().api) return;
    try {
      var o = await D().api('/api/plugin/command', { method: 'POST', body: { action: 'open-item', id: id } });
      if (o.status === 200) toast(t('המסמך נפתח בחלון של קול סופר'));
      else if (o.status === 404) { ksDocs[key].item = ''; saveDocs(); toast(t('המסמך כבר אינו בספרייה של קול סופר.')); renderPanel(); }
      else toast(t('קול סופר אינה זמינה כעת.'));
    } catch (e) { toast(t('קול סופר אינה זמינה כעת.')); }
  }
  // The script a reading uses: a KolScribe model that is not offered now
  // (the app is closed) reads with כתבן's Hebrew; the choice is kept for later.
  function scriptInUse() {
    if (/^ks:/.test(settings.script) && !ksModel(settings.script)) return 'heb';
    return settings.script;
  }
  function canvasBlob(c, type, q) {
    return new Promise(function (resolve) { try { c.toBlob(function (b) { resolve(b); }, type, q); } catch (e) { resolve(null); } });
  }
  function blobB64(b) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result).replace(/^data:[^,]*,/, '')); };
      fr.onerror = function () { reject(fr.error || new Error('read')); };
      fr.readAsDataURL(b);
    });
  }
  function ksError(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  // ksRead: one page (or region) canvas → lines in canvas pixels, like linesOf.
  // doc: {doc, page, pages} for a page of a document (one Library item), or null.
  async function ksRead(canvas, model, name, doc) {
    var b = await canvasBlob(canvas, 'image/png');
    if (b && b.size > KS_MAX) b = await canvasBlob(canvas, 'image/jpeg', 0.9);
    if (!b) throw ksError('picture', 'canvas');
    if (b.size > KS_MAX) throw ksError('too_large');
    var r;
    try {
      var body = { image: await blobB64(b), model: model.id, name: name, save: !!settings.ksSave };
      if (doc) { body.doc = doc.doc; body.page = doc.page; body.pages = doc.pages; }
      Object.assign(body, ksBodyOpts(model));
      r = await D().api('/api/plugin/ocr', { method: 'POST', timeoutMs: 330000, body: body });
    } catch (e) { throw ksError('unreachable', e && e.message); }
    var j = r.json || {};
    if (r.status !== 200 || !j.ok) throw ksError(j.error || 'failed', j.message);
    var W = canvas.width, H = canvas.height;
    var lines = (j.lines || []).map(function (l, i) {
      var bx = Array.isArray(l.box) ? l.box : [0, 0, 0, 0];
      // [x0, y0, x1, y1] as fractions of the picture → canvas pixels.
      var px = [bx[0] * W, bx[1] * H, bx[2] * W, bx[3] * H].map(Math.round);
      var text = String(l.text || '');
      // I60: the app's own word boxes and confidences, when they are the line's words.
      var toks = text.split(/\s+/).filter(Boolean);
      var ws = Array.isArray(l.words) && l.words.length === toks.length ? l.words.map(function (w, k) {
        var b = Array.isArray(w.box) && w.box.length === 4 ? w.box : bx;
        return { text: toks[k], bbox: [b[0] * W, b[1] * H, b[2] * W, b[3] * H].map(Math.round), ln: i, conf: typeof w.conf === 'number' ? w.conf : undefined };
      }) : [{ text: text, bbox: px, ln: i }];
      return { text: text, para: !!l.para, conf: typeof l.conf === 'number' ? l.conf : undefined, words: ws };
    });
    if (lines.length) lines[0].para = true;
    var sus = Array.isArray(j.suspect) ? j.suspect.filter(function (x) {
      return x && lines[x.line] && x.i >= 0 && Array.isArray(x.reasons) && x.reasons.length;
    }).map(function (x) {
      var o = { line: x.line, i: x.i, tok: String(x.tok || ''), reasons: x.reasons.slice(0, 5).map(String), alts: (x.alts || []).slice(0, 4).map(String) };
      // I63: the second reader's word and a quotation's source.
      if (x.second) o.second = String(x.second).slice(0, 100);
      if (x.ref) o.ref = String(x.ref).slice(0, 80);
      return o;
    }) : null;
    return { lines: lines, saved: j.saved || '', suspect: sus,
      secondModel: typeof j.secondModel === 'string' ? j.secondModel : null,
      quoteTexts: Array.isArray(j.quoteTexts) ? j.quoteTexts.filter(function (x) { return QUOTE_TEXTS[x]; }) : null };
  }
  var QUOTE_TEXTS = { bible: 'התנ״ך', talmud: 'הגמרא', mishnah: 'המשנה' };
  function ksCancel() {
    if (!D() || !D().api) return;
    D().api('/api/plugin/ocr/cancel', { method: 'POST', body: {} }).catch(function () { /* the app is gone */ });
  }
  // Errors after which the page is read with כתבן's own engine instead.
  var KS_FALLBACK = { unreachable: 1, denied: 1, edition: 1, page_not_ready: 1, unknown_model: 1, not_installed: 1, not_found: 1 };

  // ------------------------------------------------------------------ results
  // One result set for the document being worked on: page → {text, source, words, w, h, dpi}.
  var R = { key: '', name: '', pages: {}, regions: [], edited: false };
  function resetResults(info) {
    R = { key: info ? info.key : '', name: info ? info.name : '', pages: {}, regions: [], edited: false };
  }
  function pageNumbers() { return Object.keys(R.pages).map(Number).sort(function (a, b) { return a - b; }); }
  function buildText() {
    var nums = pageNumbers(), parts = [];
    var multi = nums.length + R.regions.length > 1;
    nums.forEach(function (n) {
      var p = R.pages[n];
      parts.push((multi ? fmt('— עמוד {} —', [n]) + '\n' : '') + (p.text || t('(לא נמצא טקסט בעמוד)')));
    });
    R.regions.forEach(function (r) {
      parts.push((multi ? fmt('— עמוד {}, אזור —', [r.page]) + '\n' : '') + (r.text || t('(לא נמצא טקסט באזור)')));
    });
    return parts.join('\n\n');
  }
  var nikudHidden = false, fullText = '';
  function showText() {
    var ta = $('ocText');
    fullText = buildText();
    R.edited = false;
    ta.value = nikudHidden ? fullText.replace(NIKUD, '') : fullText;
    ta.readOnly = nikudHidden;
    renderResult();
  }
  function currentText() {
    if (nikudHidden) return fullText;
    return $('ocText').value;
  }

  // ------------------------------------------------------------------ running
  var job = null;
  function progress(done, total, frac, label) {
    var box = $('ocProgress');
    box.hidden = false;
    var pct = Math.round(100 * Math.min(1, (done + (frac || 0)) / Math.max(1, total)));
    $('ocBarFill').style.width = pct + '%';
    $('ocBar').setAttribute('aria-valuenow', String(pct));
    $('ocProgText').textContent = label + ' · ' + pct + '%';
  }
  function endProgress() {
    $('ocProgress').hidden = true;
    renderRunButtons();
  }

  // opts: {mode: 'ocr'|'extract', scope: 'page'|'range'|'all'|'region', page, from, to}
  // The handwriting model is needed and missing: offer to download it or choose the file.
  async function needHandwriting() {
    var m = M();
    if (!m) return false;
    if (m.has('mishkefet')) return true;
    if (m.busy('mishkefet')) { toast(t('מודל כתב היד עדיין יורד. נסו שוב כשההורדה תסתיים.')); return false; }
    var offline = document.body.classList.contains('kv-offline');
    var go = await confirmHost('מודל כתב היד', offline
      ? 'לזיהוי כתב יד צריך את קובץ המודל משקפת (mishkefet-v1.bin). במצב ״ללא אינטרנט״ אפשר לבחור אותו מהמחשב. לבחור עכשיו?'
      : 'לזיהוי כתב יד צריך להוריד פעם אחת את המודל משקפת (Mishkefet-v1, כ-58MB, של איתי ענבר). להוריד עכשיו?');
    if (!go) return false;
    if (offline) await m.fromComputer('mishkefet');
    else { toast(t('מוריד את מודל כתב היד…')); await m.download('mishkefet'); }
    return m.has('mishkefet');
  }
  async function run(opts) {
    opts = Object.assign({ mode: settings.mode, scope: settings.scope }, opts || {});
    var v = V();
    // I07: handwriting is read by KolScribe's משקפת while the app is connected.
    var hwKS = opts.mode === 'hw' ? ksHandwriting() : null;
    if (opts.ks && !(opts.mode === 'hw' ? hwKS : ksPick())) { toast(t('קול סופר אינה פועלת כעת. הפעילו אותה ונסו שוב.')); return; }
    if (opts.mode === 'hw' && !hwKS && !(await needHandwriting())) return;
    if (job) {
      var stop = await confirmHost('זיהוי כבר פועל', 'לעצור את הזיהוי הנוכחי ולהתחיל את החדש? בחירה ב״ביטול״ ממשיכה את הקודם.');
      if (!stop) return;
      cancel(true);
    }
    var region = null;
    if (opts.scope === 'region') {
      region = await v.pickRegion();
      if (!region) return;
    }
    var info = region ? v.info(region.key) : v.current();
    if (!info || !info.pages || info.error) {
      toast(t('פתחו קודם PDF או תמונה בלשונית ״מסמכים״'));
      if (window.Katvan) window.Katvan.select('docs', false);
      return;
    }
    if (info.key !== R.key) resetResults(info);
    else if (R.edited) {
      var keep = await confirmHost('הטקסט נערך', 'תוצאת הזיהוי החדשה תחליף את העריכה שלכם בטקסט. להמשיך?');
      if (!keep) return;
    }
    var list = [];
    if (region) list = [region.page];
    else if (opts.scope === 'all') for (var i = 1; i <= info.pages; i++) list.push(i);
    else if (opts.scope === 'range') {
      var a = Math.max(1, Math.min(info.pages, parseInt(opts.from || $('ocFrom').value, 10) || 1));
      var b = Math.max(a, Math.min(info.pages, parseInt(opts.to || $('ocTo').value, 10) || a));
      for (var j = a; j <= b; j++) list.push(j);
    } else list = [Math.max(1, Math.min(info.pages, opts.page || info.page || 1))];
    var reading = opts.mode !== 'extract';
    if (opts.mode === 'extract' && info.kind !== 'pdf') {
      toast(t('לתמונה אין טקסט מוטבע — משתמשים בזיהוי טקסט'));
      opts.mode = 'ocr';
    }
    if (list.length > (opts.mode === 'hw' ? 10 : 40) && reading) {
      var go = await confirmHost('זיהוי מסמך ארוך', fmt('לזהות {} עמודים? זה ייקח זמן; אפשר לעצור בכל רגע, והעמודים שכבר זוהו יישארו.', [list.length]));
      if (!go) return;
    }

    var me = job = { cancelled: false, mode: opts.mode, key: info.key };
    // K13: a KolScribe model reads in the app; when it is gone, כתבן's own Hebrew.
    var ksUse = opts.mode === 'hw' ? hwKS : opts.mode === 'ocr' ? (opts.ks ? ksPick() : ksModel(settings.script)) : null;
    var ownScript = /^ks:/.test(settings.script) ? 'heb' : settings.script;
    var savedKS = 0;
    if (opts.mode === 'ocr' && /^ks:/.test(settings.script) && !ksUse && !opts.ks) toast(t('קול סופר אינה פועלת, ולכן הזיהוי נעשה במנוע של כתבן.'));
    me.ks = !!ksUse;
    renderRunButtons();
    if (window.Katvan && !region && document.body.dataset.tab !== 'docs') window.Katvan.select('ocr', false);
    var label = opts.mode === 'hw' ? t('מזהה כתב יד') : opts.mode === 'ocr' ? t('מזהה טקסט') : t('מחלץ טקסט');
    var empty = 0;
    try {
      for (var k = 0; k < list.length; k++) {
        if (me.cancelled) break;
        var n = list[k];
        var lab = list.length > 1 ? label + ' ' + fmt('עמוד {} ({} מתוך {})', [n, k + 1, list.length]) : label + ' ' + fmt('בעמוד {}', [n]);
        progress(k, list.length, 0, lab);
        if (opts.mode === 'extract') {
          var txt = await v.embeddedText(info.key, n);
          if (me.cancelled) break;
          if (!txt) empty++;
          R.pages[n] = { text: txt, source: 'text' };
        } else if (ksUse) {
          $('ocProgText').textContent = lab + ' · ' + t('נקרא בקול סופר…');
          var kc = await v.ocrCanvas(info.key, n, DPI[settings.quality] || 300, region && region.rect);
          if (me.cancelled) { kc.canvas.width = 0; break; }
          var kr = null;
          try {
            // A page of a document goes to one Library item; a marked region is its own.
            kr = region || info.pages < 2
              ? await ksRead(kc.canvas, ksUse, (info.name || '') + (info.pages > 1 ? ' · ' + fmt('עמוד {}', [n]) : ''))
              : await ksRead(kc.canvas, ksUse, info.name || '', { doc: docId(info.key), page: n, pages: info.pages });
          } catch (ke) {
            if (me.cancelled) { kc.canvas.width = 0; break; }
            if (ke.code === 'busy') { kc.canvas.width = 0; toast(t('קול סופר כבר מזהה תמונה אחרת. נסו שוב בעוד רגע.')); me.quiet = true; break; }
            if (!KS_FALLBACK[ke.code]) { kc.canvas.width = 0; throw ke; }
            // The app closed or lost the model: this page and the rest with כתבן's engine.
            toast(t('קול סופר אינה זמינה כעת. הזיהוי ממשיך במנוע של כתבן.'));
            ksUse = null;
            me.ks = false;
            refreshKS();
            if (opts.mode === 'hw' && !(await needHandwriting())) { kc.canvas.width = 0; me.quiet = true; break; }
            k--; kc.canvas.width = 0;
            continue;
          }
          if (me.cancelled) { kc.canvas.width = 0; break; }
          if (kr.saved) { savedKS++; if (!region && info.pages > 1) setDocItem(info.key, kr.saved); }
          var ktext = linesToText(kr.lines, settings.keepLines);
          if (!ktext) empty++;
          if (region) R.regions.push({ page: n, text: ktext });
          else {
            R.pages[n] = {
              text: ktext, source: 'ocr', engine: 'kolscribe', dpi: kc.dpi, w: kc.canvas.width, h: kc.canvas.height,
              words: kr.lines.reduce(function (all, l) { return all.concat(l.words); }, []), lines: lineInfo(kr.lines),
              suspect: kr.suspect || null,
              // I63: who the second reader was ('' = none could), what the quotations were checked against,
              // and the view's turn when the page was read (the marks on the page picture follow it).
              secondModel: kr.secondModel, quoteTexts: kr.quoteTexts, rot: info.rotation || 0,
            };
          }
          kc.canvas.width = 0; kc.canvas.height = 0;
        } else if (opts.mode === 'hw') {
          $('ocProgText').textContent = t('טוען את מנוע כתב היד…');
          var hc = await v.ocrCanvas(info.key, n, DPI[settings.quality] || 300, region && region.rect);
          if (me.cancelled) { hc.canvas.width = 0; break; }
          var hr = await HW().recognize(hc.canvas, function () { return M().bytes('mishkefet'); }, {
            cancelled: function () { return me.cancelled; },
            onProgress: function (f) { if (!me.cancelled) progress(k, list.length, f, lab); },
          });
          if (me.cancelled) { hc.canvas.width = 0; break; }
          var htext = hr.lines.map(function (l) { return l.text; }).join('\n');
          if (!htext) empty++;
          if (region) R.regions.push({ page: n, text: htext });
          else {
            R.pages[n] = {
              text: htext, source: 'ocr', engine: 'hw', dpi: hc.dpi, w: hc.canvas.width, h: hc.canvas.height,
              words: hr.lines.map(function (l, i) { return { text: l.text, bbox: l.bbox, ln: i }; }), lines: lineInfo(hr.lines),
            };
          }
          hc.canvas.width = 0; hc.canvas.height = 0;
        } else {
          var psm = settings.columns ? '3' : '6';
          engine.onLog = function (m) {
            if (me.cancelled) return;
            if (m.status === 'recognizing text') progress(k, list.length, m.progress || 0, lab);
            else if (/loading|initializ/.test(m.status || '')) $('ocProgText').textContent = t('טוען את מנוע הזיהוי…');
          };
          var w = await getWorker(ownScript, psm);
          if (me.cancelled) break;
          var pc = await v.ocrCanvas(info.key, n, DPI[settings.quality] || 300, region && region.rect);
          if (me.cancelled) { pc.canvas.width = 0; break; }
          var res = await w.recognize(pc.canvas, {}, { text: true, blocks: true });
          var lines = linesOf(res.data);
          var text = linesToText(lines, settings.keepLines);
          if (!text) empty++;
          if (region) {
            R.regions.push({ page: n, text: text });
          } else {
            R.pages[n] = {
              text: text, source: 'ocr', dpi: pc.dpi, w: pc.canvas.width, h: pc.canvas.height,
              words: lines.reduce(function (all, l) { return all.concat(l.words); }, []), lines: lineInfo(lines),
            };
          }
          pc.canvas.width = 0; pc.canvas.height = 0;
        }
        progress(k + 1, list.length, 0, lab);
        showText();
        renderPanel();
      }
    } catch (e) {
      if (!me.cancelled) {
        if (opts.mode === 'hw' && !ksUse) {
          var bad = /bad_model|bad_runtime/.test(String(e && e.message));
          toast(bad ? t('קובץ מודל כתב היד אינו תקין. הסירו אותו והורידו שוב.') : t('זיהוי כתב היד נכשל.'));
          if (HW()) HW().stop();
        } else if (e && e.code === 'timeout') toast(t('הזיהוי בקול סופר לקח יותר מדי זמן ונעצר. נסו איכות רגילה או אזור קטן יותר.'));
        else if (e && e.code === 'too_large') toast(t('העמוד גדול מדי לשליחה לקול סופר. בחרו איכות נמוכה יותר.'));
        else if (ksUse) toast(t('הזיהוי בקול סופר נכשל.'));
        else toast(opts.mode === 'ocr' ? t('הזיהוי נכשל. נסו ״בדיקת המנוע״ בהגדרות הזיהוי.') : t('חילוץ הטקסט נכשל'));
        if (opts.mode === 'ocr' && !ksUse) stopEngine();
      }
    }
    if (job === me) job = null;
    endProgress();
    renderPanel();
    if (me.quiet) { /* already said */ }
    else if (me.cancelled) toast(t('הזיהוי בוטל. העמודים שכבר הסתיימו נשמרו.'));
    else if (savedKS) toast(savedKS === 1 ? t('נשמר גם בספרייה של קול סופר') : fmt('{} עמודים נשמרו גם בספרייה של קול סופר', [savedKS]));
    else if (opts.mode === 'extract' && empty === list.length) toast(t('אין בעמוד טקסט מוטבע. נסו ״זיהוי טקסט״.'));
    else if (empty === list.length) toast(t('לא זוהה טקסט'));
  }
  function cancel(silent) {
    if (!job) return;
    job.cancelled = true;
    // Tesseract cannot stop mid-page; ending the worker is the cancel.
    if (job.ks) ksCancel();
    else if (job.mode === 'ocr') stopEngine();
    job = null;
    if (!silent) endProgress();
  }

  // ------------------------------------------------------------------ OCR tab UI
  function renderDoc() {
    var v = V(), info = v && v.current();
    var name = $('ocDocName'), meta = $('ocDocInfo');
    if (!info || !info.pages || info.error) {
      name.textContent = t('אין מסמך פתוח');
      meta.textContent = t('פתחו PDF או תמונה בלשונית ״מסמכים״, ואז חזרו לכאן.');
    } else {
      name.textContent = info.name;
      meta.textContent = info.kind === 'image' ? t('תמונה') : fmt('{} עמודים · העמוד הנוכחי {}', [info.pages, info.page]);
      $('ocFrom').max = $('ocTo').max = info.pages;
      if (!$('ocFrom').value) $('ocFrom').value = 1;
      if (!$('ocTo').value) $('ocTo').value = info.pages;
    }
    $('ocRun').disabled = !info || !info.pages || !!info.error;
  }
  function renderSettings() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-oset]'), function (el) {
      var k = el.dataset.oset;
      if (el.classList.contains('kv-switch')) el.setAttribute('aria-checked', settings[k] ? 'true' : 'false');
      else if (el.tagName === 'SELECT') el.value = settings[k];
      else if (el.classList.contains('kv-seg-btn')) el.setAttribute('aria-checked', el.dataset.value === settings[k] ? 'true' : 'false');
    });
    $('ocRange').hidden = settings.scope !== 'range';
    var ext = settings.mode === 'extract';
    $('ocScriptRow').hidden = ext || settings.mode === 'hw';
    $('ocHwRow').hidden = settings.mode !== 'hw';
    var ksRow = $('ocKsRow');
    if (ksRow) {
      ksRow.hidden = ext || settings.mode === 'hw' || !ksModel(settings.script);
      var ks = ksModel(settings.script);
      $('ocKsNote').textContent = !ks ? '' : KS.ready ? t('העמוד נשלח לקול סופר שבמחשב ונקרא שם. בלי אינטרנט.') : t('קול סופר עדיין עולה; נסו בעוד רגע.');
    }
    // I60: KolScribe's reading options (page layout, Text switch, suspicious words).
    var used = ksAvailable() ? ksInUse() : null;
    var optsBox = $('ocKsOpts');
    if (optsBox) {
      optsBox.hidden = !used || !ksOpts();
      $('ocKsLayoutRow').hidden = !used || used.group === 'handwriting';
      $('ocKsStudyRow').hidden = !ksStudyModel(used);
      $('ocKsOld').hidden = !used || ksOpts();
      // I63: the second reader and the quotation check.
      var canSec = !!used && ksHas('ocr-second');
      $('ocKsSecondRow').hidden = !canSec;
      if (canSec) fillSecond(used);
      $('ocKsQuotesRow').hidden = !used || !ksHas('ocr-quotes') || !ksHebrew(used);
      $('ocKsOld2').hidden = !used || !ksOpts() || (ksHas('ocr-second') && ksHas('ocr-quotes'));
    }
    $('ocQualityRow').hidden = ext;
    $('ocRunLabel').textContent = t(ext ? 'חילוץ הטקסט' : settings.mode === 'hw' ? 'זיהוי כתב היד' : 'התחלת הזיהוי');
    renderHw();
  }
  // I63: "no second reader", "KolScribe picks", and KolScribe's other models of the same letters.
  function fillSecond(used) {
    var sel = $('ocKsSecond');
    var want = [['', 'בלי קורא שני'], ['auto', 'קול סופר בוחרת']].concat(ksSecondChoices(used).map(function (m) { return [m.id, ksLabel(m)]; }));
    var sig = want.map(function (w) { return w[0]; }).join('|');
    if (sel.dataset.sig !== sig) {
      sel.textContent = '';
      want.forEach(function (w, i) {
        var op = document.createElement('option');
        op.value = w[0]; op.textContent = w[1];
        if (i > 1) op.className = 'no-translate';
        sel.appendChild(op);
      });
      sel.dataset.sig = sig;
    }
    sel.value = settings.ksSecond ? ksSecondFor(used) || '' : '';
  }
  function renderScripts() {
    var sel = $('ocScript');
    sel.textContent = '';
    BUILTIN.concat(downloaded(), custom.map(function (c) { return { code: c.code, label: c.label }; })).forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.code; op.textContent = t(o.label);
      sel.appendChild(op);
    });
    if (KS.models.length) {
      var grp = document.createElement('optgroup');
      grp.label = t('המודלים של קול סופר');
      KS.models.forEach(function (m) {
        var op = document.createElement('option');
        op.value = 'ks:' + m.id; op.textContent = ksLabel(m);
        op.className = 'no-translate';
        grp.appendChild(op);
      });
      sel.appendChild(grp);
    }
    if (!BUILTIN.concat(downloaded(), custom).some(function (o) { return o.code === settings.script; }) && !/^ks:/.test(settings.script)) {
      // a downloaded model that is not loaded yet keeps its place; anything else falls back
      if (!/^m:/.test(settings.script) || (M() && M().ready && M().ready())) settings.script = 'heb';
    }
    // A KolScribe model while the app is closed: כתבן's Hebrew shows (and reads), the choice comes back with the app.
    sel.value = scriptInUse();
    var list = $('ocModels');
    list.textContent = '';
    custom.forEach(function (c) {
      var row = document.createElement('div');
      row.className = 'oc-model';
      var s = document.createElement('span');
      s.textContent = c.label;
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'kv-btn kv-btn-text'; del.textContent = t('הסרה');
      del.addEventListener('click', async function () {
        if (!(await confirmHost('הסרת מודל', fmt('להסיר את המודל ״{}״ מכתבן?', [c.label])))) return;
        await idbDo('readwrite', function (st) { return st.delete(c.code); });
        custom = custom.filter(function (x) { return x !== c; });
        if (engine.key === c.code) stopEngine();
        renderScripts();
      });
      row.appendChild(s); row.appendChild(del);
      list.appendChild(row);
    });
    list.hidden = !custom.length;
  }
  // Downloaded Tesseract models (models.js), in the script choice with no extra steps.
  function downloaded() {
    if (!M()) return [];
    return M().installed().filter(function (m) { return m.engine === 'tess'; }).map(function (m) { return { code: 'm:' + m.id, label: m.label }; });
  }
  function renderRunButtons() {
    $('ocCancel').hidden = !job;
    $('ocRun').hidden = !!job;
    if (!job) renderDoc();
  }
  function renderResult() {
    var has = !!currentText().trim();
    var cnt = pageNumbers().length + R.regions.length;
    $('ocCount').textContent = has ? (cnt === 1 ? t('עמוד אחד') : fmt('{} עמודים', [cnt])) : '';
    ['ocCopy', 'ocJoin', 'ocLib', 'ocClear', 'ocPrint', 'ocToExport'].forEach(function (id) { $(id).disabled = !has; });
    $('ocNikud').setAttribute('aria-pressed', nikudHidden ? 'true' : 'false');
    $('ocNikudNote').hidden = !nikudHidden;
    renderExport();
  }

  function bindSettings() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-oset]'), function (el) {
      var k = el.dataset.oset;
      if (el.classList.contains('kv-switch')) el.addEventListener('click', function () { settings[k] = !settings[k]; saveSettings(); renderSettings(); });
      else if (el.tagName === 'SELECT') el.addEventListener('change', function () { settings[k] = el.value; saveSettings(); renderSettings(); });
      else if (el.classList.contains('kv-seg-btn')) el.addEventListener('click', function () { settings[k] = el.dataset.value; saveSettings(); renderSettings(); });
    });
    // Arrow keys inside each segmented group.
    Array.prototype.forEach.call(document.querySelectorAll('#kvPanel-ocr .kv-seg'), function (g) {
      g.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var bs = Array.prototype.slice.call(g.querySelectorAll('.kv-seg-btn'));
        var i = bs.indexOf(document.activeElement);
        if (i < 0) return;
        e.preventDefault();
        var rtl = document.documentElement.dir !== 'ltr';
        var step = (e.key === 'ArrowLeft') === rtl ? 1 : -1;
        var nb = bs[(i + step + bs.length) % bs.length];
        nb.focus(); nb.click();
      });
    });
  }

  // Find in the recognised text.
  var hits = [], hitIdx = -1;
  function findAll() {
    var q = $('ocFind').value.trim().replace(NIKUD, '');
    hits = []; hitIdx = -1;
    var text = $('ocText').value;
    if (q) {
      // Match ignoring nikud: map positions of the stripped text back to the original.
      var map = [], plain = '';
      for (var i = 0; i < text.length; i++) { if (!NIKUD.test(text[i])) { map.push(i); plain += text[i]; } NIKUD.lastIndex = 0; }
      var from = 0, at;
      while ((at = plain.indexOf(q, from)) >= 0) {
        hits.push([map[at], map[at + q.length - 1] + 1]);
        from = at + Math.max(1, q.length);
      }
    }
    $('ocFindCount').textContent = q ? (hits.length ? '' : t('אין תוצאות')) : '';
    if (hits.length) step(1);
  }
  function step(dir) {
    if (!hits.length) return;
    hitIdx = (hitIdx + dir + hits.length) % hits.length;
    var h = hits[hitIdx], ta = $('ocText');
    $('ocFindCount').textContent = (hitIdx + 1) + '/' + hits.length;
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(h[0], h[1]);
    // Scroll the match into view: measure the lines before it.
    var before = ta.value.slice(0, h[0]).split('\n').length - 1;
    var lh = parseFloat(getComputedStyle(ta).lineHeight) || 20;
    ta.scrollTop = Math.max(0, before * lh - ta.clientHeight / 3);
  }

  function joinLines(s) {
    return s.split(/\n{2,}/).map(function (p) {
      if (/^— .* —$/m.test(p.split('\n')[0])) {
        var lines = p.split('\n');
        return lines[0] + '\n' + lines.slice(1).join(' ').replace(/\s+/g, ' ').trim();
      }
      return p.replace(/\s*\n\s*/g, ' ').trim();
    }).join('\n\n');
  }

  function printText() {
    var text = currentText().trim();
    if (!text) return;
    var box = $('kvPrint');
    box.textContent = '';
    var wrap = document.createElement('div');
    wrap.className = 'oc-print';
    var h = document.createElement('h1');
    h.textContent = R.name || t('כתבן');
    wrap.appendChild(h);
    text.split('\n').forEach(function (l) {
      var p = document.createElement('p');
      p.textContent = l || ' ';
      wrap.appendChild(p);
    });
    var f = document.createElement('p');
    f.className = 'oc-print-foot';
    f.textContent = t('נוצר בכתבן') + ' · ' + t(CREDIT) + ' · ' + t(RIGHTS) + ' · ' + LINKS.store + ' · ' + LINKS.github;
    wrap.appendChild(f);
    box.appendChild(wrap);
    document.body.classList.add('kv-printing-text');
    var done = false;
    (async function () {
      try { await call('ui.print', { jobName: R.name || 'כתבן' }); done = true; } catch (e) { /* older Otzaria or a plain browser */ }
      if (!done) window.print();
      setTimeout(function () { box.textContent = ''; document.body.classList.remove('kv-printing-text'); }, 1000);
    })();
  }

  // ------------------------------------------------------------------ custom models and engine check
  async function addModel(file) {
    if (!file) return;
    if (!/\.traineddata(\.gz)?$/i.test(file.name)) { toast(t('בחרו קובץ ‎.traineddata')); return; }
    var label = file.name.replace(/\.traineddata(\.gz)?$/i, '');
    var code = 'kv_' + label.toLowerCase().replace(/[^a-z0-9_]+/g, '_').slice(0, 30) || 'kv_model';
    var data = await file.arrayBuffer();
    var rec = { code: code, label: label, data: data, added: Date.now() };
    custom = custom.filter(function (c) { return c.code !== code; }).concat([rec]);
    var ok = await idbDo('readwrite', function (st) { return st.put(rec); });
    if (engine.key === code) stopEngine();
    settings.script = code;
    saveSettings();
    renderScripts();
    renderSettings();
    toast(ok === null ? fmt('המודל ״{}״ נוסף לשימוש עד סגירת כתבן', [label]) : fmt('המודל ״{}״ נוסף', [label]));
  }
  async function checkEngine() {
    var out = $('ocCheckOut');
    out.hidden = false;
    out.textContent = t('בודק…');
    var lines = [];
    var simd = false;
    try {
      simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    } catch (e) { /* no WebAssembly */ }
    lines.push(fmt('WebAssembly SIMD: {}', [simd ? t('נתמך') : t('לא נתמך')]));
    lines.push(fmt('Worker: {}', [typeof Worker === 'function' ? t('נתמך') : t('לא נתמך')]));
    try {
      var c = document.createElement('canvas');
      c.width = 900; c.height = 220;
      var x = c.getContext('2d');
      x.fillStyle = 'white'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = 'black'; x.font = '72px "David", "Times New Roman", serif';
      x.direction = 'rtl'; x.textAlign = 'right';
      x.fillText('בראשית ברא אלהים', 860, 140);
      var t0 = performance.now();
      var w = await getWorker('heb', '6');
      var res = await w.recognize(c, {}, { text: true });
      var ms = Math.round(performance.now() - t0);
      var got = String(res.data.text || '').trim();
      lines.push(fmt('זיהוי לדוגמה: ״{}״ ({} אלפיות שנייה)', [got || '—', ms]));
      lines.push(/בר/.test(got) ? t('המנוע תקין.') : t('המנוע פועל, אבל הזיהוי לדוגמה לא הצליח.'));
    } catch (e) {
      lines.push(fmt('המנוע לא נטען: {}', [e && e.message ? e.message : String(e)]));
      stopEngine();
    }
    out.textContent = lines.join('\n');
  }

  // ------------------------------------------------------------------ export tab
  function docTitle() { return R.name ? R.name.replace(/\.[a-z0-9]{2,4}$/i, '') : t('טקסט מכתבן'); }
  function footer() {
    return { note: t('נוצר בכתבן') + ' · ' + t(CREDIT) + ' · ' + t(RIGHTS), links: [{ label: t('כתבן בחנות התוספים של אוצריא'), url: LINKS.store }, { label: t('כתבן בגיטהאב'), url: LINKS.github }] };
  }
  function renderExport() {
    var has = !!currentText().trim();
    var ocrPages = pageNumbers().filter(function (n) { return R.pages[n].source === 'ocr'; });
    $('exInfo').textContent = has
      ? (R.name || t('הטקסט')) + ' · ' + (pageNumbers().length + R.regions.length === 1 ? t('עמוד אחד עם טקסט') : fmt('{} עמודים עם טקסט', [pageNumbers().length + R.regions.length]))
      : t('עדיין אין טקסט לייצוא. חלצו או זהו טקסט בלשונית ״זיהוי טקסט״.');
    $('exDocx').disabled = $('exTxt').disabled = $('exPrint').disabled = !has;
    $('exPdf').disabled = !ocrPages.length;
    $('exPdfNote').textContent = ocrPages.length
      ? (ocrPages.length === 1 ? t('עמוד אחד שזוהה ייכנס ל-PDF.') : fmt('{} עמודים שזוהו ייכנסו ל-PDF.', [ocrPages.length]))
      : t('ה-PDF עם טקסט לחיפוש נבנה מעמודים שעברו זיהוי טקסט (OCR).');
  }
  async function exportTxt() {
    var text = currentText().trim();
    if (!text) return;
    var f = footer();
    var body = docTitle() + '\n\n' + text + '\n\n' + f.note + '\n' + f.links.map(function (l) { return l.label + ': ' + l.url; }).join('\n') + '\n';
    try { await saveFile(new Blob(['﻿' + body.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }), docTitle(), 'txt', 'שמירת הטקסט'); }
    catch (e) { toast(t('השמירה נכשלה')); }
  }
  function sectionsFromText(text) {
    var out = [], cur = { heading: '', text: '' };
    text.split('\n').forEach(function (line) {
      var m = /^— (.*) —$/.exec(line);
      if (m) { if (cur.heading || cur.text.trim()) out.push(cur); cur = { heading: m[1], text: '' }; }
      else cur.text += (cur.text ? '\n' : '') + line;
    });
    if (cur.heading || cur.text.trim()) out.push(cur);
    out.forEach(function (s) { s.text = s.text.replace(/^\n+|\n+$/g, ''); });
    return out;
  }
  async function exportDocx() {
    var text = currentText().trim();
    if (!text) return;
    try {
      var blob = F().docx({ title: docTitle(), sections: sectionsFromText(text), footer: footer(), creator: 'כתבן' });
      await saveFile(new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), docTitle(), 'docx', 'שמירה כקובץ Word');
    } catch (e) { toast(t('השמירה נכשלה')); }
  }
  function canvasJpeg(c) {
    return new Promise(function (resolve) { c.toBlob(resolve, 'image/jpeg', 0.82); })
      .then(function (b) { return b.arrayBuffer(); }).then(function (a) { return new Uint8Array(a); });
  }
  // A last page with the rights note and clickable links (drawn, so Hebrew needs no font file).
  async function aboutPage() {
    var dpi = 150, w = Math.round(8.27 * dpi), h = Math.round(2.4 * dpi);
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.fillStyle = 'white'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#222'; x.direction = 'rtl'; x.textAlign = 'right';
    x.font = 'bold 34px "David", "Segoe UI", sans-serif';
    var f = footer();
    x.fillText(docTitle(), w - 60, 70);
    x.font = '26px "David", "Segoe UI", sans-serif';
    x.fillText(f.note, w - 60, 120);
    var links = [], y = 175;
    f.links.forEach(function (l) {
      x.fillStyle = '#222'; x.direction = 'rtl'; x.textAlign = 'right';
      x.fillText(l.label + ':', w - 60, y);
      var lw = x.measureText(l.label + ':').width;
      x.direction = 'ltr'; x.textAlign = 'right'; x.fillStyle = '#0B57D0';
      var ux = w - 60 - lw - 16;
      x.fillText(l.url, ux, y);
      var uw = x.measureText(l.url).width;
      links.push({ url: l.url, bbox: [ux - uw, y - 28, ux, y + 8] });
      y += 50;
    });
    var jpeg = await canvasJpeg(c);
    c.width = 0;
    // The note word by word, so text extraction keeps the word order.
    x.direction = 'rtl'; x.font = '26px "David", "Segoe UI", sans-serif';
    var words = [], right = w - 60, space = x.measureText(' ').width;
    f.note.split(/\s+/).forEach(function (wd) {
      var ww = x.measureText(wd).width;
      words.push({ text: wd, bbox: [right - ww, 96, right, 128] });
      right -= ww + space;
    });
    words = words.concat(links.map(function (l) { return { text: l.url, bbox: l.bbox }; }));
    return { jpeg: jpeg, w: w, h: h, dpi: dpi, links: links, words: words };
  }
  async function exportPdf() {
    var nums = pageNumbers().filter(function (n) { return R.pages[n].source === 'ocr'; });
    if (!nums.length) return;
    var v = V();
    if (!v.info(R.key)) { toast(t('המסמך נסגר. פתחו אותו שוב כדי לבנות PDF.')); return; }
    var pages = [];
    try {
      for (var i = 0; i < nums.length; i++) {
        var p = R.pages[nums[i]];
        toast(fmt('מכין את ה-PDF… עמוד {} מתוך {}', [i + 1, nums.length]));
        var pc = await v.ocrCanvas(R.key, nums[i], p.dpi);
        // The page is redrawn at the size it was recognised at, so the word boxes line up.
        var sx = pc.canvas.width / p.w, sy = pc.canvas.height / p.h;
        var words = Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01 ? p.words : p.words.map(function (w) {
          return { text: w.text, bbox: [w.bbox[0] * sx, w.bbox[1] * sy, w.bbox[2] * sx, w.bbox[3] * sy], ln: w.ln };
        });
        // I07: line after line, each from left to right, so copied Hebrew keeps its spaces.
        words = F().lineOrder(words);
        pages.push({ jpeg: await canvasJpeg(pc.canvas), w: pc.canvas.width, h: pc.canvas.height, dpi: pc.dpi, words: words });
        pc.canvas.width = 0;
      }
      pages.push(await aboutPage());
      var blob = F().searchablePdf(pages, { title: docTitle(), note: footer().note, creator: 'Katvan' });
      await saveFile(blob, docTitle() + ' - ' + t('טקסט לחיפוש'), 'pdf', 'שמירת PDF עם טקסט לחיפוש');
    } catch (e) { toast(t('בניית ה-PDF נכשלה')); }
  }

  // ------------------------------------------------------------------ the viewer's text panel
  function renderPanel() {
    syncMarks();
    var box = $('vwTextPanel');
    if (!box || box.hidden) return;
    var v = V(), info = v && v.current();
    box.textContent = '';
    var h = document.createElement('h2');
    h.textContent = info && info.pages ? fmt('טקסט · עמוד {}', [info.page]) : t('טקסט');
    box.appendChild(h);
    if (!info || !info.pages || info.error) {
      var p0 = document.createElement('p');
      p0.className = 'kv-small';
      p0.textContent = t('פתחו מסמך כדי לחלץ או לזהות את הטקסט שלו.');
      box.appendChild(p0);
      return;
    }
    var acts = document.createElement('div');
    acts.className = 'oc-panel-acts';
    function btn(label, fn, filled) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'kv-btn ' + (filled ? 'kv-btn-filled' : 'kv-btn-tonal');
      b.textContent = t(label);
      b.addEventListener('click', fn);
      acts.appendChild(b);
      return b;
    }
    var busy = !!job;
    if (info.kind === 'pdf') btn('חילוץ', function () { run({ mode: 'extract', scope: 'page', page: info.page }); }).disabled = busy;
    btn('זיהוי', function () { run({ mode: 'ocr', scope: 'page', page: info.page }); }, true).disabled = busy;
    btn('אזור', function () { run({ mode: 'ocr', scope: 'region' }); }).disabled = busy;
    if (ksAvailable()) {
      var kb = btn('בקול סופר', function () { run({ mode: 'ocr', scope: 'page', page: info.page, ks: true }); });
      kb.disabled = busy;
      kb.title = t('קריאה מחדש של העמוד בקול סופר');
      kb.dataset.part = 'ks-again';
    }
    box.appendChild(acts);
    var p = R.key === info.key ? R.pages[info.page] : null;
    var lowLines = 0, tint = null;
    var pre = document.createElement('div');
    pre.className = 'oc-panel-text no-translate';
    pre.tabIndex = 0;
    if (busy) pre.textContent = t('עובד…');
    else if (p && p.lines && p.lines.length && (p.lines.some(function (l) { return l.conf !== null; }) || (p.suspect && p.suspect.length))) {
      tint = tintLines(pre, p.lines, p.suspect);
      lowLines = tint.lines;
    }
    else if (p) pre.textContent = (nikudHidden ? (p.text || '').replace(NIKUD, '') : p.text) || t('(לא נמצא טקסט בעמוד)');
    else { pre.classList.add('empty'); pre.textContent = t('עדיין אין טקסט לעמוד הזה. ״חילוץ״ לוקח את הטקסט שכבר יש ב-PDF; ״זיהוי״ קורא את הדף כמו סורק.'); }
    box.appendChild(pre);
    if (tint && tint.words) {
      var lw = document.createElement('p');
      lw.className = 'kv-small oc-low-legend';
      lw.textContent = tint.words === 1 ? t('מילה אחת מסומנת: הזיהוי שלה פחות בטוח. כדאי לבדוק אותה מול הדף.') : fmt('{} מילים מסומנות: הזיהוי שלהן פחות בטוח. כדאי לבדוק אותן מול הדף.', [tint.words]);
      box.appendChild(lw);
    } else if (lowLines) {
      var lg = document.createElement('p');
      lg.className = 'kv-small oc-low-legend';
      lg.textContent = lowLines === 1 ? t('שורה אחת מסומנת: הזיהוי שלה פחות בטוח. כדאי לבדוק אותה מול הדף.') : fmt('{} שורות מסומנות: הזיהוי שלהן פחות בטוח. כדאי לבדוק אותן מול הדף.', [lowLines]);
      box.appendChild(lg);
    }
    if (!busy && p && p.suspect && p.suspect.length) box.appendChild(suspectList(info.page, p));
    if (!busy && p) { var cn = checksNote(p); if (cn) box.appendChild(cn); }
    if (p && p.text) {
      var more = document.createElement('div');
      more.className = 'oc-panel-acts';
      box.appendChild(more);
      acts = more;
      btn('העתקה', function () { copy(p.text); });
      btn('בלשונית הזיהוי', function () { if (window.Katvan) window.Katvan.select('ocr', true); });
    }
    // I19: the pages of this document already filed in KolScribe's Library.
    if (ksOn() && info.pages > 1 && docItem(info.key)) {
      var lk = document.createElement('button');
      lk.type = 'button';
      lk.className = 'kv-link oc-ks-open';
      lk.dataset.part = 'ks-open';
      lk.textContent = t('העמודים שנקראו בקול סופר');
      lk.title = t('פתיחת המסמך בספרייה של קול סופר');
      lk.addEventListener('click', function () { openInKS(info.key); });
      box.appendChild(lk);
    }
  }

  // I07: the page's lines, one per row, the low-confidence ones tinted.
  // I60: word by word when the words have their own confidence (wc), and the
  // suspicious words KolScribe found underlined (sus: [{line, i, tok, reasons, alts}]).
  // Returns {lines, words}: how many lines and words are tinted.
  var SUS_WHY = { lookalike: 'אותיות דומות', low: 'הזיהוי לא בטוח', learned: 'תיקנתם אותה בעבר',
    // I63
    reader: 'הקורא השני קרא אחרת', quote: 'ציטוט מהתנ״ך', citation: 'ציטוט מהגמרא או מהמשנה' };
  // With the second reader's word at hand, "read it differently" becomes "The second reader read: X".
  function susWhy(x) { return x.reasons.filter(function (r) { return !(r === 'reader' && x.second); }).map(function (r) { return t(SUS_WHY[r] || r); }).join(' · '); }
  function susTitle(x) {
    var s = susWhy(x);
    if (x.second) s += (s ? ' · ' : '') + fmt('הקורא השני קרא: {}', [x.second]);
    if (x.ref) s += ' · ' + x.ref;
    return s + (x.alts.length ? ' — ' + fmt('אולי: {}', [x.alts.join(' / ')]) : '');
  }
  function tintLines(pre, lines, sus) {
    var low = 0, lowWords = 0;
    var susAt = {};
    (sus || []).forEach(function (x) { susAt[x.line + ':' + x.i] = x; });
    pre.classList.add('oc-lines');
    lines.forEach(function (l, i) {
      var d = document.createElement('div');
      d.className = 'oc-line' + (l.para && i ? ' oc-para' : '');
      var toks = String(l.text).split(/\s+/).filter(Boolean);
      var hasSus = toks.some(function (x, k) { return susAt[i + ':' + k]; });
      if (l.wc || hasSus) {
        toks.forEach(function (tok, k) {
          if (k) d.appendChild(document.createTextNode(' '));
          var sp = document.createElement('span');
          sp.dataset.w = i + ':' + k;
          if (flashOn(i + ':' + k)) sp.classList.add('oc-flash');
          sp.textContent = nikudHidden ? tok.replace(NIKUD, '') : tok;
          var c = l.wc ? l.wc[k] : null;
          if (c !== null && c !== undefined && c < LOW) { sp.className = 'oc-low-word'; sp.title = fmt('ביטחון בזיהוי: {}%', [Math.round(c * 100)]); lowWords++; }
          var sx = susAt[i + ':' + k];
          if (sx) {
            sp.classList.add('oc-sus');
            sp.title = susTitle(sx);
          }
          d.appendChild(sp);
        });
      } else d.textContent = nikudHidden ? String(l.text).replace(NIKUD, '') : l.text;
      if (!l.wc && l.conf !== null && l.conf < LOW) {
        d.classList.add('oc-low');
        d.title = fmt('ביטחון בזיהוי: {}%', [Math.round(l.conf * 100)]);
        low++;
      }
      pre.appendChild(d);
    });
    return { lines: low, words: lowWords };
  }

  // I60: the suspicious words KolScribe found on this page, each with its
  // suggestions; a click puts the suggestion in the text (nothing changes
  // without a click).
  function suspectList(n, p) {
    var wrap = document.createElement('div');
    wrap.className = 'oc-sus-list';
    wrap.dataset.part = 'suspect';
    var hd = document.createElement('p');
    hd.className = 'kv-small oc-sus-head';
    hd.textContent = p.suspect.length === 1 ? t('מילה אחת חשודה: כדאי לבדוק אותה מול הדף.') : fmt('{} מילים חשודות: כדאי לבדוק אותן מול הדף.', [p.suspect.length]);
    wrap.appendChild(hd);
    p.suspect.slice(0, 40).forEach(function (x) {
      var row = document.createElement('div');
      row.className = 'oc-sus-row';
      row.dataset.w = x.line + ':' + x.i;
      if (flashOn(row.dataset.w)) row.classList.add('oc-flash');
      // I63: the line, the first reading, and what the second reader or the quotation says.
      var ln = document.createElement('span');
      ln.className = 'oc-sus-line';
      ln.textContent = fmt('שורה {}', [x.line + 1]);
      var w = document.createElement('b');
      w.className = 'no-translate';
      w.textContent = x.tok;
      var why = document.createElement('span');
      why.className = 'oc-sus-why';
      var wt = susWhy(x);
      why.appendChild(document.createTextNode(wt));
      if (x.second) {
        why.appendChild(document.createTextNode((wt ? ' · ' : '') + t('הקורא השני קרא:') + ' '));
        var sw = document.createElement('bdi');
        sw.className = 'no-translate oc-sus-second';
        sw.textContent = x.second;
        why.appendChild(sw);
      }
      if (x.ref) {
        why.appendChild(document.createTextNode(' · '));
        var rf = document.createElement('bdi');
        rf.className = 'no-translate oc-sus-ref';
        rf.textContent = x.ref;
        why.appendChild(rf);
      }
      row.appendChild(ln); row.appendChild(w); row.appendChild(why);
      x.alts.forEach(function (a) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'kv-btn kv-btn-tonal oc-sus-alt no-translate';
        b.textContent = a;
        b.title = fmt('להשתמש ב״{}״', [a]);
        b.addEventListener('click', function () { useSuspect(n, x, a); });
        row.appendChild(b);
      });
      wrap.appendChild(row);
    });
    if (p.suspect.length > 40) {
      var more = document.createElement('p');
      more.className = 'kv-small';
      more.textContent = fmt('ועוד {} — אפשר לבדוק אותן בספרייה של קול סופר (״חיפוש מילים חשודות״).', [p.suspect.length - 40]);
      wrap.appendChild(more);
    }
    return wrap;
  }
  // I63: what the second reader and the quotation check did on this page.
  function checksNote(p) {
    var parts = [];
    var sus = p.suspect || [];
    var has = function (r) { return sus.some(function (x) { return x.reasons.indexOf(r) >= 0; }); };
    if (typeof p.secondModel === 'string') {
      if (!p.secondModel) parts.push(t('אין בקול סופר מודל שני לאותיות האלה, ולכן לא הייתה השוואה עם קורא שני.'));
      else {
        var m = KS.models.filter(function (x) { return x.id === p.secondModel; })[0];
        var name = m ? ksLabel(m) : p.secondModel;
        parts.push(has('reader') ? fmt('הקורא השני: {}.', [name]) : fmt('הקורא השני ({}) קרא את העמוד באותו אופן.', [name]));
      }
    }
    if (Array.isArray(p.quoteTexts) && p.quoteTexts.length) {
      var names = p.quoteTexts.map(function (x) { return t(QUOTE_TEXTS[x]); }).join(', ');
      parts.push(has('quote') || has('citation') ? fmt('הציטוטים נבדקו מול {}.', [names]) : fmt('לא נמצאו ציטוטים שנבדלים מהנוסח ({}).', [names]));
    }
    if (!parts.length) return null;
    var el = document.createElement('p');
    el.className = 'kv-small oc-checks';
    el.dataset.part = 'checks';
    el.textContent = parts.join(' ');
    return el;
  }
  // I63: the suspicious words also marked on the page picture (from the word
  // boxes of KolScribe's answer); only for whole pages read in the view's
  // current turn. A mark's click jumps to the word in the text panel.
  var marksSig = '', marksKey = '';
  function syncMarks() {
    var v = V();
    if (!v || !v.marks) return;
    var pages = {};
    pageNumbers().forEach(function (n) {
      var p = R.pages[n];
      if (!p || !p.suspect || !p.suspect.length || !p.w || !p.h) return;
      var list = [];
      p.suspect.forEach(function (x) {
        var lw = (p.words || []).filter(function (w) { return w.ln === x.line; });
        var toks = p.lines && p.lines[x.line] ? String(p.lines[x.line].text).split(/\s+/).filter(Boolean) : [];
        if (lw.length !== toks.length || !lw[x.i]) return; // no box of its own for this word
        var b = lw[x.i].bbox;
        list.push({ box: [b[0] / p.w, b[1] / p.h, b[2] / p.w, b[3] / p.h], line: x.line, i: x.i, title: x.tok + ' — ' + susTitle(x) });
      });
      if (list.length) pages[n] = { rot: p.rot || 0, marks: list };
    });
    var sig = R.key + '#' + JSON.stringify(pages);
    if (sig === marksSig) return;
    if (marksKey && marksKey !== R.key) v.marks(marksKey, {});
    marksSig = sig; marksKey = R.key;
    if (R.key) v.marks(R.key, pages);
  }
  // The word jumped to stays lit for a moment, also when the panel is drawn again meanwhile.
  var flash = { w: '', until: 0 };
  function flashOn(w) { return flash.w === w && Date.now() < flash.until; }
  function jumpToWord(d) {
    var v = V();
    if (!d || d.key !== R.key || !v) return;
    if (v.textPanel) v.textPanel(true);
    var cur = v.current();
    if (!cur || cur.page !== d.page) { if (v.goTo) v.goTo(d.key, d.page); }
    flash = { w: d.line + ':' + d.i, until: Date.now() + 1800 };
    renderPanel();
    var el = document.querySelector('#vwTextPanel .oc-panel-text [data-w="' + flash.w + '"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    setTimeout(function () {
      Array.prototype.forEach.call(document.querySelectorAll('#vwTextPanel .oc-flash'), function (x) { x.classList.remove('oc-flash'); });
    }, 1850);
  }
  // I66: a click (or the caret) on a word of the text panel lights its mark on the page picture.
  function lightFromPanel(target) {
    var v = V();
    if (!v || !v.lightMark) return;
    var el = target && target.nodeType === 3 ? target.parentElement : target;
    var sp = el && el.closest ? el.closest('#vwTextPanel .oc-panel-text [data-w]') : null;
    var cur = v.current();
    if (!cur || R.key !== cur.key) return;
    v.lightMark(cur.key, sp ? cur.page : 0, sp ? sp.dataset.w : null);
  }
  // The word with its punctuation kept: only its letters change.
  function swapWord(tok, alt) {
    return /[א-ת]/.test(tok) ? tok.replace(/[א-ת֑-ׇ]+/, alt) : alt;
  }
  function useSuspect(n, x, alt) {
    var p = R.pages[n];
    if (!p || !p.lines || !p.lines[x.line]) return;
    if (R.edited) { toast(t('הטקסט נערך ביד, לכן ההצעה לא הוחלה. תקנו את המילה בטקסט עצמו.')); return; }
    var line = p.lines[x.line];
    var toks = String(line.text).split(/\s+/).filter(Boolean);
    if (toks[x.i] !== x.tok) return;
    toks[x.i] = swapWord(x.tok, alt);
    line.text = toks.join(' ');
    if (line.wc) line.wc[x.i] = 1;
    var lw = (p.words || []).filter(function (w) { return w.ln === x.line; });
    if (lw.length === toks.length) lw[x.i].text = toks[x.i];
    else if (lw.length === 1) lw[0].text = line.text;
    p.text = linesToText(p.lines, settings.keepLines);
    p.suspect = p.suspect.filter(function (y) { return y !== x; });
    showText();
    renderPanel();
    toast(fmt('שונה ל״{}״', [toks[x.i]]));
  }

  // ------------------------------------------------------------------ wiring
  function renderHw() {
    var m = M(), has = !!(m && m.has('mishkefet'));
    var s = $('ocHwState');
    if (s && ksHandwriting()) { s.textContent = t('קול סופר פועלת: כתב היד נקרא בה, במשקפת שלה (עם רשימת המילים שלה). אין צורך להוריד את המודל כאן.'); return; }
    if (s) s.textContent = t(has ? 'המודל מותקן. כל שורה נקראת לבד; כתב ברור ושורות ישרות נקראים הכי טוב.' : 'המודל עוד לא במחשב: הוא יורד פעם אחת (כ-58MB) בזיהוי הראשון, או מהרשימה למטה.');
  }
  function boot() {
    bindSettings();
    renderScripts();
    renderSettings();
    renderDoc();
    renderResult();
    loadCustom();
    $('ocRun').addEventListener('click', function () { run({}); });
    $('ocCancel').addEventListener('click', function () { cancel(false); });
    $('ocOpenDocs').addEventListener('click', function () { if (window.Katvan) window.Katvan.select('docs', true); });
    $('ocText').addEventListener('input', function () { R.edited = true; fullText = this.value; renderResult(); });
    $('ocCopy').addEventListener('click', function () {
      var ta = $('ocText');
      var sel = ta.selectionEnd > ta.selectionStart ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : '';
      copy(sel || currentText());
    });
    $('ocJoin').addEventListener('click', function () {
      if (nikudHidden) { toast(t('הציגו את הניקוד כדי לערוך')); return; }
      var ta = $('ocText');
      ta.value = joinLines(ta.value);
      fullText = ta.value; R.edited = true;
      renderResult();
    });
    $('ocNikud').addEventListener('click', function () {
      var ta = $('ocText');
      if (!nikudHidden) { fullText = ta.value; ta.value = fullText.replace(NIKUD, ''); }
      else ta.value = fullText;
      nikudHidden = !nikudHidden;
      ta.readOnly = nikudHidden;
      renderResult();
      renderPanel();
    });
    $('ocLib').addEventListener('click', function () {
      var ta = $('ocText');
      var sel = ta.selectionEnd > ta.selectionStart ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : '';
      var q = (sel || ta.value.split('\n').filter(function (l) { return l.trim() && !/^— .* —$/.test(l); })[0] || '').trim().split(/\s+/).slice(0, sel ? 30 : 6).join(' ');
      if (window.__katvanDictation && q) window.__katvanDictation.search(q);
    });
    $('ocClear').addEventListener('click', async function () {
      if (!(await confirmHost('ניקוי הטקסט', 'למחוק את הטקסט שחולץ וזוהה? המסמך עצמו לא משתנה.'))) return;
      var info = R.key ? V().info(R.key) : null;
      resetResults(info);
      nikudHidden = false;
      showText();
      renderPanel();
    });
    $('ocPrint').addEventListener('click', printText);
    $('ocToExport').addEventListener('click', function () { if (window.Katvan) window.Katvan.select('export', true); });
    $('ocFind').addEventListener('input', findAll);
    $('ocFind').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); if (!hits.length) findAll(); else step(e.shiftKey ? -1 : 1); }
      else if (e.key === 'Escape') { this.value = ''; findAll(); }
    });
    $('ocFindNext').addEventListener('click', function () { step(1); });
    $('ocFindPrev').addEventListener('click', function () { step(-1); });
    $('ocAddModel').addEventListener('click', function () { $('ocModelFile').click(); });
    $('ocModelFile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; addModel(f).catch(function () { toast(t('לא ניתן להוסיף את הקובץ')); }); });
    $('ocModelsLink').addEventListener('click', function () { openUrl(LINKS.models); });
    $('ocCheck').addEventListener('click', function () { checkEngine(); });
    $('exTxt').addEventListener('click', exportTxt);
    $('exDocx').addEventListener('click', exportDocx);
    $('exPdf').addEventListener('click', exportPdf);
    $('exPrint').addEventListener('click', printText);
    $('vwTextBtn').addEventListener('click', function () { setTimeout(renderPanel, 0); });
    document.addEventListener('katvan:viewer', function () { renderDoc(); renderPanel(); });
    document.addEventListener('katvan:mark', function (e) { jumpToWord(e.detail); });
    var tp = $('vwTextPanel');
    if (tp) tp.addEventListener('click', function (e) { lightFromPanel(e.target); });
    document.addEventListener('selectionchange', function () {
      var sel = window.getSelection && window.getSelection();
      if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
      var n = sel.anchorNode, el = n && (n.nodeType === 3 ? n.parentElement : n);
      if (el && el.closest && el.closest('#vwTextPanel .oc-panel-text')) lightFromPanel(el);
    });
    document.addEventListener('katvan:kolscribe', function () { refreshKS().then(function () { renderPanel(); renderHw(); }); });
    refreshKS();
    document.addEventListener('katvan:models', function () {
      var before = settings.script;
      renderScripts();
      if (settings.script !== before) saveSettings();
      renderHw();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.KatvanOCR = {
    run: run,
    cancel: function () { cancel(false); },
    _lines: function (n) { return R.pages[n] ? JSON.parse(JSON.stringify(R.pages[n].lines || null)) : null; },
    _boxes: function () { return pageNumbers().reduce(function (a, n) { return a.concat((R.pages[n].words || []).map(function (w) { return w.bbox; })); }, []); },
    shown: function () { renderDoc(); renderResult(); },
    // I07: "Read again with KolScribe" is offered while the app is connected.
    ksAvailable: ksAvailable,
    _marks: function () { return marksSig; },
    _pdfWords: function (n) { var p = R.pages[n]; return p && F() && F().lineOrder ? F().lineOrder(p.words || []) : []; },
    _state: function () {
      return { key: R.key, pages: pageNumbers(), regions: R.regions.length, running: !!job, engine: engine.key, text: currentText(), ks: KS.models.map(function (m) { return m.id; }), script: settings.script, docIds: Object.assign({}, docIds), pageEngines: pageNumbers().map(function (n) { return R.pages[n].engine || R.pages[n].source; }), words: pageNumbers().reduce(function (s, n) { return s + ((R.pages[n].words || []).length); }, 0) };
    },
  };
})();
