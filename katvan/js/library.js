/* כתבן — my folders, find-by-name, the user's files in Otzaria's library search,
 * reader toolbar / context-menu / shortcut hooks and the Otzaria settings card.
 * Classic script; talks to js/viewer.js through window.KatvanViewer.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function t(s) { return window.__hltI18n ? window.__hltI18n.t(s) : s; }
  function fmt(s, a) { var i = 0; return t(s).replace(/\{\}/g, function () { return a[i++]; }); }
  function readJSON(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* convenience only */ } }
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

  var PROVIDER = 'katvan';
  var EXT = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'];
  var FOLDERS_KEY = 'katvan.lib.folders', SET_KEY = 'katvan.lib.settings', MAP_KEY = 'katvan.lib.map';
  var MAX_DEPTH = 6, MAX_FILES = 5000;
  var SHORTCUTS = [
    ['Ctrl+Alt+O', 'פתיחת ספר ה-PDF הנוכחי בכתבן (בקורא של אוצריא)'],
    ['Ctrl+Shift+F', 'חיפוש במסמך'],
    ['Ctrl+Shift+M', 'מסך מלא (הסתרת לשוניות המסמכים)'],
    ['Ctrl+Shift+K', 'הסתרה והצגה של סרגל הכלים'],
    ['Ctrl+Shift+B', 'התאמה לרוחב'],
    ['Ctrl+Shift+H', 'התאמה לגובה'],
    ['Ctrl+Shift+- / +', 'הקטנה והגדלה'],
    ['Ctrl+Shift+]', 'סיבוב העמודים'],
    ['Ctrl+Shift+O', 'זיהוי טקסט בעמוד'],
    ['Ctrl+Shift+L', 'זיהוי טקסט באזור מסומן'],
    ['Ctrl+Alt+1…6', 'מעבר בין הלשוניות'],
  ];

  // ------------------------------------------------------------------ state
  var folders = readJSON(FOLDERS_KEY, []);
  var settings = Object.assign({ provide: true, tbOpen: true, tbExtract: true }, readJSON(SET_KEY, {}));
  var offline = false;
  var index = null;           // [{f, path, name, cat}] — built lazily, dropped when folders change
  var indexing = null;
  function saveFolders() { writeJSON(FOLDERS_KEY, folders); }
  function saveSettings() { writeJSON(SET_KEY, settings); }
  function extOf(n) { var m = /\.([a-z0-9]+)$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; }
  function norm(s) { return String(s || '').toLowerCase().replace(/[֑-ׇ]/g, '').replace(/[_\-.]+/g, ' ').trim(); }

  // ------------------------------------------------------------------ folder access
  async function listFolder(f, path) {
    var d = await call('fs.listUserFolder', { folderToken: f.token, path: path || '', extensions: EXT });
    var out = (d && d.entries) || (Array.isArray(d) ? d : []);
    return out.map(function (e) {
      return { type: e.type === 'dir' || e.isDir || e.isDirectory ? 'dir' : 'file', name: e.name, path: e.path != null ? e.path : ((path ? path + '/' : '') + e.name), size: e.size };
    }).filter(function (e) { return e.type === 'dir' || EXT.indexOf(extOf(e.name)) >= 0; })
      .sort(function (a, b) { return a.type === b.type ? a.name.localeCompare(b.name, 'he') : (a.type === 'dir' ? -1 : 1); });
  }
  async function addFolder() {
    if (!hasHost()) { toast(t('הוספת תיקיות עובדת בתוך אוצריא')); return; }
    try {
      var r = await call('fs.pickUserFolder', { title: t('הוספת תיקייה לכתבן') });
      if (!r || r.cancelled || !r.folderToken) return;
      if (folders.some(function (f) { return f.token === r.folderToken; })) { toast(t('התיקייה כבר ברשימה')); return; }
      folders.push({ token: r.folderToken, name: r.name || t('תיקייה'), path: r.path || '', addedAt: Date.now() });
      saveFolders();
      changed();
      toast(fmt('התיקייה ״{}״ נוספה', [r.name || '']));
      if (window.KatvanViewer) window.KatvanViewer.showSide('files');
    } catch (e) { toast(t('לא ניתן להוסיף את התיקייה')); }
  }
  async function removeFolder(f) {
    var ok = true;
    try {
      var r = await call('ui.showConfirm', { title: t('הסרת תיקייה'), message: fmt('להסיר את ״{}״ מהרשימה? הקבצים עצמם לא יימחקו.', [f.name]) });
      ok = r === true || !!(r && (r.confirmed || r.ok || r.value));
    } catch (e) { /* no dialog: go on */ }
    if (!ok) return;
    folders = folders.filter(function (x) { return x.token !== f.token; });
    saveFolders();
    try { await call('fs.revokeFolder', { folderToken: f.token }); } catch (e) { /* cleanup only */ }
    changed();
  }
  async function showInfo(f, path, name) {
    try {
      var s = await call('fs.stat', { folderToken: f.token, path: path });
      var size = s && s.size != null ? s.size : null;
      toast(name + (size != null ? ' · ' + (size > 1048576 ? (size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(size / 1024)) + ' KB') : ''));
    } catch (e) { toast(name); }
  }

  // ------------------------------------------------------------------ crawl (search + library)
  async function crawl(limit) {
    var out = [];
    for (var i = 0; i < folders.length && out.length < limit; i++) {
      var f = folders[i];
      var queue = [{ path: '', depth: 0, cat: [f.name] }];
      while (queue.length && out.length < limit) {
        var cur = queue.shift(), list;
        try { list = await listFolder(f, cur.path); } catch (e) { continue; }
        for (var j = 0; j < list.length && out.length < limit; j++) {
          var en = list[j];
          if (en.type === 'dir') { if (cur.depth < MAX_DEPTH) queue.push({ path: en.path, depth: cur.depth + 1, cat: cur.cat.concat(en.name) }); continue; }
          out.push({ f: f, path: en.path, name: en.name, cat: cur.cat });
        }
      }
    }
    return out;
  }
  function getIndex() {
    if (index) return Promise.resolve(index);
    if (!indexing) indexing = crawl(MAX_FILES).then(function (r) { index = r; indexing = null; return r; }, function () { indexing = null; return []; });
    return indexing;
  }
  function changed() {
    index = null; indexing = null;
    if (window.KatvanViewer) { window.KatvanViewer.refreshWelcome(); }
    renderSettingsCard();
    if (sideBody && sideBody.isConnected) renderSide(sideBody);
    syncLibrary();
  }

  // ------------------------------------------------------------------ side panel: files
  var sideBody = null, query = '';
  var expanded = {};
  function open(f, path, name) {
    if (!window.KatvanViewer) return;
    if (window.Katvan) window.Katvan.select('docs', false);
    window.KatvanViewer.openFolderFile(f.token, path, name).catch(function () { toast(fmt('לא ניתן לפתוח את {}', [name])); });
  }
  function row(cls, label, icon) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'vw-file ' + cls;
    var s = document.createElement('span');
    s.className = 'no-translate';
    s.textContent = label;
    if (icon) { var i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); i.textContent = icon; b.appendChild(i); }
    b.appendChild(s);
    return b;
  }
  function renderSide(body) {
    sideBody = body;
    body.textContent = '';
    var tools = document.createElement('div');
    tools.className = 'vw-files-tools';
    var inp = document.createElement('input');
    inp.type = 'search';
    inp.id = 'vwFilesSearch';
    inp.className = 'vw-find-input';
    inp.placeholder = t('חיפוש קובץ לפי שם');
    inp.setAttribute('aria-label', t('חיפוש קובץ לפי שם'));
    inp.value = query;
    tools.appendChild(inp);
    var add = document.createElement('button');
    add.type = 'button';
    add.className = 'kv-btn kv-btn-tonal';
    add.textContent = t('הוספת תיקייה');
    add.addEventListener('click', addFolder);
    tools.appendChild(add);
    body.appendChild(tools);
    var list = document.createElement('div');
    list.className = 'vw-files-list';
    body.appendChild(list);
    var timer = null;
    inp.addEventListener('input', function () { query = inp.value; clearTimeout(timer); timer = setTimeout(function () { renderList(list); }, 200); });
    renderList(list);
  }
  function msg(list, text) { var p = document.createElement('p'); p.className = 'vw-side-empty'; p.textContent = t(text); list.appendChild(p); }
  async function renderList(list) {
    list.textContent = '';
    if (!hasHost()) { msg(list, 'התיקיות שלי זמינות בתוך אוצריא.'); return; }
    if (!folders.length) { msg(list, 'עוד לא הוספתם תיקיות. הוסיפו תיקייה כדי לעבור בין הקבצים שלה כאן.'); return; }
    var q = norm(query);
    if (q) {
      msg(list, 'מחפש…');
      var all = await getIndex();
      if (!sideBody || norm(query) !== q) return;
      list.textContent = '';
      var words = q.split(/\s+/);
      var hits = all.filter(function (e) { var n = norm(e.name); return words.every(function (w) { return n.indexOf(w) >= 0; }); }).slice(0, 200);
      if (!hits.length) { msg(list, 'לא נמצאו קבצים.'); return; }
      hits.forEach(function (e) {
        var b = row('vw-file-hit', e.name);
        b.title = e.cat.join(' / ');
        b.addEventListener('click', function () { open(e.f, e.path, e.name); });
        list.appendChild(b);
      });
      return;
    }
    folders.forEach(function (f) { list.appendChild(folderNode(f)); });
  }
  function folderNode(f) {
    var wrap = document.createElement('div');
    wrap.className = 'vw-folder';
    var head = document.createElement('div');
    head.className = 'vw-folder-head';
    var key = f.token + '|';
    var b = row('vw-folder-btn', f.name, expanded[key] ? '▾' : '▸');
    b.title = f.path || f.name;
    var kids = document.createElement('div');
    kids.className = 'vw-folder-kids';
    var loaded = false;
    function toggle() {
      expanded[key] = !expanded[key];
      b.firstChild.textContent = expanded[key] ? '▾' : '▸';
      kids.hidden = !expanded[key];
      if (expanded[key] && !loaded) { loaded = true; fill(f, '', kids); }
    }
    b.addEventListener('click', toggle);
    head.appendChild(b);
    var mb = document.createElement('button');
    mb.type = 'button';
    mb.className = 'vw-ib';
    mb.textContent = '⋯';
    mb.title = t('פעולות לתיקייה');
    mb.setAttribute('aria-label', t('פעולות לתיקייה'));
    mb.addEventListener('click', function () { folderMenu(f, mb); });
    head.appendChild(mb);
    wrap.appendChild(head);
    kids.hidden = !expanded[key];
    wrap.appendChild(kids);
    if (expanded[key]) { loaded = true; fill(f, '', kids); }
    return wrap;
  }
  async function fill(f, path, holder) {
    holder.textContent = '';
    msg(holder, 'טוען…');
    var list;
    try { list = await listFolder(f, path); } catch (e) { holder.textContent = ''; msg(holder, 'לא ניתן לקרוא את התיקייה'); return; }
    holder.textContent = '';
    if (!list.length) { msg(holder, 'אין כאן קובצי PDF או תמונות'); return; }
    list.forEach(function (en) {
      if (en.type === 'dir') {
        var key = f.token + '|' + en.path;
        var sub = document.createElement('div');
        sub.className = 'vw-folder-kids';
        sub.hidden = !expanded[key];
        var b = row('vw-folder-btn', en.name, expanded[key] ? '▾' : '▸');
        var done = false;
        b.addEventListener('click', function () {
          expanded[key] = !expanded[key];
          b.firstChild.textContent = expanded[key] ? '▾' : '▸';
          sub.hidden = !expanded[key];
          if (expanded[key] && !done) { done = true; fill(f, en.path, sub); }
        });
        holder.appendChild(b);
        holder.appendChild(sub);
        if (expanded[key]) { done = true; fill(f, en.path, sub); }
      } else {
        var fb = row('vw-file-item', en.name, '▫');
        fb.addEventListener('click', function () { open(f, en.path, en.name); });
        fb.addEventListener('contextmenu', function (ev) { ev.preventDefault(); showInfo(f, en.path, en.name); });
        holder.appendChild(fb);
      }
    });
  }
  function folderMenu(f, anchor) {
    var old = document.querySelector('.vw-folder-menu');
    if (old) old.remove();
    var menu = document.createElement('div');
    menu.className = 'vw-menu vw-folder-menu';
    menu.setAttribute('role', 'menu');
    function item(label, fn) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'vw-mi';
      b.setAttribute('role', 'menuitem');
      var s = document.createElement('span'); s.textContent = t(label); b.appendChild(s);
      b.addEventListener('click', function () { menu.remove(); fn(); });
      menu.appendChild(b);
    }
    item('הצגת הנתיב', function () { toast(f.path || f.name); });
    item('הסרת התיקייה', function () { removeFolder(f); });
    anchor.parentNode.appendChild(menu);
    menu.hidden = false;
    setTimeout(function () { document.addEventListener('click', function off() { menu.remove(); document.removeEventListener('click', off); }, { once: true }); }, 0);
  }
  function focusSearch() {
    if (window.KatvanViewer) window.KatvanViewer.showSide('files');
    setTimeout(function () { var i = $('vwFilesSearch'); if (i) i.focus(); }, 50);
  }

  // ------------------------------------------------------------------ files in Otzaria's library search
  var syncing = false;
  async function syncLibrary() {
    if (!hasHost() || syncing) return;
    syncing = true;
    try {
      var books = [], map = readJSON(MAP_KEY, { next: 1, items: {} }), used = {};
      if (settings.provide && folders.length) {
        var all = await getIndex();
        all.filter(function (e) { return extOf(e.name) === 'pdf'; }).forEach(function (e) {
          var k = e.f.token + '|' + e.path;
          var id = map.items[k] && map.items[k].id;
          if (!id) id = map.next++;
          used[k] = { id: id, token: e.f.token, path: e.path, name: e.name };
          books.push({ id: id, title: e.name.replace(/\.pdf$/i, '').slice(0, 300), categoryPath: ('/' + e.cat.join('/')).slice(0, 300) });
        });
      }
      map.items = used;
      writeJSON(MAP_KEY, map);
      await call('library.setProviderBooks', { provider: PROVIDER, books: books });
      libStatus = books.length ? fmt('{} קבצי PDF מהתיקיות שלכם מופיעים בחיפוש הספרייה', [books.length]) : '';
    } catch (e) { libStatus = t('הסנכרון לספרייה של אוצריא נכשל'); }
    syncing = false;
    var el = $('kvLibStatus');
    if (el) el.textContent = libStatus;
  }
  var libStatus = '';
  function openProvided(ev) {
    if (!ev || ev.provider !== PROVIDER) return;
    var it = null, items = readJSON(MAP_KEY, { items: {} }).items;
    Object.keys(items).forEach(function (k) { if (items[k].id === ev.id) it = items[k]; });
    if (!it) { toast(fmt('הקובץ ״{}״ לא נמצא — נסו לרענן את התיקיות', [ev.title || ''])); return; }
    try { call('plugin.openSelf', {}).catch(function () {}); } catch (e) { /* already open */ }
    open({ token: it.token }, it.path, it.name);
  }

  // ------------------------------------------------------------------ reader hooks
  function focusSelf() { if (window.Katvan) window.Katvan.select('docs', false); }
  async function openCurrent() {
    focusSelf();
    if (window.KatvanViewer) await window.KatvanViewer.openFromReader();
  }
  async function extractCurrent() {
    await openCurrent();
    if (window.KatvanOCR) { await window.KatvanOCR.run({ mode: 'extract', scope: 'page' }); if (window.Katvan) window.Katvan.select('ocr', false); }
  }
  function onToolbar(d) {
    if (!d) return;
    if (d.itemId === 'katvan-open-book-file') openCurrent();
    else if (d.itemId === 'katvan-extract-text-toolbar') extractCurrent();
  }
  function onMenu(d) { if (d && d.itemId === 'katvan-extract-text') extractCurrent(); }
  function onCommand(d) { if (d && d.command === 'openCurrentPdf') openCurrent(); }

  // ------------------------------------------------------------------ settings card
  var SWITCHES = [
    ['provide', 'showInLibrary', 'הקבצים שלי בחיפוש הספרייה של אוצריא', 'קובצי ה-PDF מהתיקיות שלכם יופיעו בחיפוש הספרייה'],
    ['tbOpen', 'tbOpen', 'כפתור ״פתח בכתבן״ בסרגל הקורא', 'פותח את ספר ה-PDF הנוכחי בכתבן, בעמוד שבו אתם נמצאים'],
    ['tbExtract', 'tbExtract', 'כפתור ״חלץ טקסט מהעמוד״ בסרגל הקורא', 'חילוץ הטקסט של העמוד הנוכחי, או זיהוי אם אין בו טקסט'],
  ];
  function setStore(key, val) { if (hasHost()) call('storage.set', { key: key, value: JSON.stringify(val) }).catch(function () {}); }
  function renderSettingsCard() {
    var c = $('kvLibSettings');
    if (!c) return;
    c.textContent = '';
    var h = document.createElement('h2'); h.textContent = t('תיקיות ואוצריא'); c.appendChild(h);
    function rowOf(label, sub) {
      var r = document.createElement('div'); r.className = 'kv-row';
      var tx = document.createElement('div'); tx.className = 'kv-row-text';
      var b = document.createElement('b'); b.textContent = t(label); tx.appendChild(b);
      if (sub) { var sp = document.createElement('span'); sp.textContent = t(sub); tx.appendChild(sp); }
      r.appendChild(tx);
      return r;
    }
    var fr = rowOf('התיקיות שלי', folders.length ? '' : 'עוד לא הוספתם תיקיות');
    var add = document.createElement('button'); add.type = 'button'; add.className = 'kv-btn kv-btn-tonal'; add.textContent = t('הוספת תיקייה');
    add.addEventListener('click', addFolder);
    fr.appendChild(add);
    c.appendChild(fr);
    folders.forEach(function (f) {
      var r = rowOf(f.name, '');
      r.firstChild.firstChild.className = 'no-translate';
      if (f.path) { var p = document.createElement('span'); p.className = 'no-translate'; p.dir = 'ltr'; p.textContent = f.path; r.firstChild.appendChild(p); }
      var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'kv-btn kv-btn-text'; rm.textContent = t('הסרה');
      rm.addEventListener('click', function () { removeFolder(f); });
      r.appendChild(rm);
      c.appendChild(r);
    });
    SWITCHES.forEach(function (s) {
      var r = rowOf(s[2], s[3]);
      var sw = document.createElement('button');
      sw.type = 'button'; sw.className = 'kv-switch'; sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', t(s[2]));
      sw.setAttribute('aria-checked', settings[s[0]] ? 'true' : 'false');
      sw.addEventListener('click', function () {
        settings[s[0]] = !settings[s[0]];
        sw.setAttribute('aria-checked', settings[s[0]] ? 'true' : 'false');
        saveSettings();
        setStore(s[1], settings[s[0]]);
        if (s[0] === 'provide') syncLibrary();
      });
      r.appendChild(sw);
      c.appendChild(r);
    });
    var st = document.createElement('p'); st.className = 'kv-small'; st.id = 'kvLibStatus'; st.textContent = libStatus; c.appendChild(st);
    var sh = document.createElement('div'); sh.className = 'kv-shortcuts';
    var sht = document.createElement('b'); sht.textContent = t('קיצורי מקלדת'); sh.appendChild(sht);
    SHORTCUTS.forEach(function (k) {
      var line = document.createElement('div'); line.className = 'kv-shortcut';
      var kk = document.createElement('kbd'); kk.className = 'no-translate'; kk.dir = 'ltr'; kk.textContent = k[0];
      var ss = document.createElement('span'); ss.textContent = t(k[1]);
      line.appendChild(kk); line.appendChild(ss); sh.appendChild(line);
    });
    c.appendChild(sh);
  }

  // ------------------------------------------------------------------ offline mode
  function applyOffline() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-url]'), function (b) { b.hidden = offline; });
    var m = $('ocModelsLink'); if (m) m.hidden = offline;
    document.body.classList.toggle('kv-offline', offline);
  }
  async function readConnectivity(c) {
    try {
      if (!c) c = await call('app.getConnectivity', {});
      if (c && typeof c.isOfflineMode === 'boolean') offline = c.isOfflineMode;
    } catch (e) { /* older Otzaria: links stay visible */ }
    applyOffline();
  }

  // ------------------------------------------------------------------ boot
  function boot() {
    renderSettingsCard();
    if (!hasHost()) return;
    var O = window.Otzaria;
    if (typeof O.on === 'function') {
      O.on('reader.toolbar_item_clicked', onToolbar);
      O.on('reader.context_menu_item_clicked', onMenu);
      O.on('app.command', onCommand);
      O.on('library.providerBook.openRequested', openProvided);
    }
    setTimeout(readConnectivity, 800);
    setStore('showInLibrary', settings.provide);
    setStore('tbOpen', settings.tbOpen);
    setStore('tbExtract', settings.tbExtract);
    if (folders.length) setTimeout(syncLibrary, 3000);
  }

  window.KatvanLibrary = {
    addFolder: addFolder,
    renderSide: renderSide,
    focusSearch: focusSearch,
    renderSettings: function () { renderSettingsCard(); readConnectivity(); },
    sync: syncLibrary,
    _state: function () { return { folders: folders.length, settings: settings, offline: offline, indexed: index ? index.length : 0 }; },
  };
  boot();
})();
