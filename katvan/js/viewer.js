/* כתבן — the "מסמכים" tab: a PDF and image viewer on the vendored pdf.js
 * (vendor/pdfjs, Apache-2.0). Classic script; pdf.js itself is loaded only when
 * the first document opens.
 *
 * Memory by design: a page gets a canvas only while it is on or near the
 * screen, at most MAX_LIVE pages keep one, every canvas is capped at
 * MAX_CANVAS_PX pixels, and a document that is not the active tab keeps no
 * canvases at all.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function t(s) { return window.__hltI18n ? window.__hltI18n.t(s) : s; }
  function fmt(s, a) { s = t(s); (a || []).forEach(function (v) { s = s.replace('{}', String(v)); }); return s; }

  var PDFJS_SRC = 'vendor/pdfjs/pdf.min.js';
  var WORKER_SRC = 'vendor/pdfjs/pdf.worker.min.js';
  var PT_TO_PX = 96 / 72;
  var MAX_CANVAS_PX = 4096 * 4096;
  var MAX_LIVE = 8;
  var MAX_THUMBS = 40;
  var MAX_CONCURRENT = 2;
  var ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8];
  var IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'];
  var ACCEPT = ['pdf'].concat(IMAGE_EXT);
  var NIKUD = /[֑-ׇֽֿׁׂׅׄ]/;
  var TINTS = [
    { id: 'white', label: 'לבן', color: '' },
    { id: 'cream', label: 'שמנת', color: '#F8F1DE' },
    { id: 'sepia', label: 'ספיה', color: '#F0E1C2' },
    { id: 'grey', label: 'אפור', color: '#E4E4E4' },
    { id: 'green', label: 'ירקרק', color: '#E2EFD9' },
    { id: 'blue', label: 'תכלת', color: '#DCE7F2' },
  ];

  // ------------------------------------------------------------------ storage
  function readJSON(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* convenience only */ } }
  var SET_KEY = 'katvan.viewer.settings';
  var DEFAULTS = {
    zoom: 'width', twoUp: false, noGap: false, focusFrame: false, quality: 'balanced',
    resume: true, rememberView: true, spread: false, restoreTabs: true, nightWithTheme: true, sideOnStart: false, tint: '',
  };
  var settings = Object.assign({}, DEFAULTS, readJSON(SET_KEY, {}));
  function saveSettings() { writeJSON(SET_KEY, settings); }
  var RECENT_KEY = 'katvan.viewer.recent', TABS_KEY = 'katvan.viewer.tabs';
  var BM_KEY = 'katvan.viewer.bm.', LAST_KEY = 'katvan.viewer.last', VIEW_KEY = 'katvan.viewer.view';
  var MAX_VIEWS = 120;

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

  // ------------------------------------------------------------------ pdf.js
  var pdfjsReady = null;
  function loadPdfjs() {
    if (pdfjsReady) return pdfjsReady;
    pdfjsReady = new Promise(function (resolve, reject) {
      if (window.pdfjsLib) return resolve(window.pdfjsLib);
      var s = document.createElement('script');
      s.src = PDFJS_SRC;
      s.onload = function () {
        var lib = window.pdfjsLib;
        if (!lib) return reject(new Error('pdf.js'));
        lib.GlobalWorkerOptions.workerSrc = WORKER_SRC;
        resolve(lib);
      };
      s.onerror = function () { pdfjsReady = null; reject(new Error('pdf.js')); };
      document.head.appendChild(s);
    });
    return pdfjsReady;
  }

  // ------------------------------------------------------------------ icons
  function svg(paths) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var ICONS = {
    plus: svg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
    close: svg('<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>'),
    side: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="15" y1="4" x2="15" y2="20"/>'),
    text: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="3" y1="9" x2="9" y2="9"/><line x1="3" y1="13" x2="9" y2="13"/>'),
    history: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/><polyline points="12 7 12 12 15 14"/>'),
    up: svg('<polyline points="18 15 12 9 6 15"/>'),
    down: svg('<polyline points="6 9 12 15 18 9"/>'),
    copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    find: svg('<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.6" y2="16.6"/>'),
    zoomOut: svg('<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.6" y2="16.6"/><line x1="8" y1="11" x2="14" y2="11"/>'),
    zoomIn: svg('<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.6" y2="16.6"/><line x1="8" y1="11" x2="14" y2="11"/><line x1="11" y1="8" x2="11" y2="14"/>'),
    fitWidth: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="7 10 5 12 7 14"/><polyline points="17 10 19 12 17 14"/><line x1="5" y1="12" x2="19" y2="12"/>'),
    fitHeight: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><polyline points="10 7 12 5 14 7"/><polyline points="10 17 12 19 14 17"/><line x1="12" y1="5" x2="12" y2="19"/>'),
    page: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><polyline points="14 3 14 8 19 8"/>'),
    hand: svg('<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>'),
    cursor: svg('<line x1="12" y1="4" x2="12" y2="20"/><path d="M9 4h6M9 20h6"/>'),
    spread: svg('<path d="M12 6v14"/><path d="M12 6C10 4.5 6.5 4 3 4.5v14c3.5-.5 7 0 9 1.5 2-1.5 5.5-2 9-1.5v-14C17.5 4 14 4.5 12 6z"/>'),
    rotate: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><polyline points="21 3 21 8 16 8"/>'),
    night: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    bookmark: svg('<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
    full: svg('<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>'),
    more: svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
    toolbar: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/>'),
    open: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    book: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
    paste: svg('<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>'),
    print: svg('<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><line x1="12" y1="8" x2="12" y2="8"/>'),
    refresh: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><polyline points="21 3 21 8 16 8"/>'),
    trash: svg('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>'),
    folder: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>'),
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-icon]'), function (el) {
    var i = ICONS[el.dataset.icon];
    if (i) el.insertAdjacentHTML('afterbegin', i);
  });

  // ------------------------------------------------------------------ state
  var view = $('vwView');
  var docs = [];
  var active = null;
  var seq = 0;
  var mode = 'select';
  var nightOverride = null;
  var renderQueue = [];
  var renderingCount = 0;

  function isNight() {
    if (nightOverride !== null) return nightOverride;
    return !!(settings.nightWithTheme && document.body.classList.contains('dark-mode'));
  }
  function qualityRatio() {
    var dpr = window.devicePixelRatio || 1;
    if (settings.quality === 'fast') return 1;
    if (settings.quality === 'sharp') return Math.max(dpr, 1.5);
    return Math.min(dpr, 1.5);
  }
  function extOf(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; }
  function kindOf(name, type) {
    if (type && /^image\//.test(type)) return 'image';
    if (type === 'application/pdf') return 'pdf';
    return IMAGE_EXT.indexOf(extOf(name)) >= 0 ? 'image' : 'pdf';
  }
  function docKey(src, name, size) {
    if (src.type === 'token') return 'token:' + src.token;
    if (src.type === 'book') return 'book:' + (src.bookUid || src.id || name);
    if (src.type === 'folder') return 'folder:' + src.folderToken + '|' + src.path;
    return 'file:' + name + ':' + (size || 0);
  }

  // ------------------------------------------------------------------ opening
  async function openFromHostPicker() {
    if (!hasHost()) return false;
    try {
      var r = await call('fs.pickUserFile', { extensions: ACCEPT, title: t('פתיחת קובץ PDF או תמונה') });
      if (!r) return false;
      if (r.cancelled) return true;
      if (!r.url) return false;
      await openUrl(r.url, r.name, { type: 'token', token: r.token, name: r.name }, { size: r.size });
      return true;
    } catch (e) { return false; }
  }
  async function pickFile() {
    if (await openFromHostPicker()) return;
    $('vwFile').click();
  }
  async function openFiles(list) {
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      try { await openBlob(f, f.name); } catch (e) { toast(fmt('לא ניתן לפתוח את {}', [f.name])); }
    }
  }
  async function openBlob(blob, name) {
    var kind = kindOf(name, blob.type);
    var data = kind === 'pdf' ? new Uint8Array(await blob.arrayBuffer()) : blob;
    return openDoc({ name: name, kind: kind, data: data, src: { type: 'local', name: name }, size: blob.size });
  }
  async function openUrl(url, name, src, opts) {
    opts = opts || {};
    var kind = kindOf(name);
    return openDoc({ name: name, kind: kind, url: url, src: src, size: opts.size, page: opts.page });
  }
  async function openBook(info, page) {
    var q = info.bookUid ? { bookUid: info.bookUid } : info.id != null ? { id: info.id, type: 'pdf' } : { bookId: info.name, type: 'pdf' };
    var r = await call('library.openBookFile', q);
    if (!r || !r.url) throw new Error('no url');
    var name = r.name || info.name || t('ספר');
    return openUrl(r.url, name, { type: 'book', bookUid: info.bookUid, id: info.id, name: info.name || name }, { page: page });
  }
  async function openFolderFile(folderToken, path, name, page) {
    var r = await call('fs.openFolderFile', { folderToken: folderToken, path: path, access: 'read' });
    if (!r || !r.url) throw new Error('no url');
    var nm = r.name || name;
    return openUrl(r.url, nm, { type: 'folder', folderToken: folderToken, path: path, name: nm }, { size: r.size, page: page });
  }
  async function openFromReader() {
    try {
      var st = await call('reader.getCurrentState', {});
      if (st && st.currentType === 'pdf') {
        await openBook({ bookUid: st.bookUid, id: st.currentId, name: st.currentBook }, st.currentIndex || 1);
        return;
      }
      var pdfs = (st && st.openTabs || []).filter(function (x) { return x.type === 'pdf'; });
      if (pdfs.length === 1) { await openBook({ bookUid: pdfs[0].bookUid, id: pdfs[0].id, name: pdfs[0].book }, pdfs[0].index || 1); return; }
      toast(t('פתחו ספר PDF בקורא של אוצריא, ואז נסו שוב'));
    } catch (e) {
      toast(t('אוצריא לא אפשרה לפתוח את הספר מהקורא'));
    }
  }
  async function reopenSource(src, page) {
    if (src.type === 'token') {
      var r = await call('fs.resolveFileUrl', { token: src.token });
      if (!r || !r.url) throw new Error('gone');
      return openUrl(r.url, r.name || src.name, src, { size: r.size, page: page });
    }
    if (src.type === 'book') return openBook(src, page);
    if (src.type === 'folder') return openFolderFile(src.folderToken, src.path, src.name, page);
    throw new Error('not restorable');
  }

  function findOpen(key) { for (var i = 0; i < docs.length; i++) if (docs[i].key === key) return docs[i]; return null; }

  async function openDoc(o) {
    var key = docKey(o.src, o.name, o.size);
    var ex = findOpen(key);
    if (ex) { activate(ex); if (o.page) goTo(ex, o.page); return ex; }
    var doc = {
      id: ++seq, key: key, name: o.name || t('מסמך'), kind: o.kind, src: o.src,
      pdf: null, img: null, numPages: 0, sizes: [], base: { w: 600, h: 800 },
      page: 1, zoom: settings.zoom, scale: 1, rotation: 0, outline: null,
      live: new Map(), thumbs: new Map(), texts: [], loading: true, el: null, scrollTop: 0, error: '',
    };
    docs.push(doc);
    rememberRecent(doc);
    activate(doc);
    try {
      if (o.kind === 'image') {
        var blob = o.data || await (await fetch(o.url)).blob();
        doc.img = await createImageBitmap(blob);
        doc.numPages = 1;
        doc.base = { w: doc.img.width, h: doc.img.height };
        doc.sizes = [doc.base];
      } else {
        var lib = await loadPdfjs();
        var task = lib.getDocument(o.data ? { data: o.data } : { url: o.url, disableAutoFetch: true, rangeChunkSize: 262144 });
        doc.loadingTask = task;
        doc.pdf = await task.promise;
        doc.numPages = doc.pdf.numPages;
        var p1 = await doc.pdf.getPage(1);
        var vp = p1.getViewport({ scale: 1 });
        doc.base = { w: vp.width * PT_TO_PX, h: vp.height * PT_TO_PX };
        doc.sizes = new Array(doc.numPages);
        doc.sizes[0] = doc.base;
      }
    } catch (e) {
      doc.error = e && e.name === 'PasswordException' ? t('המסמך מוגן בסיסמה') : t('לא ניתן לפתוח את המסמך');
    }
    doc.loading = false;
    var last = settings.resume ? (readJSON(LAST_KEY, {})[key] || 0) : 0;
    var sv = settings.rememberView ? (readJSON(VIEW_KEY, {})[key] || null) : null;
    if (sv) {
      if (typeof sv.z === 'number' || ['width', 'height', 'page'].indexOf(sv.z) >= 0) doc.zoom = sv.z;
      if ([0, 90, 180, 270].indexOf(sv.r) >= 0) doc.rotation = sv.r;
    }
    if (!last && sv && settings.resume && sv.p) last = sv.p;
    doc.page = Math.max(1, Math.min(doc.numPages || 1, o.page || last || 1));
    if (docs.indexOf(doc) < 0) { destroyDoc(doc); return null; }
    buildPages(doc);
    if (active === doc) { showDoc(doc); goTo(doc, doc.page, true); }
    renderTabs();
    saveOpenTabs();
    return doc;
  }

  // ------------------------------------------------------------------ recent and open tabs
  function rememberRecent(doc) {
    if (['token', 'book', 'folder'].indexOf(doc.src.type) < 0) return;
    var list = readJSON(RECENT_KEY, []).filter(function (r) { return r.key !== doc.key; });
    list.unshift({ key: doc.key, name: doc.name, src: doc.src, at: Date.now() });
    writeJSON(RECENT_KEY, list.slice(0, 30));
  }
  function saveOpenTabs() {
    writeJSON(TABS_KEY, {
      tabs: docs.filter(function (d) { return ['token', 'book', 'folder'].indexOf(d.src.type) >= 0; })
        .map(function (d) { return { src: d.src, page: d.page }; }),
      active: active ? active.key : '',
    });
  }
  function saveLastPage(doc) {
    if (!doc || !doc.numPages) return;
    var all = readJSON(LAST_KEY, {});
    all[doc.key] = doc.page;
    var keys = Object.keys(all);
    if (keys.length > 200) delete all[keys[0]];
    writeJSON(LAST_KEY, all);
    saveView(doc);
  }
  function saveView(doc) {
    if (!doc || !doc.numPages || !settings.rememberView) return;
    var all = readJSON(VIEW_KEY, {});
    delete all[doc.key];
    all[doc.key] = { z: doc.zoom, r: doc.rotation, p: doc.page };
    var keys = Object.keys(all);
    while (keys.length > MAX_VIEWS) delete all[keys.shift()];
    writeJSON(VIEW_KEY, all);
  }
  async function restoreTabs() {
    if (!settings.restoreTabs || !hasHost()) return;
    var st = readJSON(TABS_KEY, null);
    if (!st || !st.tabs || !st.tabs.length) return;
    var want = st.active;
    for (var i = 0; i < st.tabs.length; i++) {
      try { await reopenSource(st.tabs[i].src, st.tabs[i].page); } catch (e) { /* the file moved or the grant was revoked */ }
    }
    var a = findOpen(want);
    if (a) activate(a);
  }

  // ------------------------------------------------------------------ document tabs
  function renderTabs() {
    var row = $('vwDocTabs');
    row.textContent = '';
    docs.forEach(function (d, i) {
      var tab = document.createElement('div');
      tab.className = 'vw-doctab' + (d === active ? ' on' : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', d === active ? 'true' : 'false');
      tab.tabIndex = d === active ? 0 : -1;
      tab.draggable = true;
      tab.dataset.id = d.id;
      tab.title = d.name;
      var label = document.createElement('span');
      label.className = 'vw-doctab-name no-translate';
      label.textContent = d.name;
      tab.appendChild(label);
      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'vw-doctab-x';
      x.title = t('סגירת המסמך');
      x.setAttribute('aria-label', t('סגירת המסמך'));
      x.innerHTML = ICONS.close;
      x.addEventListener('click', function (e) { e.stopPropagation(); closeDoc(d); });
      tab.appendChild(x);
      tab.addEventListener('click', function () { activate(d); });
      tab.addEventListener('auxclick', function (e) { if (e.button === 1) { e.preventDefault(); closeDoc(d); } });
      tab.addEventListener('keydown', function (e) {
        var rtl = document.documentElement.dir !== 'ltr', step = 0;
        if (e.key === 'ArrowLeft') step = rtl ? 1 : -1;
        else if (e.key === 'ArrowRight') step = rtl ? -1 : 1;
        else if (e.key === 'Delete') { e.preventDefault(); closeDoc(d); return; }
        if (!step) return;
        e.preventDefault();
        if (e.ctrlKey || e.altKey) { moveDoc(d, i + step); return; }
        var n = docs[(i + step + docs.length) % docs.length];
        activate(n);
        focusTab(n);
      });
      tab.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/katvan-tab', String(d.id)); e.dataTransfer.effectAllowed = 'move'; });
      tab.addEventListener('dragover', function (e) { if (e.dataTransfer.types.indexOf('text/katvan-tab') >= 0) { e.preventDefault(); tab.classList.add('drop'); } });
      tab.addEventListener('dragleave', function () { tab.classList.remove('drop'); });
      tab.addEventListener('drop', function (e) {
        tab.classList.remove('drop');
        var id = +e.dataTransfer.getData('text/katvan-tab');
        if (!id) return;
        e.preventDefault();
        var from = docs.filter(function (x) { return x.id === id; })[0];
        if (from && from !== d) moveDoc(from, docs.indexOf(d));
      });
      row.appendChild(tab);
    });
    var any = docs.length > 0;
    $('vw').classList.toggle('has-doc', any);
    $('vwWelcome').hidden = any;
    if (!any) renderWelcome();
    updateToolbar();
  }
  function focusTab(d) {
    var el = document.querySelector('.vw-doctab[data-id="' + d.id + '"]');
    if (el) el.focus();
  }
  function moveDoc(d, to) {
    to = Math.max(0, Math.min(docs.length - 1, to));
    docs.splice(docs.indexOf(d), 1);
    docs.splice(to, 0, d);
    renderTabs();
    focusTab(d);
    saveOpenTabs();
  }
  function activate(d) {
    if (active === d) { renderTabs(); return; }
    if (active) deactivate(active);
    active = d;
    renderTabs();
    if (d && !d.loading) { showDoc(d); goTo(d, d.page, true); }
    else showDoc(d);
    saveOpenTabs();
  }
  function deactivate(d) {
    d.scrollTop = view.scrollTop;
    saveLastPage(d);
    releaseAll(d);
    if (d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
    if (d.pdf && typeof d.pdf.cleanup === 'function') d.pdf.cleanup().catch(function () {});
  }
  function closeDoc(d) {
    var i = docs.indexOf(d);
    if (i < 0) return;
    saveLastPage(d);
    docs.splice(i, 1);
    if (active === d) {
      releaseAll(d);
      if (d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
      active = null;
      var n = docs[Math.min(i, docs.length - 1)];
      if (n) activate(n);
      else { showDoc(null); renderTabs(); }
    } else renderTabs();
    destroyDoc(d);
    saveOpenTabs();
  }
  function destroyDoc(d) {
    releaseAll(d);
    if (d.img && d.img.close) d.img.close();
    if (d.loadingTask) d.loadingTask.destroy().catch(function () {});
    d.pdf = null; d.img = null; d.texts = []; d.el = null;
  }

  // ------------------------------------------------------------------ layout
  function pageSize(doc, n) {
    var s = doc.sizes[n - 1] || doc.base;
    return doc.rotation % 180 ? { w: s.h, h: s.w } : { w: s.w, h: s.h };
  }
  function computeScale(doc) {
    var z = doc.zoom;
    if (typeof z === 'number') return z;
    var s = pageSize(doc, doc.page || 1);
    var cs = getComputedStyle(view);
    var pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    var gap = settings.noGap ? 0 : 12;
    var cols = (settings.twoUp || settings.spread) && doc.numPages > 1 ? 2 : 1;
    var aw = Math.max(80, (view.clientWidth - pad - gap * (cols - 1)) / cols - 2);
    var ah = Math.max(80, view.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 2);
    if (z === 'width') return aw / s.w;
    if (z === 'height') return ah / s.h;
    return Math.min(aw / s.w, ah / s.h);
  }
  function buildPages(doc) {
    var wrap = document.createElement('div');
    wrap.className = 'vw-pages';
    doc.el = wrap;
    doc.boxes = [];
    if (doc.error) {
      var err = document.createElement('div');
      err.className = 'vw-error';
      err.textContent = doc.error;
      wrap.appendChild(err);
      return;
    }
    for (var n = 1; n <= doc.numPages; n++) {
      var box = document.createElement('div');
      box.className = n === 1 ? 'vw-pg first' : 'vw-pg';
      box.dataset.page = n;
      var num = document.createElement('span');
      num.className = 'vw-pg-num no-translate';
      num.textContent = n;
      box.appendChild(num);
      wrap.appendChild(box);
      doc.boxes.push(box);
    }
    drawMarks(doc);
  }
  // I63: marks on the page picture (the suspicious words KolScribe found):
  // pages {n: {rot, marks: [{box: [x0, y0, x1, y1] as fractions, line, i, title}]}}.
  // A page's marks show only while the view is turned as when it was read;
  // they sit in percent of the page box, so zoom keeps them in place. A click
  // sends "katvan:mark" {key, page, line, i}.
  function setMarks(key, pages) {
    var d = byKey(key);
    if (!d) return;
    d.marks = pages || {};
    drawMarks(d);
  }
  // I66: a word clicked in the text panel lights its mark on the page picture
  // (page n, "line:i"); null clears the light. No mark (no box of its own, a
  // turned view) means nothing is lit and nothing else happens.
  function lightMark(key, page, w) {
    var d = byKey(key);
    if (!d || !d.boxes) return false;
    d.lit = w ? { page: page, w: w } : null;
    var found = null;
    d.boxes.forEach(function (box, k) {
      Array.prototype.forEach.call(box.querySelectorAll('.vw-mark'), function (el) {
        var on = !!d.lit && k + 1 === d.lit.page && el.dataset.w === d.lit.w;
        el.classList.toggle('vw-lit', on);
        if (on) found = el;
      });
    });
    if (found && found.scrollIntoView) { try { found.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { found.scrollIntoView(); } }
    return !!found;
  }
  function drawMarks(d) {
    if (!d || !d.boxes) return;
    d.boxes.forEach(function (box, k) {
      var n = k + 1;
      var old = box.querySelector('.vw-marks');
      if (old) box.removeChild(old);
      var pm = d.marks && d.marks[n];
      if (!pm || !pm.marks || !pm.marks.length || (pm.rot || 0) !== d.rotation) return;
      var layer = document.createElement('div');
      layer.className = 'vw-marks';
      pm.marks.forEach(function (m) {
        var b = m.box;
        if (!Array.isArray(b) || b.length !== 4) return;
        var x0 = Math.max(0, Math.min(1, b[0])), y0 = Math.max(0, Math.min(1, b[1])), x1 = Math.max(0, Math.min(1, b[2])), y1 = Math.max(0, Math.min(1, b[3]));
        if (x1 <= x0 || y1 <= y0) return;
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'vw-mark no-translate';
        el.style.left = (x0 * 100) + '%';
        el.style.top = (y0 * 100) + '%';
        el.style.width = ((x1 - x0) * 100) + '%';
        el.style.height = ((y1 - y0) * 100) + '%';
        el.title = m.title || '';
        el.setAttribute('aria-label', m.title || '');
        el.dataset.w = m.line + ':' + m.i;
        if (d.lit && d.lit.page === n && d.lit.w === el.dataset.w) el.classList.add('vw-lit');
        el.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          document.dispatchEvent(new CustomEvent('katvan:mark', { detail: { key: d.key, page: n, line: m.line, i: m.i } }));
        });
        layer.appendChild(el);
      });
      box.appendChild(layer);
    });
  }
  function layout(doc) {
    if (!doc || !doc.boxes) return;
    doc.scale = Math.max(0.1, Math.min(8, computeScale(doc)));
    for (var n = 1; n <= doc.boxes.length; n++) sizeBox(doc, n);
    updateToolbar();
  }
  function sizeBox(doc, n) {
    var s = pageSize(doc, n), box = doc.boxes[n - 1];
    box.style.width = Math.floor(s.w * doc.scale) + 'px';
    box.style.height = Math.floor(s.h * doc.scale) + 'px';
  }
  function showDoc(doc) {
    view.textContent = '';
    if (io) io.disconnect();
    if (!doc) { updateToolbar(); renderSide(); return; }
    applyViewClasses();
    if (doc.loading) {
      var l = document.createElement('div');
      l.className = 'vw-loading';
      l.textContent = t('פותח…');
      view.appendChild(l);
      updateToolbar();
      return;
    }
    view.appendChild(doc.el);
    layout(doc);
    if (doc.boxes) doc.boxes.forEach(function (b) { io.observe(b); });
    renderSide();
  }
  function applyViewClasses() {
    view.classList.toggle('two-up', !!(settings.twoUp || settings.spread));
    view.classList.toggle('spread', !!settings.spread);
    view.classList.toggle('no-gap', !!settings.noGap);
    view.classList.toggle('focus-frame', !!settings.focusFrame);
    view.classList.toggle('night', isNight());
    view.classList.toggle('hand', mode === 'hand');
    view.classList.toggle('tinted', !!settings.tint);
    if (settings.tint) view.style.setProperty('--vw-tint', settings.tint);
    else view.style.removeProperty('--vw-tint');
    var nb = $('vwNight');
    if (nb) nb.setAttribute('aria-pressed', isNight() ? 'true' : 'false');
  }

  // ------------------------------------------------------------------ navigation
  function goTo(doc, n, instant) {
    if (!doc || !doc.boxes || !doc.boxes.length) return;
    n = Math.max(1, Math.min(doc.numPages, n | 0 || 1));
    doc.page = n;
    if (doc !== active) return;
    var box = doc.boxes[n - 1];
    view.scrollTo({ top: box.offsetTop - parseFloat(getComputedStyle(view).paddingTop), behavior: instant ? 'auto' : 'auto' });
    updateToolbar();
    markCurrent();
  }
  function markCurrent() {
    var d = active;
    if (!d || !d.boxes) return;
    d.boxes.forEach(function (b, i) { b.classList.toggle('cur', i + 1 === d.page); });
    var th = $('vwThumbs');
    if (th) Array.prototype.forEach.call(th.children, function (c) {
      var on = +c.dataset.page === d.page;
      c.classList.toggle('cur', on);
      c.setAttribute('aria-current', on ? 'page' : 'false');
    });
  }
  var scrollRaf = 0;
  view.addEventListener('scroll', function () {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(function () {
      scrollRaf = 0;
      var d = active;
      if (!d || !d.boxes || !d.boxes.length) return;
      var mid = view.scrollTop + view.clientHeight / 3;
      var lo = 0, hi = d.boxes.length - 1;
      while (lo < hi) {
        var m = (lo + hi + 1) >> 1;
        if (d.boxes[m].offsetTop <= mid) lo = m; else hi = m - 1;
      }
      var n = lo + 1;
      if (n !== d.page) {
        d.page = n;
        updateToolbar();
        markCurrent();
        scrollThumbIntoView(n);
        clearTimeout(d.saveTimer);
        d.saveTimer = setTimeout(function () { saveLastPage(d); saveOpenTabs(); }, 800);
      }
    });
  }, { passive: true });

  // ------------------------------------------------------------------ rendering
  function observer(Kind, fn, opts) {
    return typeof window[Kind] === 'function' ? new window[Kind](fn, opts) : { observe: function () {}, disconnect: function () {} };
  }
  var io = observer('IntersectionObserver', function (entries) {
    var d = active;
    if (!d) return;
    entries.forEach(function (e) {
      var n = +e.target.dataset.page;
      if (e.isIntersecting) { d.visible = d.visible || new Set(); d.visible.add(n); }
      else if (d.visible) d.visible.delete(n);
    });
    schedule();
  }, { root: view, rootMargin: '60% 0px' });

  function schedule() {
    var d = active;
    if (!d || !d.visible) return;
    renderQueue = Array.from(d.visible).filter(function (n) { return needsRender(d, n); })
      .sort(function (a, b) { return Math.abs(a - d.page) - Math.abs(b - d.page); });
    pump();
  }
  function needsRender(d, n) {
    var r = d.live.get(n);
    if (!r) return true;
    if (r.busy) return false;
    return r.scale !== d.scale || r.rot !== d.rotation || r.q !== settings.quality || (wantText() && !r.text && d.kind === 'pdf');
  }
  function wantText() { return mode === 'select' || find.open; }
  function pump() {
    while (renderingCount < MAX_CONCURRENT && renderQueue.length) {
      var n = renderQueue.shift(), d = active;
      if (!d || !needsRender(d, n)) continue;
      renderingCount++;
      renderPage(d, n).catch(function () { /* cancelled or a broken page */ }).then(function () {
        renderingCount--;
        pump();
      });
    }
    if (!renderQueue.length && renderingCount === 0) evict(active);
  }

  async function renderPage(d, n) {
    var box = d.boxes[n - 1];
    var prev = d.live.get(n);
    var r = { busy: true, scale: d.scale, rot: d.rotation, q: settings.quality, canvas: prev && prev.canvas, text: null, task: null };
    d.live.set(n, r);
    if (prev && prev.task) try { prev.task.cancel(); } catch (e) { /* done already */ }
    var ratio = qualityRatio();
    var canvas = document.createElement('canvas');
    canvas.className = 'vw-canvas';
    var ctx = canvas.getContext('2d', { alpha: false });
    if (d.kind === 'image') {
      var s = pageSize(d, 1);
      var w = s.w * d.scale, h = s.h * d.scale;
      var os = capRatio(w, h, ratio);
      canvas.width = Math.max(1, Math.floor(w * os));
      canvas.height = Math.max(1, Math.floor(h * os));
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(d.rotation * Math.PI / 180);
      var dw = d.rotation % 180 ? canvas.height : canvas.width, dh = d.rotation % 180 ? canvas.width : canvas.height;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(d.img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      var page = await d.pdf.getPage(n);
      if (d.live.get(n) !== r) return;
      var v1 = page.getViewport({ scale: 1 });
      var real = { w: v1.width * PT_TO_PX, h: v1.height * PT_TO_PX };
      var known = d.sizes[n - 1];
      if (!known || Math.abs(known.w - real.w) > 0.5 || Math.abs(known.h - real.h) > 0.5) {
        var before = box.offsetTop < view.scrollTop ? box.offsetHeight : 0;
        d.sizes[n - 1] = real;
        sizeBox(d, n);
        if (before) view.scrollTop += box.offsetHeight - before;
      }
      var vp = page.getViewport({ scale: d.scale * PT_TO_PX, rotation: (page.rotate + d.rotation) % 360 });
      var os2 = capRatio(vp.width, vp.height, ratio);
      canvas.width = Math.max(1, Math.floor(vp.width * os2));
      canvas.height = Math.max(1, Math.floor(vp.height * os2));
      r.task = page.render({ canvasContext: ctx, viewport: vp, transform: os2 !== 1 ? [os2, 0, 0, os2, 0, 0] : null });
      await r.task.promise;
      if (d.live.get(n) !== r) { freeCanvas(canvas); return; }
      if (wantText()) r.text = await renderText(d, n, page, vp, box);
      else { var stale = box.querySelector('.vw-text-layer'); if (stale) box.removeChild(stale); }
      if (d.numPages > 20) page.cleanup();
    }
    if (d.live.get(n) !== r) { freeCanvas(canvas); return; }
    var old = box.querySelector('canvas');
    if (old) { box.replaceChild(canvas, old); freeCanvas(old); }
    else box.insertBefore(canvas, box.firstChild);
    r.canvas = canvas;
    r.busy = false;
    r.task = null;
    if (find.open && find.q) highlightPage(d, n);
  }
  function capRatio(w, h, ratio) {
    var px = w * h * ratio * ratio;
    return px > MAX_CANVAS_PX ? Math.sqrt(MAX_CANVAS_PX / (w * h)) : ratio;
  }
  function freeCanvas(c) { if (c) { c.width = 0; c.height = 0; } }

  async function renderText(d, n, page, vp, box) {
    var old = box.querySelector('.vw-text-layer');
    if (old) box.removeChild(old);
    var layer = document.createElement('div');
    layer.className = 'vw-text-layer no-translate';
    layer.style.setProperty('--scale-factor', String(vp.scale));
    box.appendChild(layer);
    var lib = window.pdfjsLib;
    var info = { layer: layer, divs: [], strs: [] };
    try {
      var task = lib.renderTextLayer({
        textContentSource: page.streamTextContent(), container: layer, viewport: vp,
        textDivs: info.divs, textContentItemsStr: info.strs,
      });
      await task.promise;
    } catch (e) { /* a page with no text */ }
    if (d.texts[n - 1] === undefined) d.texts[n - 1] = info.strs.join('');
    return info;
  }

  function release(d, n) {
    var r = d.live.get(n);
    if (!r) return;
    if (r.task) try { r.task.cancel(); } catch (e) { /* done */ }
    d.live.delete(n);
    var box = d.boxes && d.boxes[n - 1];
    if (!box) return;
    var c = box.querySelector('canvas');
    if (c) { box.removeChild(c); freeCanvas(c); }
    var tl = box.querySelector('.vw-text-layer');
    if (tl) box.removeChild(tl);
  }
  function releaseAll(d) {
    if (!d) return;
    Array.from(d.live.keys()).forEach(function (n) { release(d, n); });
    Array.from(d.thumbs.keys()).forEach(function (n) { var c = d.thumbs.get(n); freeCanvas(c); });
    d.thumbs.clear();
    d.visible = new Set();
  }
  function evict(d) {
    if (!d || d.live.size <= MAX_LIVE) return;
    var keep = d.visible || new Set();
    Array.from(d.live.keys())
      .filter(function (n) { return !keep.has(n) && !d.live.get(n).busy; })
      .sort(function (a, b) { return Math.abs(b - d.page) - Math.abs(a - d.page); })
      .slice(0, d.live.size - MAX_LIVE)
      .forEach(function (n) { release(d, n); });
  }
  function rerender() {
    var d = active;
    if (!d || d.loading) return;
    var anchor = d.page;
    var boxTop = d.boxes && d.boxes[anchor - 1] ? d.boxes[anchor - 1].offsetTop : 0;
    var within = d.boxes && d.boxes[anchor - 1] ? (view.scrollTop - boxTop) / Math.max(1, d.boxes[anchor - 1].offsetHeight) : 0;
    applyViewClasses();
    layout(d);
    if (d.boxes && d.boxes[anchor - 1]) {
      var b = d.boxes[anchor - 1];
      view.scrollTop = b.offsetTop + within * b.offsetHeight;
    }
    schedule();
  }
  var resizeTimer = 0;
  observer('ResizeObserver', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (active && typeof active.zoom !== 'number') rerender(); }, 120);
  }).observe(view);

  // ------------------------------------------------------------------ zoom, rotate, modes
  function setZoom(z) {
    var d = active;
    if (!d) return;
    if (typeof z === 'number') z = Math.max(0.1, Math.min(8, z));
    d.zoom = z;
    rerender();
    saveView(d);
  }
  function stepZoom(dir) {
    var d = active;
    if (!d) return;
    var cur = d.scale, next = cur;
    if (dir > 0) { for (var i = 0; i < ZOOM_STEPS.length; i++) if (ZOOM_STEPS[i] > cur + 0.001) { next = ZOOM_STEPS[i]; break; } }
    else { for (var j = ZOOM_STEPS.length - 1; j >= 0; j--) if (ZOOM_STEPS[j] < cur - 0.001) { next = ZOOM_STEPS[j]; break; } }
    setZoom(next);
  }
  function rotate() {
    var d = active;
    if (!d) return;
    d.rotation = (d.rotation + 90) % 360;
    drawMarks(d);
    rerender();
    saveView(d);
  }
  function setMode(m) {
    mode = m;
    var b = $('vwMode');
    b.setAttribute('aria-pressed', m === 'hand' ? 'true' : 'false');
    b.title = m === 'hand' ? t('מצב בחירת טקסט') : t('מצב יד (גרירת הדף)');
    b.setAttribute('aria-label', b.title);
    b.innerHTML = m === 'hand' ? ICONS.cursor : ICONS.hand;
    applyViewClasses();
    schedule();
  }
  var drag = null;
  view.addEventListener('pointerdown', function (e) {
    if (mode !== 'hand' || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, l: view.scrollLeft, t: view.scrollTop };
    view.setPointerCapture(e.pointerId);
    view.classList.add('dragging');
  });
  view.addEventListener('pointermove', function (e) {
    if (!drag) return;
    view.scrollLeft = drag.l - (e.clientX - drag.x);
    view.scrollTop = drag.t - (e.clientY - drag.y);
  });
  function endDrag() { drag = null; view.classList.remove('dragging'); }
  view.addEventListener('pointerup', endDrag);
  view.addEventListener('pointercancel', endDrag);
  view.addEventListener('wheel', function (e) {
    if (!e.ctrlKey || !active) return;
    e.preventDefault();
    stepZoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  // ------------------------------------------------------------------ toolbar
  function updateToolbar() {
    var d = active, ok = !!(d && !d.loading && !d.error && d.numPages);
    Array.prototype.forEach.call(document.querySelectorAll('#vwToolbar [data-needs-doc]'), function (b) { b.disabled = !ok; });
    $('vwPageInput').value = ok ? d.page : '';
    $('vwPageCount').textContent = ok ? d.numPages : '–';
    $('vwPrev').disabled = !ok || d.page <= 1;
    $('vwNext').disabled = !ok || (settings.spread ? spreadStart(d.page) + (d.page <= 1 ? 1 : 2) > d.numPages : d.page >= d.numPages);
    $('vwSpread').setAttribute('aria-pressed', settings.spread ? 'true' : 'false');
    if (document.activeElement !== $('vwZoomInput')) $('vwZoomInput').value = ok ? Math.round(d.scale * 100) + '%' : '';
    [['vwFitWidth', 'width'], ['vwFitHeight', 'height'], ['vwFitPage', 'page']].forEach(function (p) {
      $(p[0]).setAttribute('aria-pressed', ok && d.zoom === p[1] ? 'true' : 'false');
    });
    notifyChange();
  }
  // js/ocr.js follows the active document and page (its text panel and tab).
  var changeTimer = 0;
  function notifyChange() {
    clearTimeout(changeTimer);
    changeTimer = setTimeout(function () { document.dispatchEvent(new CustomEvent('katvan:viewer')); }, 120);
  }
  // Book spread: page 1 alone, then pairs (2,3), (4,5)...
  function spreadStart(p) { return p <= 1 ? 1 : (p % 2 === 0 ? p : p - 1); }
  function stepPage(d, dir) {
    if (settings.spread) {
      var s0 = spreadStart(d.page);
      return dir > 0 ? (s0 === 1 ? 2 : s0 + 2) : (s0 <= 2 ? 1 : s0 - 2);
    }
    return d.page + dir * (settings.twoUp ? 2 : 1);
  }
  $('vwPrev').addEventListener('click', function () { if (active) goTo(active, stepPage(active, -1)); });
  $('vwNext').addEventListener('click', function () { if (active) goTo(active, stepPage(active, 1)); });
  $('vwSpread').addEventListener('click', function () { settings.spread = !settings.spread; saveSettings(); renderSettings(); afterSetting('spread'); });
  $('vwPageInput').addEventListener('change', function () { if (active) goTo(active, parseInt(this.value, 10)); });
  $('vwPageInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); if (active) goTo(active, parseInt(this.value, 10)); view.focus(); } });
  $('vwPageInput').addEventListener('focus', function () { this.select(); });
  $('vwZoomOut').addEventListener('click', function () { stepZoom(-1); });
  $('vwZoomIn').addEventListener('click', function () { stepZoom(1); });
  $('vwZoomInput').addEventListener('focus', function () { this.select(); });
  $('vwZoomInput').addEventListener('change', function () {
    var v = parseFloat(String(this.value).replace(/[^\d.]/g, ''));
    if (v > 0) setZoom(v / 100); else updateToolbar();
  });
  $('vwZoomInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } });
  $('vwFitWidth').addEventListener('click', function () { setZoom('width'); });
  $('vwFitHeight').addEventListener('click', function () { setZoom('height'); });
  $('vwFitPage').addEventListener('click', function () { setZoom('page'); });
  $('vwRotate').addEventListener('click', rotate);
  $('vwMode').addEventListener('click', function () { setMode(mode === 'hand' ? 'select' : 'hand'); });
  $('vwNight').addEventListener('click', function () { nightOverride = !isNight(); applyViewClasses(); });
  $('vwSideBtn').addEventListener('click', function () { toggleSide(); });
  $('vwTextBtn').addEventListener('click', function () { toggleTextPanel(); });
  $('vwFullBtn').addEventListener('click', function () { toggleFull(); });
  $('vwShowToolbar').addEventListener('click', function () { toggleToolbar(false); });
  $('vwNewTab').addEventListener('click', pickFile);
  $('vwFile').addEventListener('change', function () { var f = Array.from(this.files || []); this.value = ''; openFiles(f); });

  // Zoom presets menu
  var zm = $('vwZoomMenu');
  [['width', 'התאמה לרוחב'], ['height', 'התאמה לגובה'], ['page', 'עמוד שלם']].concat(
    [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map(function (z) { return [z, Math.round(z * 100) + '%']; })
  ).forEach(function (p) {
    var b = menuItem(p[1], null, function () { setZoom(p[0]); });
    if (typeof p[0] === 'number') b.classList.add('no-translate');
    zm.appendChild(b);
  });

  function toggleFull(on) {
    var v = on === undefined ? !document.body.classList.contains('kv-full') : on;
    document.body.classList.toggle('kv-full', v);
    $('vwFullBtn').setAttribute('aria-pressed', v ? 'true' : 'false');
  }
  function toggleToolbar(hidden) {
    var tb = $('vwToolbar');
    var v = hidden === undefined ? !tb.hidden : hidden;
    tb.hidden = v;
    $('vwShowToolbar').hidden = !v;
  }
  function toggleTextPanel(on) {
    var p = $('vwTextPanel');
    var v = on === undefined ? p.hidden : on;
    p.hidden = !v;
    $('vwTextBtn').setAttribute('aria-pressed', v ? 'true' : 'false');
  }

  // ------------------------------------------------------------------ menus (popovers)
  function menuItem(label, icon, fn, extra) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'vw-mi';
    b.setAttribute('role', 'menuitem');
    if (icon && ICONS[icon]) b.innerHTML = ICONS[icon];
    var s = document.createElement('span');
    s.textContent = label;
    b.appendChild(s);
    if (extra) b.appendChild(extra);
    b.addEventListener('click', function () { closeMenus(); fn(); });
    return b;
  }
  var openMenu = null;
  function closeMenus() {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.btn.setAttribute('aria-expanded', 'false');
    openMenu = null;
  }
  function bindMenu(btn, menu, onOpen) {
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (openMenu && openMenu.menu === menu) { closeMenus(); return; }
      closeMenus();
      if (onOpen) onOpen();
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      openMenu = { btn: btn, menu: menu };
      place(btn, menu);
      var f = menu.querySelector('input, button');
      if (f) f.focus({ preventScroll: true });
    });
    menu.addEventListener('click', function (e) { e.stopPropagation(); });
    menu.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); closeMenus(); btn.focus(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var items = Array.prototype.filter.call(menu.querySelectorAll('button, input'), function (x) { return !x.disabled && x.offsetParent; });
      var i = items.indexOf(document.activeElement);
      if (!items.length) return;
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    });
  }
  function place(btn, menu) {
    var r = btn.getBoundingClientRect();
    menu.style.top = Math.round(r.bottom + 4) + 'px';
    var w = menu.offsetWidth, vw = document.documentElement.clientWidth;
    var rtl = document.documentElement.dir !== 'ltr';
    var left = rtl ? r.right - w : r.left;
    menu.style.left = Math.round(Math.max(8, Math.min(vw - w - 8, left))) + 'px';
  }
  document.addEventListener('click', closeMenus);
  window.addEventListener('resize', closeMenus);

  bindMenu($('vwZoomMenuBtn'), zm);
  bindMenu($('vwBmBtn'), $('vwBmMenu'), renderBookmarks);
  bindMenu($('vwHistoryBtn'), $('vwHistoryMenu'), function () { renderHistory(); refreshReaderTabs(); });
  bindMenu($('vwMoreBtn'), $('vwMoreMenu'), function () {
    var ks = $('vwMiKs');
    if (ks) ks.hidden = !(window.KatvanOCR && window.KatvanOCR.ksAvailable && window.KatvanOCR.ksAvailable());
  });

  // ------------------------------------------------------------------ bookmarks
  function bookmarks(d) { return readJSON(BM_KEY + d.key, []); }
  function renderBookmarks() {
    var m = $('vwBmMenu'), d = active;
    m.textContent = '';
    if (!d) return;
    var list = bookmarks(d);
    var has = list.indexOf(d.page) >= 0;
    m.appendChild(menuItem(has ? fmt('הסרת הסימנייה מעמוד {}', [d.page]) : fmt('סימון עמוד {}', [d.page]), 'bookmark', function () {
      var l = bookmarks(d);
      if (has) l = l.filter(function (p) { return p !== d.page; });
      else { l.push(d.page); l.sort(function (a, b) { return a - b; }); }
      writeJSON(BM_KEY + d.key, l);
      toast(has ? t('הסימנייה הוסרה') : t('העמוד סומן'));
    }));
    if (!list.length) {
      var e = document.createElement('p');
      e.className = 'vw-menu-empty';
      e.textContent = t('אין עדיין סימניות במסמך הזה');
      m.appendChild(e);
      return;
    }
    var h = document.createElement('div');
    h.className = 'vw-menu-head';
    h.textContent = t('סימניות');
    m.appendChild(h);
    list.forEach(function (p) {
      var row = document.createElement('div');
      row.className = 'vw-mrow';
      row.appendChild(menuItem(fmt('עמוד {}', [p]), null, function () { goTo(d, p); }));
      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'vw-ib vw-mrow-x';
      x.title = t('הסרת הסימנייה');
      x.setAttribute('aria-label', fmt('הסרת הסימנייה מעמוד {}', [p]));
      x.innerHTML = ICONS.close;
      x.addEventListener('click', function () {
        writeJSON(BM_KEY + d.key, bookmarks(d).filter(function (q) { return q !== p; }));
        renderBookmarks();
      });
      row.appendChild(x);
      m.appendChild(row);
    });
  }

  // ------------------------------------------------------------------ history (open in Otzaria + recent)
  var readerTabs = [];
  var histQuery = '';
  async function refreshReaderTabs() {
    if (!hasHost()) { readerTabs = []; return; }
    try {
      var st = await call('reader.getCurrentState', {});
      readerTabs = (st && st.openTabs || []).filter(function (x) { return x.type === 'pdf'; });
    } catch (e) { readerTabs = []; }
    if (openMenu && openMenu.menu === $('vwHistoryMenu')) renderHistory();
  }
  function renderHistory() {
    var list = $('vwHistoryList');
    list.textContent = '';
    var q = histQuery.trim().toLowerCase();
    var match = function (s) { return !q || String(s || '').toLowerCase().indexOf(q) >= 0; };
    var any = false;
    var open = readerTabs.filter(function (x) { return match(x.book); });
    if (open.length) {
      var h = document.createElement('div'); h.className = 'vw-menu-head'; h.textContent = t('פתוחים בקורא של אוצריא'); list.appendChild(h);
      open.forEach(function (x) {
        var b = menuItem(x.book, 'book', function () {
          openBook({ bookUid: x.bookUid, id: x.id, name: x.book }, x.index || 1).catch(function () { toast(t('לא ניתן לפתוח את הספר')); });
        });
        b.querySelector('span').classList.add('no-translate');
        list.appendChild(b);
        any = true;
      });
    }
    var rec = readJSON(RECENT_KEY, []).filter(function (r) { return match(r.name); });
    if (rec.length) {
      var h2 = document.createElement('div'); h2.className = 'vw-menu-head'; h2.textContent = t('קבצים אחרונים'); list.appendChild(h2);
      rec.forEach(function (r) {
        var b = menuItem(r.name, r.src.type === 'book' ? 'book' : 'page', function () {
          reopenSource(r.src).catch(function () { toast(t('הקובץ כבר לא זמין. פתחו אותו שוב.')); });
        });
        b.querySelector('span').classList.add('no-translate');
        list.appendChild(b);
        any = true;
      });
    }
    if (!any) {
      var e = document.createElement('p');
      e.className = 'vw-menu-empty';
      e.textContent = q ? t('לא נמצא קובץ בשם הזה') : t('עוד לא נפתחו קבצים');
      list.appendChild(e);
    }
    $('vwHistClear').disabled = !readJSON(RECENT_KEY, []).length;
  }
  $('vwHistSearch').addEventListener('input', function () { histQuery = this.value; renderHistory(); });
  $('vwHistRefresh').addEventListener('click', function () { refreshReaderTabs().then(renderHistory); });
  $('vwHistClear').addEventListener('click', function () { writeJSON(RECENT_KEY, []); renderHistory(); renderWelcome(); toast(t('רשימת הקבצים האחרונים נוקתה')); });
  $('vwHistOpen').addEventListener('click', function () { closeMenus(); pickFile(); });
  $('vwHistReader').addEventListener('click', function () { closeMenus(); openFromReader(); });

  // ------------------------------------------------------------------ more menu
  (function () {
    var m = $('vwMoreMenu');
    m.appendChild(menuItem('פתיחת קובץ', 'open', pickFile));
    m.appendChild(menuItem('פתיחת ה-PDF שפתוח בקורא של אוצריא', 'book', openFromReader));
    m.appendChild(menuItem('הדפסת המסמך', 'print', printDoc));
    m.appendChild(menuItem('חילוץ הטקסט של העמוד', 'text', function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'extract', scope: 'page' }); }));
    m.appendChild(menuItem('זיהוי טקסט בעמוד (Ctrl+Shift+O)', 'text', function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'ocr', scope: 'page' }); }));
    m.appendChild(menuItem('זיהוי טקסט באזור מסומן (Ctrl+Shift+L)', 'text', function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'ocr', scope: 'region' }); }));
    // I07: while KolScribe is connected, read this page again with its models.
    var ksAgain = menuItem('קריאה מחדש של העמוד בקול סופר', 'text', function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'ocr', scope: 'page', ks: true }); });
    ksAgain.id = 'vwMiKs';
    ksAgain.hidden = true;
    m.appendChild(ksAgain);
    m.appendChild(menuItem('זיהוי כתב יד בעמוד', 'text', function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'hw', scope: 'page' }); }));
    m.appendChild(menuItem('זיהוי כתב יד באזור מסומן', 'text', function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'hw', scope: 'region' }); }));
    m.appendChild(menuItem('הוספת תיקייה', 'folder', function () { if (window.KatvanLibrary) window.KatvanLibrary.addFolder(); }));
    m.appendChild(menuItem('הסתרת סרגל הכלים (Ctrl+Shift+K)', 'toolbar', function () { toggleToolbar(true); }));
    m.appendChild(menuItem('הגדרות תצוגה', 'info', function () { if (window.Katvan) window.Katvan.select('settings', true); var c = $('kvViewerSettings'); if (c) c.scrollIntoView({ block: 'start' }); }));
  })();

  // ------------------------------------------------------------------ print
  async function printDoc() {
    var d = active;
    if (!d || !d.numPages || d.error) return;
    if (d.numPages > 150) {
      var go = await confirmHost(fmt('להדפיס את כל {} העמודים? ההכנה תיקח זמן.', [d.numPages]));
      if (!go) return;
    }
    var box = $('kvPrint');
    box.textContent = '';
    var urls = [];
    toast(t('מכין להדפסה…'));
    try {
      for (var n = 1; n <= d.numPages; n++) {
        var c = document.createElement('canvas');
        if (d.kind === 'image') {
          var s = pageSize(d, 1), os = capRatio(s.w, s.h, 2);
          c.width = Math.floor(s.w * os); c.height = Math.floor(s.h * os);
          var cx = c.getContext('2d');
          cx.translate(c.width / 2, c.height / 2); cx.rotate(d.rotation * Math.PI / 180);
          var dw = d.rotation % 180 ? c.height : c.width, dh = d.rotation % 180 ? c.width : c.height;
          cx.drawImage(d.img, -dw / 2, -dh / 2, dw, dh);
        } else {
          var page = await d.pdf.getPage(n);
          var vp = page.getViewport({ scale: 2, rotation: (page.rotate + d.rotation) % 360 });
          c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          await page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp }).promise;
          page.cleanup();
        }
        var blob = await new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.9); });
        freeCanvas(c);
        var u = URL.createObjectURL(blob);
        urls.push(u);
        var img = document.createElement('img');
        img.src = u;
        img.alt = '';
        box.appendChild(img);
      }
      await Promise.all(Array.prototype.map.call(box.querySelectorAll('img'), function (i) { return i.decode().catch(function () {}); }));
      var done = false;
      try { await call('ui.print', { jobName: d.name }); done = true; } catch (e) { /* older Otzaria or a plain browser */ }
      if (!done) window.print();
    } catch (e) {
      toast(t('ההדפסה נכשלה'));
    }
    setTimeout(function () { box.textContent = ''; urls.forEach(function (u) { URL.revokeObjectURL(u); }); }, 1000);
  }
  async function confirmHost(msg) {
    try {
      var r = await call('ui.showConfirm', { title: t('כתבן'), message: msg });
      return r === true || !!(r && (r.confirmed || r.result === true));
    } catch (e) { return true; }
  }

  // ------------------------------------------------------------------ side panel: pages, contents, files
  var sideTab = 'pages';
  function toggleSide(on) {
    var s = $('vwSide');
    var v = on === undefined ? s.hidden : on;
    s.hidden = !v;
    $('vwSideBtn').setAttribute('aria-pressed', v ? 'true' : 'false');
    if (v) renderSide();
    else if (active) { Array.from(active.thumbs.values()).forEach(freeCanvas); active.thumbs.clear(); }
    if (active && typeof active.zoom !== 'number') setTimeout(rerender, 0);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.vw-side-tab'), function (b) {
    b.addEventListener('click', function () { sideTab = b.dataset.side; renderSide(); });
  });
  var thumbIo = observer('IntersectionObserver', function (entries) {
    var d = active;
    if (!d) return;
    entries.forEach(function (e) { if (e.isIntersecting) renderThumb(d, +e.target.dataset.page, e.target); });
  }, { root: $('vwSideBody'), rootMargin: '200px 0px' });
  function renderSide() {
    var s = $('vwSide');
    Array.prototype.forEach.call(document.querySelectorAll('.vw-side-tab'), function (b) {
      b.setAttribute('aria-selected', b.dataset.side === sideTab ? 'true' : 'false');
    });
    if (s.hidden) return;
    var body = $('vwSideBody');
    thumbIo.disconnect();
    body.textContent = '';
    var d = active;
    if (sideTab === 'files') {
      if (window.KatvanLibrary) window.KatvanLibrary.renderSide(body);
      return;
    }
    if (!d || d.loading || d.error || !d.numPages) {
      var e = document.createElement('p'); e.className = 'vw-side-empty'; e.textContent = t('אין מסמך פתוח'); body.appendChild(e);
      return;
    }
    if (sideTab === 'outline') { renderOutline(d, body); return; }
    var list = document.createElement('div');
    list.className = 'vw-thumbs';
    list.id = 'vwThumbs';
    var base = pageSize(d, 1);
    for (var n = 1; n <= d.numPages; n++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'vw-thumb';
      b.dataset.page = n;
      b.setAttribute('aria-label', fmt('עמוד {}', [n]));
      var frame = document.createElement('span');
      frame.className = 'vw-thumb-frame';
      frame.style.aspectRatio = base.w + ' / ' + base.h;
      b.appendChild(frame);
      var lab = document.createElement('span');
      lab.className = 'vw-thumb-num no-translate';
      lab.textContent = n;
      b.appendChild(lab);
      b.addEventListener('click', (function (k) { return function () { goTo(d, k); }; })(n));
      list.appendChild(b);
      thumbIo.observe(b);
    }
    body.appendChild(list);
    markCurrent();
    scrollThumbIntoView(d.page);
  }
  function scrollThumbIntoView(n) {
    var th = $('vwThumbs');
    if (!th || $('vwSide').hidden) return;
    var el = th.children[n - 1];
    if (!el) return;
    var body = $('vwSideBody');
    if (el.offsetTop < body.scrollTop || el.offsetTop + el.offsetHeight > body.scrollTop + body.clientHeight) {
      body.scrollTop = el.offsetTop - body.clientHeight / 3;
    }
  }
  async function renderThumb(d, n, btn) {
    if (d.thumbs.has(n)) return;
    d.thumbs.set(n, null);
    var frame = btn.querySelector('.vw-thumb-frame');
    var W = 120;
    var c = document.createElement('canvas');
    try {
      if (d.kind === 'image') {
        var s = pageSize(d, 1);
        c.width = W; c.height = Math.round(W * s.h / s.w);
        var cx = c.getContext('2d');
        cx.translate(c.width / 2, c.height / 2); cx.rotate(d.rotation * Math.PI / 180);
        var dw = d.rotation % 180 ? c.height : c.width, dh = d.rotation % 180 ? c.width : c.height;
        cx.drawImage(d.img, -dw / 2, -dh / 2, dw, dh);
      } else {
        var page = await d.pdf.getPage(n);
        var v1 = page.getViewport({ scale: 1, rotation: (page.rotate + d.rotation) % 360 });
        var vp = page.getViewport({ scale: W / v1.width, rotation: (page.rotate + d.rotation) % 360 });
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
        await page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp }).promise;
        if (d.numPages > 20) page.cleanup();
      }
    } catch (e) { d.thumbs.delete(n); return; }
    if (active !== d || !btn.isConnected) { freeCanvas(c); d.thumbs.delete(n); return; }
    frame.style.aspectRatio = c.width + ' / ' + c.height;
    frame.appendChild(c);
    d.thumbs.set(n, c);
    if (d.thumbs.size > MAX_THUMBS) {
      Array.from(d.thumbs.keys()).sort(function (a, b) { return Math.abs(b - d.page) - Math.abs(a - d.page); })
        .slice(0, d.thumbs.size - MAX_THUMBS).forEach(function (k) {
          var old = d.thumbs.get(k);
          if (old && old.parentNode) old.parentNode.removeChild(old);
          freeCanvas(old);
          d.thumbs.delete(k);
        });
    }
  }
  async function renderOutline(d, body) {
    if (d.kind !== 'pdf') { noOutline(body); return; }
    if (d.outline === null) {
      try { d.outline = (await d.pdf.getOutline()) || []; } catch (e) { d.outline = []; }
      if (sideTab !== 'outline' || active !== d) return;
    }
    if (!d.outline.length) { noOutline(body); return; }
    var tree = document.createElement('div');
    tree.className = 'vw-outline no-translate';
    tree.setAttribute('role', 'tree');
    function build(items, parent, depth) {
      items.forEach(function (it) {
        var row = document.createElement('div');
        row.className = 'vw-ol-item';
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'vw-ol-btn';
        b.style.paddingInlineStart = (0.6 + depth * 1.1) + 'em';
        b.setAttribute('role', 'treeitem');
        b.textContent = it.title || '…';
        b.addEventListener('click', function () { jumpToDest(d, it.dest); });
        row.appendChild(b);
        parent.appendChild(row);
        if (it.items && it.items.length) build(it.items, parent, depth + 1);
      });
    }
    build(d.outline, tree, 0);
    body.appendChild(tree);
  }
  function noOutline(body) {
    var p = document.createElement('p');
    p.className = 'vw-side-empty';
    p.textContent = t('אין תוכן עניינים במסמך הזה');
    body.appendChild(p);
  }
  async function jumpToDest(d, dest) {
    try {
      if (typeof dest === 'string') dest = await d.pdf.getDestination(dest);
      if (!Array.isArray(dest)) return;
      var ref = dest[0];
      var idx = typeof ref === 'number' ? ref : await d.pdf.getPageIndex(ref);
      goTo(d, idx + 1);
    } catch (e) { /* a broken link in the outline */ }
  }

  // ------------------------------------------------------------------ find in document
  var find = { open: false, q: '', ignore: true, hits: [], idx: -1, scanning: null, gen: 0 };
  function normalize(s, ignore) {
    var out = '', map = [];
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ignore && NIKUD.test(ch)) continue;
      out += ch.toLowerCase();
      map.push(i);
    }
    return { s: out, map: map };
  }
  // Many Hebrew PDFs keep their text in visual order (reversed), so the
  // reversed query is searched too.
  function matchesIn(ns) {
    var q = find.nq, out = [];
    if (!q) return out;
    var rev = /[\u0590-\u05FF]/.test(q) && q.length > 1 ? q.split('').reverse().join('') : '';
    [q, rev === q ? '' : rev].forEach(function (x) {
      if (!x) return;
      var i = ns.indexOf(x);
      while (i >= 0) { out.push(i); i = ns.indexOf(x, i + x.length); }
    });
    return out.sort(function (a, b) { return a - b; });
  }
  async function pageText(d, n) {
    if (d.texts[n - 1] !== undefined) return d.texts[n - 1];
    var page = await d.pdf.getPage(n);
    var tc = await page.getTextContent();
    var s = tc.items.filter(function (it) { return it.str !== undefined; }).map(function (it) { return it.str; }).join('');
    d.texts[n - 1] = s;
    if (d.numPages > 20) page.cleanup();
    return s;
  }
  function openFind() {
    find.open = true;
    $('vwFind').hidden = false;
    $('vwFindBtn').setAttribute('aria-pressed', 'true');
    var i = $('vwFindInput');
    i.focus();
    i.select();
    schedule();
  }
  function closeFind() {
    find.open = false;
    find.gen++;
    $('vwFind').hidden = true;
    $('vwFindBtn').setAttribute('aria-pressed', 'false');
    clearHighlights();
    view.focus();
  }
  async function startSearch() {
    var d = active, q = $('vwFindInput').value;
    var gen = ++find.gen;
    find.q = q;
    find.ignore = $('vwFindNikud').checked;
    find.hits = [];
    find.idx = -1;
    find.doc = d;
    find.done = false;
    clearHighlights();
    updateFindCount(false);
    if (!d || !q.trim() || d.kind !== 'pdf') { find.done = true; updateFindCount(true); return; }
    var nq = normalize(q, find.ignore).s;
    find.nq = nq;
    find.scanning = (async function () {
      for (var n = 1; n <= d.numPages; n++) {
        if (gen !== find.gen) return;
        var s;
        try { s = await pageText(d, n); } catch (e) { continue; }
        matchesIn(normalize(s, find.ignore).s).forEach(function (m, k) { find.hits.push({ page: n, k: k }); });
        if (n % 10 === 0) updateFindCount(false);
      }
      if (gen === find.gen) { find.done = true; updateFindCount(true); }
    })();
    await find.scanning;
  }
  function updateFindCount(done) {
    var el = $('vwFindCount');
    if (!find.q || !find.q.trim()) { el.textContent = ''; return; }
    if (!find.hits.length) { el.textContent = done ? t('לא נמצא') : t('מחפש…'); return; }
    el.textContent = (find.idx >= 0 ? (find.idx + 1) + ' / ' : '') + find.hits.length + (done ? '' : '…');
  }
  async function findStep(dir) {
    var d = active;
    if (!d) return;
    var q = $('vwFindInput').value;
    if (q !== find.q || $('vwFindNikud').checked !== find.ignore || find.doc !== d) {
      startSearch();
      await waitFor(function () { return find.hits.length > 0 || !find.q.trim(); }, find.scanning);
    }
    if (!find.hits.length) { updateFindCount(true); return; }
    var i;
    if (find.idx < 0) {
      i = 0;
      for (var j = 0; j < find.hits.length; j++) if (find.hits[j].page >= d.page) { i = j; break; }
      if (dir < 0) i = (i - 1 + find.hits.length) % find.hits.length;
    } else i = (find.idx + dir + find.hits.length) % find.hits.length;
    find.idx = i;
    updateFindCount(!!find.done);
    var hit = find.hits[i];
    if (hit.page !== d.page || !d.boxes[hit.page - 1].querySelector('.vw-hit-cur')) goTo(d, hit.page);
    highlightAll();
    scrollToCurrentHit();
  }
  function waitFor(cond, p) {
    return new Promise(function (res) {
      var timer = setInterval(function () { if (cond()) { clearInterval(timer); res(); } }, 40);
      Promise.resolve(p).then(function () { clearInterval(timer); res(); });
    });
  }
  function clearHighlights() {
    Array.prototype.forEach.call(view.querySelectorAll('.vw-text-layer [data-hit]'), function (sp) {
      sp.textContent = sp.dataset.hit;
      delete sp.dataset.hit;
    });
  }
  function highlightAll() {
    var d = active;
    if (!d) return;
    clearHighlights();
    d.live.forEach(function (r, n) { if (r.text) highlightPage(d, n); });
  }
  function highlightPage(d, n) {
    var r = d.live.get(n);
    if (!r || !r.text || !find.nq) return;
    var strs = r.text.strs, divs = r.text.divs;
    var raw = strs.join('');
    var norm = normalize(raw, find.ignore);
    var starts = matchesIn(norm.s);
    if (!starts.length) return;
    var offs = [], o = 0;
    strs.forEach(function (s) { offs.push(o); o += s.length; });
    var cur = find.idx >= 0 ? find.hits[find.idx] : null;
    var marks = new Map();
    starts.forEach(function (st, k) {
      var a = norm.map[st], b = norm.map[st + find.nq.length - 1];
      var isCur = !!(cur && cur.page === n && cur.k === k);
      for (var x = 0; x < divs.length; x++) {
        var s0 = offs[x], s1 = s0 + strs[x].length - 1;
        if (s1 < a || s0 > b) continue;
        if (!marks.has(x)) marks.set(x, []);
        marks.get(x).push({ from: Math.max(a, s0) - s0, to: Math.min(b, s1) - s0 + 1, cur: isCur });
      }
    });
    marks.forEach(function (list, x) {
      var sp = divs[x], str = strs[x];
      if (sp.dataset.hit === undefined) sp.dataset.hit = str;
      sp.textContent = '';
      var at = 0;
      list.sort(function (p, q) { return p.from - q.from; }).forEach(function (m) {
        if (m.from < at) return;
        if (m.from > at) sp.appendChild(document.createTextNode(str.slice(at, m.from)));
        var mk = document.createElement('mark');
        mk.className = m.cur ? 'vw-hit-cur' : 'vw-hit';
        mk.textContent = str.slice(m.from, m.to);
        sp.appendChild(mk);
        at = m.to;
      });
      if (at < str.length) sp.appendChild(document.createTextNode(str.slice(at)));
    });
  }
  function scrollToCurrentHit() {
    var tries = 0;
    (function look() {
      var el = view.querySelector('.vw-hit-cur');
      if (el) {
        var r = el.getBoundingClientRect(), v = view.getBoundingClientRect();
        if (r.top < v.top + 40 || r.bottom > v.bottom - 40) view.scrollTop += r.top - v.top - view.clientHeight / 3;
        return;
      }
      if (++tries < 40) setTimeout(look, 75);
    })();
  }
  $('vwFindBtn').addEventListener('click', function () { if (find.open) closeFind(); else openFind(); });
  $('vwFindClose').addEventListener('click', closeFind);
  $('vwFindNext').addEventListener('click', function () { findStep(1); });
  $('vwFindPrev').addEventListener('click', function () { findStep(-1); });
  $('vwFindNikud').addEventListener('change', function () { find.q = null; startSearch(); });
  var findTimer = 0;
  $('vwFindInput').addEventListener('input', function () { clearTimeout(findTimer); findTimer = setTimeout(startSearch, 350); });
  $('vwFindInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); findStep(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); }
  });

  // ------------------------------------------------------------------ welcome, paste, drop
  function renderWelcome() {
    var list = $('vwWelcomeRecent');
    if (!list) return;
    list.textContent = '';
    var rec = readJSON(RECENT_KEY, []).slice(0, 6);
    $('vwWelcomeRecentBox').hidden = !rec.length;
    rec.forEach(function (r) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'vw-recent';
      b.innerHTML = r.src.type === 'book' ? ICONS.book : ICONS.page;
      var s = document.createElement('span');
      s.className = 'no-translate';
      s.textContent = r.name;
      b.appendChild(s);
      b.addEventListener('click', function () { reopenSource(r.src).catch(function () { toast(t('הקובץ כבר לא זמין. פתחו אותו שוב.')); }); });
      list.appendChild(b);
    });
    $('vwWelcomeReader').hidden = !hasHost();
    $('vwWelcomeFolder').hidden = !hasHost();
    $('vwWelcomeFind').hidden = !hasHost();
  }
  $('vwWelcomeOpen').addEventListener('click', pickFile);
  $('vwWelcomeFolder').addEventListener('click', function () { if (window.KatvanLibrary) window.KatvanLibrary.addFolder(); });
  $('vwWelcomeFind').addEventListener('click', function () { if (window.KatvanLibrary) window.KatvanLibrary.focusSearch(); });
  $('vwWelcomeReader').addEventListener('click', openFromReader);
  $('vwWelcomePaste').addEventListener('click', async function () {
    try {
      var items = await navigator.clipboard.read();
      for (var i = 0; i < items.length; i++) {
        var type = items[i].types.filter(function (x) { return /^image\//.test(x); })[0];
        if (type) { await openPasted(await items[i].getType(type)); return; }
      }
      toast(t('אין תמונה בלוח. צלמו את המסך (Win+Shift+S) ונסו שוב.'));
    } catch (e) {
      toast(t('הקישו Ctrl+V כדי להדביק את צילום המסך'));
    }
  });
  var pasteN = 0;
  function openPasted(blob) {
    pasteN++;
    return openBlob(blob, t('צילום מסך') + ' ' + pasteN + '.png');
  }
  document.addEventListener('paste', function (e) {
    if (document.body.dataset.tab !== 'docs') return;
    var tg = e.target;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (/^image\//.test(items[i].type)) { e.preventDefault(); openPasted(items[i].getAsFile()); return; }
    }
  });
  var panel = $('kvPanel-docs');
  panel.addEventListener('dragover', function (e) {
    if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) { e.preventDefault(); $('vw').classList.add('drop'); }
  });
  panel.addEventListener('dragleave', function (e) { if (e.target === panel || !panel.contains(e.relatedTarget)) $('vw').classList.remove('drop'); });
  panel.addEventListener('drop', function (e) {
    $('vw').classList.remove('drop');
    var files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return;
    e.preventDefault();
    openFiles(Array.from(files).filter(function (f) { return ACCEPT.indexOf(extOf(f.name)) >= 0 || /^image\//.test(f.type); }));
  });

  // ------------------------------------------------------------------ keyboard
  document.addEventListener('keydown', function (e) {
    if (document.body.dataset.tab !== 'docs') return;
    var tg = e.target, typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable);
    if (e.key === 'Escape' && openMenu) { closeMenus(); return; }
    if (e.ctrlKey && e.shiftKey && !e.altKey) {
      var map = {
        KeyF: openFind, KeyB: function () { setZoom('width'); }, KeyH: function () { setZoom('height'); },
        Minus: function () { stepZoom(-1); }, Equal: function () { stepZoom(1); }, NumpadAdd: function () { stepZoom(1); }, NumpadSubtract: function () { stepZoom(-1); },
        BracketRight: rotate, KeyM: function () { toggleFull(); }, KeyK: function () { toggleToolbar(); },
        KeyO: function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'ocr', scope: 'page' }); },
        KeyL: function () { if (window.KatvanOCR) window.KatvanOCR.run({ mode: 'ocr', scope: 'region' }); },
      };
      if (map[e.code]) { e.preventDefault(); map[e.code](); return; }
    }
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.code === 'KeyO') { e.preventDefault(); pickFile(); return; }
    if (typing || e.ctrlKey || e.altKey || e.metaKey || !active) return;
    if (e.key === 'PageDown') { e.preventDefault(); goTo(active, active.page + 1); }
    else if (e.key === 'PageUp') { e.preventDefault(); goTo(active, active.page - 1); }
    else if (e.key === 'Home' && tg === view) { e.preventDefault(); goTo(active, 1); }
    else if (e.key === 'End' && tg === view) { e.preventDefault(); goTo(active, active.numPages); }
    else if (e.key === 'Escape' && document.body.classList.contains('kv-full')) toggleFull(false);
  });

  // ------------------------------------------------------------------ display settings (in the Settings tab)
  function renderSettings() {
    var box = $('kvViewerSettings');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('[data-vset]'), function (el) {
      var k = el.dataset.vset;
      if (el.getAttribute('role') === 'switch') el.setAttribute('aria-checked', settings[k] ? 'true' : 'false');
      else if (el.tagName === 'SELECT') el.value = settings[k];
    });
    var sw = $('vwTints');
    Array.prototype.forEach.call(sw.children, function (b) {
      b.setAttribute('aria-checked', (b.dataset.color || '') === (settings.tint || '') ? 'true' : 'false');
    });
    var hex = settings.tint || '#FFFFFF';
    $('vwTintHex').value = hex.toUpperCase();
    var rgb = hexToRgb(hex);
    $('vwTintR').value = rgb[0]; $('vwTintG').value = rgb[1]; $('vwTintB').value = rgb[2];
    $('vwTintCustom').classList.toggle('on', !!settings.tint && !TINTS.some(function (x) { return x.color === settings.tint; }));
  }
  function hexToRgb(h) {
    var m = /^#?([0-9a-f]{6})$/i.exec(h || '');
    if (!m) return [255, 255, 255];
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) { v = Math.max(0, Math.min(255, v | 0)); return (v < 16 ? '0' : '') + v.toString(16); }).join('').toUpperCase();
  }
  function setTint(c) {
    settings.tint = c && c.toUpperCase() !== '#FFFFFF' ? c.toUpperCase() : '';
    saveSettings();
    renderSettings();
    applyViewClasses();
  }
  (function () {
    var box = $('kvViewerSettings');
    if (!box) return;
    var sw = $('vwTints');
    TINTS.forEach(function (x) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'vw-swatch';
      b.setAttribute('role', 'radio');
      b.dataset.color = x.color;
      b.title = x.label;
      b.setAttribute('aria-label', x.label);
      if (x.color) b.style.setProperty('--sw', x.color);
      else b.classList.add('vw-swatch-none');
      b.addEventListener('click', function () { setTint(x.color); });
      sw.appendChild(b);
    });
    $('vwTintHex').addEventListener('change', function () {
      var v = this.value.trim();
      if (!/^#/.test(v)) v = '#' + v;
      if (/^#[0-9a-f]{6}$/i.test(v)) setTint(v); else renderSettings();
    });
    ['vwTintR', 'vwTintG', 'vwTintB'].forEach(function (id) {
      $(id).addEventListener('change', function () { setTint(rgbToHex(+$('vwTintR').value, +$('vwTintG').value, +$('vwTintB').value)); });
    });
    $('vwTintReset').addEventListener('click', function () { setTint(''); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-vset]'), function (el) {
      var k = el.dataset.vset;
      if (el.getAttribute('role') === 'switch') {
        el.addEventListener('click', function () { settings[k] = !settings[k]; saveSettings(); renderSettings(); afterSetting(k); });
      } else if (el.tagName === 'SELECT') {
        el.addEventListener('change', function () {
          var v = el.value;
          settings[k] = /^\d+(\.\d+)?$/.test(v) ? parseFloat(v) : v;
          saveSettings();
          afterSetting(k);
        });
      }
    });
    renderSettings();
  })();
  function afterSetting(k) {
    if (k === 'zoom') { docs.forEach(function (d) { d.zoom = settings.zoom; }); rerender(); if (active) saveView(active); }
    else if (k === 'rememberView') { if (active) saveView(active); }
    else if (k === 'nightWithTheme') { nightOverride = null; applyViewClasses(); }
    else if (k === 'quality' || k === 'twoUp' || k === 'noGap' || k === 'spread') { applyViewClasses(); rerender(); if (active) goTo(active, active.page, true); }
    else if (k === 'focusFrame') applyViewClasses();
  }

  // ------------------------------------------------------------------ for the OCR tab (js/ocr.js)
  function byKey(key) { return key ? findOpen(key) : active; }
  function docInfo(d) {
    return d ? { key: d.key, name: d.name, kind: d.kind, pages: d.numPages, page: d.page, error: d.error, loading: d.loading, rotation: d.rotation } : null;
  }
  // A page drawn for recognition at `dpi` (images keep their own pixels, doubled
  // when small), rotated like the view, optionally cropped to a 0..1 rectangle.
  async function ocrCanvas(key, n, dpi, rect) {
    var d = byKey(key);
    if (!d || !d.numPages || d.error) throw new Error('no document');
    var c = document.createElement('canvas');
    var ctx = c.getContext('2d', { alpha: false });
    var eff = dpi;
    if (d.kind === 'image') {
      var up = Math.max(d.img.width, d.img.height) < 1400 ? 2 : 1;
      var w = d.img.width * up, h = d.img.height * up;
      var os = capRatio(w, h, 1);
      var rot = d.rotation % 180 !== 0;
      c.width = Math.floor((rot ? h : w) * os); c.height = Math.floor((rot ? w : h) * os);
      ctx.fillStyle = 'white'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.translate(c.width / 2, c.height / 2); ctx.rotate(d.rotation * Math.PI / 180);
      var dw = rot ? c.height : c.width, dh = rot ? c.width : c.height;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(d.img, -dw / 2, -dh / 2, dw, dh);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      eff = 96 * up * os;
    } else {
      var page = await d.pdf.getPage(n);
      var vp = page.getViewport({ scale: dpi / 72, rotation: (page.rotate + d.rotation) % 360 });
      var os2 = capRatio(vp.width, vp.height, 1);
      c.width = Math.floor(vp.width * os2); c.height = Math.floor(vp.height * os2);
      ctx.fillStyle = 'white'; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp, transform: os2 !== 1 ? [os2, 0, 0, os2, 0, 0] : null }).promise;
      if (d.numPages > 20) page.cleanup();
      eff = dpi * os2;
    }
    if (!rect) return { canvas: c, dpi: eff };
    var x = Math.round(rect.x * c.width), y = Math.round(rect.y * c.height);
    var cw = Math.max(1, Math.round(rect.w * c.width)), ch = Math.max(1, Math.round(rect.h * c.height));
    var out = document.createElement('canvas');
    out.width = cw; out.height = ch;
    out.getContext('2d', { alpha: false }).drawImage(c, x, y, cw, ch, 0, 0, cw, ch);
    freeCanvas(c);
    return { canvas: out, dpi: eff };
  }
  // The text the PDF already carries (no OCR). Empty for images and scans.
  async function embeddedText(key, n) {
    var d = byKey(key);
    if (!d || !d.pdf) return '';
    var page = await d.pdf.getPage(n);
    var tc = await page.getTextContent();
    if (d.numPages > 20) page.cleanup();
    var out = '';
    tc.items.forEach(function (it) {
      if (typeof it.str !== 'string') return;
      out += it.str;
      if (it.hasEOL) out += '\n';
    });
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  // Drag a rectangle on a page; resolves {key, page, rect: 0..1} or null (Esc).
  var picking = null;
  function pickRegion() {
    if (picking) picking(null);
    if (window.Katvan) window.Katvan.select('docs', false);
    if (!active || !active.numPages) return Promise.resolve(null);
    view.classList.add('vw-picking');
    toast(t('גררו מלבן סביב הטקסט בעמוד. Esc לביטול.'));
    return new Promise(function (resolve) {
      var box = null, start = null, el = null;
      function finish(v) {
        picking = null;
        view.classList.remove('vw-picking');
        view.removeEventListener('pointerdown', down, true);
        document.removeEventListener('pointermove', move, true);
        document.removeEventListener('pointerup', up, true);
        document.removeEventListener('keydown', esc, true);
        if (el && el.parentNode) el.parentNode.removeChild(el);
        resolve(v);
      }
      function pos(e) {
        var r = box.getBoundingClientRect();
        return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)), w: r.width, h: r.height };
      }
      function draw(p) {
        var l = Math.min(start.x, p.x), tp = Math.min(start.y, p.y);
        el.style.left = l + 'px'; el.style.top = tp + 'px';
        el.style.width = Math.abs(p.x - start.x) + 'px'; el.style.height = Math.abs(p.y - start.y) + 'px';
      }
      function down(e) {
        var b = e.target.closest && e.target.closest('.vw-pg');
        if (!b || e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        box = b; start = pos(e);
        el = document.createElement('div');
        el.className = 'vw-pick-rect';
        box.appendChild(el);
        draw(start);
        document.addEventListener('pointermove', move, true);
        document.addEventListener('pointerup', up, true);
      }
      function move(e) { if (box) { e.preventDefault(); draw(pos(e)); } }
      function up(e) {
        var p = pos(e);
        var w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y);
        if (w < 8 || h < 8) { toast(t('האזור קטן מדי')); return finish(null); }
        finish({
          key: active.key, page: +box.dataset.page,
          rect: { x: Math.min(start.x, p.x) / p.w, y: Math.min(start.y, p.y) / p.h, w: w / p.w, h: h / p.h },
        });
      }
      function esc(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); } }
      picking = finish;
      view.addEventListener('pointerdown', down, true);
      document.addEventListener('keydown', esc, true);
    });
  }

  // Page context menu: copy, library search, extract / recognize.
  (function () {
    var m = document.createElement('div');
    m.className = 'vw-menu';
    m.id = 'vwPageMenu';
    m.setAttribute('role', 'menu');
    m.hidden = true;
    $('vw').appendChild(m);
    m.addEventListener('click', function (e) { e.stopPropagation(); });
    m.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeMenus(); view.focus(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var items = Array.prototype.slice.call(m.querySelectorAll('button'));
      var i = items.indexOf(document.activeElement);
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    });
    view.addEventListener('contextmenu', function (e) {
      var b = e.target.closest && e.target.closest('.vw-pg');
      if (!b || !active) return;
      e.preventDefault();
      closeMenus();
      var n = +b.dataset.page;
      var sel = String(window.getSelection ? window.getSelection() : '').trim();
      var O = window.KatvanOCR;
      m.textContent = '';
      if (sel) {
        m.appendChild(menuItem('העתקה', 'copy', function () { copyText(sel); }));
        m.appendChild(menuItem('חיפוש הבחירה בספרייה', 'find', function () { if (window.__katvanDictation) window.__katvanDictation.search(sel); }));
      }
      if (O) {
        m.appendChild(menuItem(fmt('חילוץ הטקסט של עמוד {}', [n]), 'text', function () { O.run({ mode: 'extract', scope: 'page', page: n }); }));
        m.appendChild(menuItem(fmt('זיהוי טקסט בעמוד {}', [n]), 'text', function () { O.run({ mode: 'ocr', scope: 'page', page: n }); }));
        m.appendChild(menuItem('זיהוי טקסט באזור מסומן', 'text', function () { O.run({ mode: 'ocr', scope: 'region' }); }));
        m.appendChild(menuItem(fmt('זיהוי כתב יד בעמוד {}', [n]), 'text', function () { O.run({ mode: 'hw', scope: 'page', page: n }); }));
      }
      if (!m.children.length) return;
      m.hidden = false;
      openMenu = { btn: view, menu: m };
      var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
      m.style.left = Math.round(Math.max(8, Math.min(vw - m.offsetWidth - 8, e.clientX))) + 'px';
      m.style.top = Math.round(Math.max(8, Math.min(vh - m.offsetHeight - 8, e.clientY))) + 'px';
      m.firstChild.focus({ preventScroll: true });
    });
  })();
  async function copyText(s) {
    try { await navigator.clipboard.writeText(s); toast(t('הועתק')); }
    catch (e) {
      var ta = document.createElement('textarea');
      ta.value = s; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(t('הועתק')); } catch (x) { /* nothing more to try */ }
      ta.remove();
    }
  }

  // ------------------------------------------------------------------ hooks
  var booted = false;
  window.KatvanViewer = {
    boot: function () {
      if (booted) return;
      booted = true;
      applyViewClasses();
      renderWelcome();
      restoreTabs();
    },
    theme: function () { applyViewClasses(); },
    shown: function () {
      if (active && typeof active.zoom !== 'number') rerender();
      else schedule();
    },
    renderSettings: renderSettings,
    openFromReader: openFromReader,
    openFolderFile: openFolderFile,
    openBook: openBook,
    showSide: function (tab) { sideTab = tab; if ($('vwSide').hidden) toggleSide(true); else renderSide(); },
    refreshWelcome: function () { renderWelcome(); },
    current: function () { return docInfo(active); },
    info: function (key) { return docInfo(byKey(key)); },
    goTo: function (key, n) { var d = byKey(key); if (d) { activate(d); goTo(d, n); } },
    ocrCanvas: ocrCanvas,
    embeddedText: embeddedText,
    pickRegion: pickRegion,
    textPanel: toggleTextPanel,
    marks: setMarks,
    lightMark: lightMark,
    _state: function () {
      return {
        docs: docs.map(function (d) { return { name: d.name, pages: d.numPages, page: d.page, scale: d.scale, zoom: d.zoom, rotation: d.rotation, live: d.live.size, error: d.error }; }),
        active: active ? docs.indexOf(active) : -1,
        canvases: view.querySelectorAll('canvas').length,
        maxCanvasPx: Array.prototype.reduce.call(view.querySelectorAll('canvas'), function (m, c) { return Math.max(m, c.width * c.height); }, 0),
        find: { hits: find.hits.length, idx: find.idx },
        mode: mode, night: isNight(),
        marks: view.querySelectorAll('.vw-mark').length,
        lit: view.querySelectorAll('.vw-mark.vw-lit').length,
      };
    },
  };
  if (window.Otzaria && typeof window.Otzaria.on === 'function') {
    window.Otzaria.on('plugin.page_opened', function (data) {
      var p = data && data.param;
      if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = { action: p }; } }
      if (!p) return;
      if (p.action === 'openCurrentPdf' || p.action === 'open-current') {
        if (window.Katvan) window.Katvan.select('docs', false);
        openFromReader();
      } else if (p.bookUid || p.id != null) {
        if (window.Katvan) window.Katvan.select('docs', false);
        openBook({ bookUid: p.bookUid, id: p.id, name: p.book || p.name }, p.page || 1).catch(function () { toast(t('לא ניתן לפתוח את הספר')); });
      }
    });
  }
  if (settings.sideOnStart) toggleSide(true);
  setMode('select');
  renderTabs();
  applyViewClasses();
})();
