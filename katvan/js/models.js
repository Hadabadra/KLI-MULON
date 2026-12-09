/* כתבן — OCR models to download: Hebrew Tesseract models, the Rashi model
 * (DictaRashi) and the handwriting model (משקפת, Mishkefet-v1).
 *
 * Downloads go through Otzaria (network.fetchFile: Otzaria fetches the file
 * into the plugin's private cache and hands back a local URL), are checked
 * against a pinned SHA-256 and kept in IndexedDB, so they work offline from
 * then on. Every URL is pinned to a commit and listed exactly in the
 * manifest's network.allowlist. In Otzaria's offline mode the download
 * buttons are hidden; "from the computer" (a file the user downloaded
 * elsewhere) always works. The same list is drawn in the זיהוי טקסט tab and
 * in Settings.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function t(s) { return window.__hltI18n ? window.__hltI18n.t(s) : s; }
  function fmt(s, a) { s = t(s); (a || []).forEach(function (v) { s = s.replace('{}', String(v)); }); return s; }

  var TB = 'https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/e12c65a915945e4c28e237a9b52bc4a8f39a0cec/';
  var CATALOG = [
    { id: 'heb_best', group: 'hebrew', engine: 'tess', label: 'עברית — מדויק', file: 'heb.traineddata',
      url: TB + 'heb.traineddata', size: 3704077, sha256: 'dbaa827aea6bc21215638447f17783a1004987c2d0bf5573d111fee397abdae5',
      source: 'Tesseract tessdata_best (float)', licence: 'Apache-2.0', page: 'https://github.com/tesseract-ocr/tessdata_best' },
    { id: 'heb_fast', group: 'hebrew', engine: 'tess', label: 'עברית — מהיר', file: 'heb.traineddata',
      url: 'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/87416418657359cb625c412a48b6e1d6d41c29bd/heb.traineddata',
      size: 961404, sha256: '11f9e43ab227f786352a50f75c94c2e9906f1baba86d93276da19da7ce0904db',
      source: 'Tesseract tessdata_fast', licence: 'Apache-2.0', page: 'https://github.com/tesseract-ocr/tessdata_fast' },
    { id: 'heb_std', group: 'hebrew', engine: 'tess', label: 'עברית — רגיל', file: 'heb.traineddata',
      url: 'https://raw.githubusercontent.com/tesseract-ocr/tessdata/ced78752cc61322fb554c280d13360b35b8684e4/heb.traineddata',
      size: 5413459, sha256: '7da6ea6b7a2620ec8e8b41de2967a13d429635a56657a0b30b622501a573d3e1',
      source: 'Tesseract tessdata', licence: 'Apache-2.0', page: 'https://github.com/tesseract-ocr/tessdata' },
    { id: 'hebrew_script', group: 'hebrew', engine: 'tess', label: 'כתב עברי (עברית, יידיש ולדינו)', file: 'Hebrew.traineddata',
      url: TB + 'script/Hebrew.traineddata', size: 12218204, sha256: '656090bce4c45eedef9e5f9adde04a42d7a146ba37d39d88936f34a88628bcc6',
      source: 'Tesseract tessdata_best, script/Hebrew', licence: 'Apache-2.0', page: 'https://github.com/tesseract-ocr/tessdata_best' },
    { id: 'dicta_rashi', group: 'rashi', engine: 'tess', label: 'כתב רש״י — DictaRashi', file: 'DictaRashi.traineddata',
      url: 'https://raw.githubusercontent.com/Dicta-Israel-Center-for-Text-Analysis/dicta_ocr/fc3b92ca07a8703b2726a63600afc71d8ba2525d/models/DictaRashi.traineddata',
      size: 3098387, sha256: '2ae365e2e434fe91ec71180a13fa29cb2922abd01c651870afe704397eba5e7a',
      source: 'דיקטה — המרכז הישראלי לניתוח טקסטים', licence: 'CC BY-NC 4.0', page: 'https://github.com/Dicta-Israel-Center-for-Text-Analysis/dicta_ocr' },
    { id: 'yid_best', group: 'yiddish', engine: 'tess', label: 'יידיש', file: 'yid.traineddata',
      url: TB + 'yid.traineddata', size: 3278995, sha256: '086ec92aea9c7016c74b503c3d24906381e7e57cc3f487f12e1784eb2530ba94',
      source: 'Tesseract tessdata_best', licence: 'Apache-2.0', page: 'https://github.com/tesseract-ocr/tessdata_best' },
    { id: 'mishkefet', group: 'handwriting', engine: 'hw', label: 'כתב יד — משקפת (Mishkefet-v1)', file: 'mishkefet-v1.bin',
      url: 'https://raw.githubusercontent.com/Hadabadra/pdf-viewer/7bdbe20c2c37503cc01bf1c68f60b50bf6dd8bf6/mishkefet-v1.bin',
      size: 57973487, sha256: '8b7355fe40bb300e7077c0009a01c55d1121f0cf1e7703729fe9b7c10f5a8dd0',
      source: 'איתי ענבר (Itai Inbar)', licence: 'CC BY-NC-SA 4.0', page: 'https://huggingface.co/itayinbar/Mishkefet-v1',
      packed: 'הקובץ כפי שמציע אותו צופה PDF+OCR של', packedBy: 'חד בדרא' },
  ];
  var GROUPS = [
    { id: 'hebrew', title: 'מודלים לעברית', note: 'מודלי Tesseract חינמיים לעברית. ״מדויק״ איטי יותר; ״כתב עברי״ קורא גם יידיש ולדינו.', all: 'הורדת כל מודלי העברית' },
    { id: 'rashi', title: 'כתב רש״י', note: 'DictaRashi של דיקטה, המודל המדויק ביותר לכתב רש״י (שגיאה בפחות מאות אחת מכל 100). חינם לשימוש שאינו מסחרי, עם קרדיט.', one: 'הורדת מודל רש״י' },
    { id: 'yiddish', title: 'יידיש', note: 'מודל היידיש של Tesseract. ״כתב עברי״ שבמודלי העברית קורא גם יידיש; המודל הזה מדויק יותר לספרים ביידיש.', one: 'הורדת מודל היידיש' },
    { id: 'handwriting', title: 'כתב יד', note: 'משקפת (Mishkefet-v1) של איתי ענבר: זיהוי כתב יד עברי, שורה אחר שורה. קובץ גדול (58MB), יורד פעם אחת.', one: 'הורדת מודל כתב היד' },
  ];
  var LIMIT = 100 * 1024 * 1024;

  // ------------------------------------------------------------------ storage
  var idb = null;
  function openIdb() {
    if (idb) return idb;
    idb = new Promise(function (resolve) {
      try {
        var r = indexedDB.open('katvan-models', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('files', { keyPath: 'id' }); };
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
        var tx = db.transaction('files', mode), req = fn(tx.objectStore('files'));
        tx.oncomplete = function () { resolve(req && req.result !== undefined ? req.result : true); };
        tx.onerror = tx.onabort = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }
  // Files kept for this session when IndexedDB refuses them.
  var memory = {};
  var installed = {}; // id → size
  // I07 "Update models": id → 'ok' | 'update' | 'own' (a file from the computer, not checked)
  var fresh = {};
  var isReady = false;
  async function loadInstalled() {
    var keys = await idbDo('readonly', function (st) { return st.getAllKeys(); });
    installed = {};
    (keys || []).forEach(function (k) { var m = byId(k); if (m) installed[k] = m.size; });
    Object.keys(memory).forEach(function (k) { installed[k] = memory[k].byteLength; });
    isReady = true;
    changed();
  }
  async function bytes(id) {
    if (memory[id]) return memory[id];
    var rec = await idbDo('readonly', function (st) { return st.get(id); });
    return rec && rec.data ? rec.data : null;
  }
  async function store(id, data, sha) {
    var ok = await idbDo('readwrite', function (st) { return st.put({ id: id, data: data, size: data.byteLength, added: Date.now(), sha256: sha || '' }); });
    if (ok === null) memory[id] = data; else delete memory[id];
    installed[id] = data.byteLength;
    return ok !== null;
  }
  async function remove(id) {
    delete memory[id];
    delete fresh[id];
    await idbDo('readwrite', function (st) { return st.delete(id); });
    delete installed[id];
    changed();
  }

  // ------------------------------------------------------------------ host
  function hasHost() { return !!(window.Otzaria && typeof window.Otzaria.call === 'function'); }
  async function call(name, args) {
    var r = await window.Otzaria.call(name, args || {});
    if (r && r.success === false) {
      var e = new Error((r.error && (r.error.message || r.error.code)) || 'failed');
      e.code = (r.error && r.error.code) || '';
      throw e;
    }
    return r && r.data !== undefined ? r.data : r;
  }
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }
  function offline() { return document.body.classList.contains('kv-offline'); }

  // ------------------------------------------------------------------ checks
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  async function verify(m, data) {
    if (data.byteLength !== m.size) return false;
    try {
      if (window.crypto && crypto.subtle) return hex(await crypto.subtle.digest('SHA-256', data)) === m.sha256;
    } catch (e) { /* no WebCrypto here: the size check stands */ }
    return true;
  }
  // A file the user chose: a model of the right kind, not necessarily our exact copy.
  function plausible(m, data) {
    var u8 = new Uint8Array(data, 0, Math.min(8, data.byteLength));
    if (m.engine === 'hw') return u8[0] === 0x4d && u8[1] === 0x4b && u8[2] === 0x46 && u8[3] === 0x31; // MKF1
    return data.byteLength > 50000;
  }

  // ------------------------------------------------------------------ downloads
  var jobs = {}; // id → { phase: 'fetch'|'save', got, total, cancelled, started }
  function byId(id) { return CATALOG.filter(function (m) { return m.id === id; })[0]; }
  function errText(e) {
    var c = String((e && (e.code || e.message)) || '');
    if (/forbidden|allowlist|not allowed/i.test(c)) return t('אוצריא עוד לא מאשרת הורדה מהכתובת הזאת. אפשר להוריד את הקובץ בדפדפן ולבחור אותו ב״מהמחשב…״.');
    if (/permission/i.test(c)) return t('אשרו לכתבן ״גישה לרשת״ בהגדרות התוספים של אוצריא, ונסו שוב.');
    if (/too_large/i.test(c)) return t('הקובץ גדול מהמותר להורדה דרך אוצריא.');
    if (/timeout/i.test(c)) return t('ההורדה ארכה יותר מדי. בדקו את החיבור ונסו שוב.');
    if (/checksum/i.test(c)) return t('הקובץ שהורד אינו תקין (בדיקת התקינות נכשלה). נסו שוב.');
    return t('ההורדה נכשלה. בדקו את החיבור לאינטרנט ונסו שוב.');
  }
  async function download(id) {
    var m = byId(id);
    if (!m || jobs[id] || (installed[id] && fresh[id] !== 'update')) return false;
    if (!hasHost()) { toast(t('הורדת מודלים עובדת בתוך אוצריא')); return false; }
    var job = jobs[id] = { phase: 'fetch', got: 0, total: m.size, cancelled: false, started: Date.now() };
    changed();
    var token = '';
    try {
      var f = await call('network.fetchFile', { url: m.url, maxBytes: Math.min(LIMIT, Math.ceil(m.size * 1.1) + 65536), timeoutMs: 600000 });
      token = f && f.token;
      if (job.cancelled) throw new Error('cancelled');
      job.phase = 'save';
      changed();
      var r = await fetch(f.url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var data;
      if (r.body && r.body.getReader) {
        var reader = r.body.getReader(), parts = [], got = 0;
        job.reader = reader;
        for (;;) {
          var c = await reader.read();
          if (c.done) break;
          parts.push(c.value); got += c.value.length;
          job.got = got; paintJob(id);
        }
        if (job.cancelled) throw new Error('cancelled');
        var all = new Uint8Array(got), o = 0;
        parts.forEach(function (p) { all.set(p, o); o += p.length; });
        data = all.buffer;
      } else data = await r.arrayBuffer();
      if (job.cancelled) throw new Error('cancelled');
      if (!(await verify(m, data))) { var ce = new Error('checksum'); ce.code = 'checksum'; throw ce; }
      var kept = await store(id, data, m.sha256);
      fresh[id] = 'ok';
      toast(kept ? fmt('״{}״ הורד ונשמר במחשב', [t(m.label)]) : fmt('״{}״ הורד לשימוש עד סגירת כתבן', [t(m.label)]));
      return true;
    } catch (e) {
      if (!job.cancelled) toast(errText(e));
      return false;
    } finally {
      if (token) { try { await call('fs.revokeFile', { token: token }); } catch (e) { /* the cache clears itself */ } }
      if (jobs[id] === job) delete jobs[id];
      changed();
    }
  }
  function cancel(id) {
    var job = jobs[id];
    if (!job) return;
    job.cancelled = true;
    if (job.reader) { try { job.reader.cancel(); } catch (e) { /* done */ } }
    toast(t('ההורדה בוטלה'));
    // Otzaria may still finish fetching into its private cache; the file is thrown away then.
    delete jobs[id];
    changed();
  }
  async function downloadGroup(group) {
    var list = CATALOG.filter(function (m) { return m.group === group && !installed[m.id]; });
    for (var i = 0; i < list.length; i++) {
      var ok = await download(list[i].id);
      if (!ok && !installed[list[i].id]) break;
    }
  }
  async function fromComputer(id) {
    var m = byId(id);
    if (!m) return;
    var data = null;
    try {
      if (hasHost()) {
        var r = await call('fs.pickUserFile', { title: fmt('בחירת הקובץ {}', [m.file]), extensions: [m.file.split('.').pop()] });
        if (!r || r.cancelled) return;
        data = await (await fetch(r.url)).arrayBuffer();
        if (r.token) { try { await call('fs.revokeFile', { token: r.token }); } catch (e) { /* fine */ } }
      } else {
        var file = await pickLocal('.' + m.file.split('.').pop());
        if (!file) return;
        data = await file.arrayBuffer();
      }
    } catch (e) { toast(t('לא ניתן לקרוא את הקובץ')); return; }
    if (!plausible(m, data)) { toast(fmt('זה לא קובץ המודל {}', [m.file])); return; }
    var sameFile = data.byteLength === m.size && (await verify(m, data));
    var kept = await store(id, data, sameFile ? m.sha256 : 'own');
    fresh[id] = sameFile ? 'ok' : 'own';
    changed();
    toast(kept ? fmt('״{}״ נוסף', [t(m.label)]) : fmt('״{}״ נוסף לשימוש עד סגירת כתבן', [t(m.label)]));
  }
  function pickLocal(accept) {
    return new Promise(function (resolve) {
      var i = document.createElement('input');
      i.type = 'file'; i.accept = accept; i.hidden = true;
      i.addEventListener('change', function () { resolve(i.files && i.files[0]); i.remove(); });
      document.body.appendChild(i);
      i.click();
    });
  }

  // ------------------------------------------------------------------ "Update models" (I07)
  // Each stored file is compared with the copy this version of כתבן pins
  // (its SHA-256). A file that differs (an older pinned copy) gets an
  // "Update" button; a file the user chose from the computer is left alone.
  // Nothing is downloaded until the user asks. Works offline: the list of
  // pinned copies comes with the plugin.
  var checking = false;
  async function checkUpdates() {
    if (checking) return;
    checking = true;
    changed();
    var n = 0;
    try {
      var ids = Object.keys(installed);
      for (var i = 0; i < ids.length; i++) {
        var m = byId(ids[i]);
        if (!m) continue;
        var rec = memory[m.id] ? { data: memory[m.id] } : await idbDo('readonly', function (st) { return st.get(m.id); });
        if (!rec || !rec.data) continue;
        var known = rec.sha256 || '';
        if (known === 'own') { fresh[m.id] = 'own'; continue; }
        var ok = known ? known === m.sha256 : await verify(m, rec.data);
        if (!ok && !known && rec.data.byteLength !== m.size && !plausible(m, rec.data)) { fresh[m.id] = 'own'; continue; }
        fresh[m.id] = ok ? 'ok' : 'update';
        if (!ok) n++;
      }
    } finally { checking = false; }
    changed();
    var count = Object.keys(installed).length;
    toast(!count ? t('עוד לא הורדו מודלים.') : !n ? t('כל המודלים מעודכנים.') : n === 1 ? t('יש עדכון למודל אחד.') : fmt('יש עדכונים ל-{} מודלים.', [n]));
    return n;
  }
  async function update(id) {
    if (fresh[id] !== 'update') return false;
    var ok = await download(id);
    return ok;
  }

  // ------------------------------------------------------------------ drawing
  function mb(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'MB' : Math.max(1, Math.round(n / 1e3)) + 'KB'; }
  var hosts = [];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn, extra) {
    var b = el('button', 'kv-btn ' + cls, text);
    b.type = 'button';
    if (extra) Object.keys(extra).forEach(function (k) { b.setAttribute(k, extra[k]); });
    b.addEventListener('click', fn);
    return b;
  }
  function row(m, grp) {
    var r = el('div', 'md-row');
    r.dataset.model = m.id;
    var txt = el('div', 'md-text');
    var name = el('b', 'md-name', m.label);
    var chip = el('span', 'md-chip', 'מותקן');
    chip.dataset.part = 'chip';
    name.appendChild(chip);
    var upChip = el('span', 'md-chip md-chip-update', 'יש עדכון');
    upChip.dataset.part = 'upchip';
    upChip.hidden = true;
    name.appendChild(upChip);
    txt.appendChild(name);
    var src = el('span', 'md-src');
    src.appendChild(el('span', '', m.source));
    src.appendChild(document.createTextNode(' · '));
    var lic = el('button', 'kv-link md-lic no-translate', m.licence);
    lic.type = 'button'; lic.dataset.ext = '1'; lic.title = m.page;
    lic.addEventListener('click', function () { if (hasHost()) call('app.openUrl', { url: m.page }).catch(function () {}); });
    src.appendChild(lic);
    src.appendChild(document.createTextNode(' · '));
    src.appendChild(el('span', 'no-translate', mb(m.size)));
    txt.appendChild(src);
    if (m.packed) {
      var pk = el('span', 'md-src');
      pk.appendChild(el('span', '', m.packed));
      pk.appendChild(document.createTextNode(' '));
      pk.appendChild(el('span', 'no-translate', m.packedBy));
      txt.appendChild(pk);
    }
    var prog = el('div', 'md-prog');
    prog.dataset.part = 'prog';
    var bar = el('div', 'oc-bar md-bar');
    bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'התקדמות ההורדה');
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
    bar.appendChild(el('span'));
    prog.appendChild(bar);
    prog.appendChild(el('span', 'md-prog-text no-translate'));
    txt.appendChild(prog);
    r.appendChild(txt);
    var acts = el('div', 'md-acts');
    var one = grp.one || 'הורדה';
    acts.appendChild(btn(grp.one ? 'kv-btn-filled' : 'kv-btn-tonal', one, function () { download(m.id); }, { 'data-part': 'dl', 'aria-label': grp.one ? one : fmt('הורדת {}', [t(m.label)]) }));
    acts.appendChild(btn('kv-btn-filled', 'עדכון', function () { update(m.id); }, { 'data-part': 'update', 'aria-label': fmt('עדכון {}', [t(m.label)]) }));
    acts.appendChild(btn('kv-btn-tonal', 'ביטול', function () { cancel(m.id); }, { 'data-part': 'cancel' }));
    acts.appendChild(btn('kv-btn-text', 'מהמחשב…', function () { fromComputer(m.id); }, { 'data-part': 'pick', title: fmt('בחירת הקובץ {} מהמחשב', [m.file]) }));
    acts.appendChild(btn('kv-btn-text', 'הסרה', async function () {
      if (!(await confirmHost('הסרת מודל', fmt('להסיר את ״{}״ מהמחשב? אפשר להוריד אותו שוב.', [t(m.label)])))) return;
      await remove(m.id);
    }, { 'data-part': 'remove' }));
    r.appendChild(acts);
    return r;
  }
  async function confirmHost(title, content) {
    if (!hasHost()) return true;
    try {
      var r = await window.Otzaria.call('ui.showConfirm', { title: t(title), content: t(content), confirmText: t('הסרה'), cancelText: t('ביטול') });
      var d = r && r.data !== undefined ? r.data : r;
      return !!(d === true || (d && d.confirmed));
    } catch (e) { return false; }
  }
  // Draw the whole list into a container (the OCR tab and Settings each have one).
  function mount(host) {
    if (!host || host.dataset.mounted) return;
    host.dataset.mounted = '1';
    GROUPS.forEach(function (g) {
      var sec = el('div', 'md-group');
      sec.dataset.group = g.id;
      var head = el('div', 'md-head');
      var ht = el('div', 'md-head-text');
      ht.appendChild(el('h3', 'md-title', g.title));
      ht.appendChild(el('span', 'md-note', g.note));
      head.appendChild(ht);
      if (g.all) {
        var total = CATALOG.filter(function (m) { return m.group === g.id; }).reduce(function (s, m) { return s + m.size; }, 0);
        var all = btn('kv-btn-filled md-all', g.all, function () { downloadGroup(g.id); }, { 'data-part': 'all' });
        all.appendChild(el('span', 'md-size no-translate', ' (' + mb(total) + ')'));
        head.appendChild(all);
      }
      sec.appendChild(head);
      CATALOG.filter(function (m) { return m.group === g.id; }).forEach(function (m) { sec.appendChild(row(m, g)); });
      host.appendChild(sec);
    });
    var upRow = el('div', 'md-update-row');
    upRow.appendChild(btn('kv-btn-tonal', 'בדיקת עדכונים למודלים', function () { checkUpdates(); }, { 'data-part': 'check' }));
    upRow.appendChild(el('span', 'kv-small md-update-note', 'משווה את המודלים שבמחשב לגרסה שכתבן הזה מכיר. לא מוריד דבר בלי שתבקשו.'));
    host.appendChild(upRow);
    host.appendChild(el('p', 'kv-small md-offline', 'במצב ״ללא אינטרנט״ של אוצריא ההורדות מוסתרות. אפשר להוריד קובץ במחשב אחר ולבחור אותו ב״מהמחשב…״.'));
    hosts.push(host);
    paint();
  }
  function paintJob(id) {
    var job = jobs[id];
    hosts.forEach(function (h) {
      var r = h.querySelector('[data-model="' + id + '"]');
      if (!r || !job) return;
      var bar = r.querySelector('.md-bar'), fill = bar.firstChild, txt = r.querySelector('.md-prog-text');
      if (job.phase === 'fetch') {
        bar.classList.add('md-indet');
        bar.removeAttribute('aria-valuenow');
        fill.style.width = '';
        txt.textContent = fmt('מוריד… {} ({} שניות)', [mb(job.total), Math.round((Date.now() - job.started) / 1000)]);
      } else {
        var pct = Math.min(100, Math.round(job.got / Math.max(job.total, 1) * 100));
        bar.classList.remove('md-indet');
        bar.setAttribute('aria-valuenow', String(pct));
        fill.style.width = pct + '%';
        txt.textContent = fmt('שומר במחשב… {}%', [pct]);
      }
    });
  }
  function paint() {
    var off = offline();
    hosts.forEach(function (h) {
      CATALOG.forEach(function (m) {
        var r = h.querySelector('[data-model="' + m.id + '"]');
        if (!r) return;
        var job = jobs[m.id], has = !!installed[m.id];
        r.classList.toggle('md-installed', has);
        r.querySelector('[data-part="chip"]').hidden = !has;
        r.querySelector('[data-part="prog"]').hidden = !job;
        var upd = has && fresh[m.id] === 'update';
        r.classList.toggle('md-outdated', upd);
        r.querySelector('[data-part="upchip"]').hidden = !upd || !!job;
        r.querySelector('[data-part="update"]').hidden = !upd || !!job || off;
        r.querySelector('[data-part="dl"]').hidden = has || !!job || off;
        r.querySelector('[data-part="cancel"]').hidden = !job;
        r.querySelector('[data-part="pick"]').hidden = has || !!job;
        r.querySelector('[data-part="remove"]').hidden = !has || !!job;
        Array.prototype.forEach.call(r.querySelectorAll('[data-ext]'), function (b) { b.hidden = off; });
        if (job) paintJob(m.id);
      });
      GROUPS.forEach(function (g) {
        var a = h.querySelector('[data-group="' + g.id + '"] [data-part="all"]');
        if (!a) return;
        var left = CATALOG.filter(function (m) { return m.group === g.id && !installed[m.id]; });
        a.hidden = off || !left.length || CATALOG.some(function (m) { return m.group === g.id && jobs[m.id]; });
      });
      var chk = h.querySelector('[data-part="check"]');
      if (chk) { chk.disabled = checking; chk.closest('.md-update-row').hidden = !Object.keys(installed).length; }
      var note = h.querySelector('.md-offline');
      if (note) note.hidden = !off;
    });
  }
  var ticking = null;
  function changed() {
    paint();
    var busy = Object.keys(jobs).length > 0;
    if (busy && !ticking) ticking = setInterval(function () { Object.keys(jobs).forEach(paintJob); }, 1000);
    if (!busy && ticking) { clearInterval(ticking); ticking = null; }
    document.dispatchEvent(new CustomEvent('katvan:models'));
  }

  function boot() {
    mount($('ocDlModels'));
    mount($('stDlModels'));
    loadInstalled();
    // library.js toggles body.kv-offline from Otzaria's offline mode
    if (window.MutationObserver) new MutationObserver(paint).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.KatvanModels = {
    catalog: CATALOG,
    // installed models usable by the OCR engines
    installed: function () { return CATALOG.filter(function (m) { return installed[m.id]; }); },
    has: function (id) { return !!installed[id]; },
    bytes: bytes,
    download: download,
    downloadGroup: downloadGroup,
    cancel: cancel,
    remove: remove,
    fromComputer: fromComputer,
    busy: function (id) { return !!jobs[id]; },
    ready: function () { return isReady; },
    checkUpdates: checkUpdates,
    update: update,
    outdated: function () { return Object.keys(fresh).filter(function (k) { return fresh[k] === 'update'; }); },
    _state: function () { return { installed: Object.keys(installed), jobs: Object.keys(jobs), offline: offline() }; },
  };
})();
