/* כתבן — the shell: the tab bar, settings, export of the transcript and
 * "what's new". The dictation tab itself is js/dictation.js, which calls
 * window.Katvan.boot / connection / theme. Classic script (WebView2 cannot load
 * ES modules from file://).
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var TAB_KEY = 'katvan.tab';
  var LINKS = {
    store: 'https://otzaria.org/plugins',
    github: 'https://github.com/CESHLOMO/live-transcribe',
    feedback: 'https://github.com/CESHLOMO/live-transcribe/issues/new?title=%D7%9B%D7%AA%D7%91%D7%9F%3A%20',
  };
  function readStr(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function writeStr(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* convenience only */ } }
  function t(s) { return window.__hltI18n ? window.__hltI18n.t(s) : s; }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  // ------------------------------------------------------------------ tabs
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.kv-tab'));
  var names = tabs.map(function (b) { return b.dataset.tab; });

  function select(name, focus) {
    if (names.indexOf(name) < 0) name = names[0];
    tabs.forEach(function (b) {
      var on = b.dataset.tab === name;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      var p = $(b.getAttribute('aria-controls'));
      if (p) p.hidden = !on;
      if (on && focus) b.focus();
      if (on && typeof b.scrollIntoView === 'function') b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    document.body.dataset.tab = name;
    writeStr(TAB_KEY, name);
    if (name === 'settings') { renderSettings(); if (window.KatvanViewer) window.KatvanViewer.renderSettings(); if (window.KatvanLibrary) window.KatvanLibrary.renderSettings(); }
    if (name === 'docs' && window.KatvanViewer) window.KatvanViewer.shown();
    if ((name === 'ocr' || name === 'export') && window.KatvanOCR) window.KatvanOCR.shown();
    if (name === 'dictation' && window.__katvanDictation) window.__katvanDictation.render();
  }

  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () { select(b.dataset.tab, false); });
    b.addEventListener('keydown', function (e) {
      var rtl = document.documentElement.dir !== 'ltr';
      var step = 0;
      if (e.key === 'ArrowLeft') step = rtl ? 1 : -1;
      else if (e.key === 'ArrowRight') step = rtl ? -1 : 1;
      if (step) {
        e.preventDefault();
        select(names[(i + step + names.length) % names.length], true);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        select(names[e.key === 'Home' ? 0 : names.length - 1], true);
      }
    });
  });
  // Ctrl+Alt+1…6 jumps to a tab from anywhere.
  document.addEventListener('keydown', function (e) {
    if (!e.ctrlKey || !e.altKey) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= names.length) { e.preventDefault(); select(names[n - 1], true); }
  });

  // ------------------------------------------------------------------ export
  function clickDictation(id) {
    var b = $(id);
    if (b && !b.disabled) { b.click(); return true; }
    return false;
  }
  $('kvSaveText').addEventListener('click', function () {
    if (!clickDictation('saveBtn')) toast(t('אין עדיין תמלול לשמור'));
  });
  $('kvCopyText').addEventListener('click', function () {
    if (!clickDictation('copyAllBtn')) toast(t('אין עדיין תמלול להעתיק'));
  });

  // ------------------------------------------------------------------ settings
  function lang() { return window.__hltI18n ? window.__hltI18n.lang() : 'he'; }
  function renderSettings() {
    Array.prototype.forEach.call(document.querySelectorAll('.kv-seg-btn[data-lang]'), function (b) {
      b.setAttribute('aria-checked', b.dataset.lang === lang() ? 'true' : 'false');
    });
    var ts = $('tsBtn'), sw = $('kvTsSwitch');
    if (ts && sw) sw.setAttribute('aria-checked', ts.getAttribute('aria-pressed') === 'false' ? 'false' : 'true');
    var d = window.__katvanDictation, on = !!(d && d.connected());
    $('kvConnDot').classList.toggle('ok', on);
    $('kvConnText').textContent = on ? 'מחוברת ופועלת'
      : ((d && d.reason()) || 'אינה פועלת — פרטים והורדה בלשונית ״תמלול״');
  }
  Array.prototype.forEach.call(document.querySelectorAll('.kv-seg-btn[data-lang]'), function (b) {
    b.addEventListener('click', function () {
      var lb = $('langBtn');
      if (b.dataset.lang !== lang() && lb) lb.click();
      renderSettings();
    });
  });
  $('kvTsSwitch').addEventListener('click', function () {
    var ts = $('tsBtn');
    if (ts) ts.click();
    renderSettings();
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-url]'), function (b) {
    if (!LINKS[b.dataset.url]) return;
    b.addEventListener('click', async function () {
      var url = LINKS[b.dataset.url];
      try {
        var r = window.Otzaria && await window.Otzaria.call('app.openUrl', { url: url });
        if (r === true || (r && r.success)) return;
      } catch (e) { /* no permission or an older Otzaria */ }
      try { await navigator.clipboard.writeText(url); toast(t('הקישור הועתק. הדביקו אותו בדפדפן.')); } catch (e) { toast(url); }
    });
  });
  // The language can also change from the top bar button.
  new MutationObserver(function () { if (document.body.dataset.tab === 'settings') renderSettings(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui-language'] });

  // ------------------------------------------------------------------ what's new
  function renderChangelog() {
    var box = $('kvChangelog'), list = window.KATVAN_CHANGELOG || [];
    box.textContent = '';
    list.forEach(function (rel) {
      var card = document.createElement('div');
      card.className = 'kv-card kv-release';
      var h = document.createElement('h2');
      var v = document.createElement('span');
      v.className = 'no-translate'; v.dir = 'ltr'; v.textContent = rel.version;
      h.appendChild(v);
      if (rel.date) { var s = document.createElement('small'); s.className = 'no-translate'; s.textContent = rel.date; h.appendChild(s); }
      card.appendChild(h);
      var ul = document.createElement('ul');
      (rel.items || []).forEach(function (x) { var li = document.createElement('li'); li.textContent = x; ul.appendChild(li); });
      card.appendChild(ul);
      box.appendChild(card);
    });
  }
  renderChangelog();
  $('kvVersion').textContent = window.KATVAN_VERSION || '';

  // ------------------------------------------------------------------ hooks for dictation.js
  window.Katvan = {
    boot: function () { renderSettings(); if (window.KatvanViewer) window.KatvanViewer.boot(); },
    theme: function () { if (window.KatvanViewer) window.KatvanViewer.theme(); },
    connection: function () { if (document.body.dataset.tab === 'settings') renderSettings(); },
    select: select,
  };

  select(readStr(TAB_KEY, 'dictation'), false);
})();
