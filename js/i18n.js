/* שפת ממשק ללשון הקודש: לפי אוצריא (ברירת מחדל), עברית או English.
   עובד בהחלפת טקסט מדויק אחרי כל ציור (MutationObserver), בלי לגעת בלוגיקה של app.js,
   ובלי location.reload — מעבר שפה חוזר ומתחלף במקום. תוכן המילון (ערכים, פירושים,
   מקורות) אינו מתורגם: אין לו מפתח במילון, ולכן הוא נשאר עברי כמו שהוא. */
(function () {
  'use strict';
  const KEY = 'kli-lang';
  const NS = 'KLI_I18N';
  let choice = 'auto';      // auto | he | en
  let lang = 'he';          // he | en  (השפה שמוחלת בפועל)
  let dict = null;
  let patterns = [];
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  /* היכן לא נוגעים: תוכן תורני ומילוני שמוצג בעברית תמיד */
  const SKIP = 'script,style,[contenteditable],.stext,.sbody,.nk,.pvtxt,.vq,.no-i18n,'
    /* מילים, שורשים, שמות ספרים וטקסט הספר — גם כשהם זהים למחרוזת ממשק (״כלים״, ״מילים״) */
    + '.hero h2,.wlt td:not(.s),.res,.rtw,.nw,.bsec,.toc a,.rdtoc,#rdTocList,#rdText,.rdt b,.tie,.ti>b,.tile>b,#rdSide h3';
  /* כפתור שכל תוכנו הוא המילה עצמה */
  const isWord = (el) => {
    const w = el.closest('[data-go],[data-root],[data-srch]');
    return !!w && w.textContent.trim() === (w.dataset.go || w.dataset.root || w.dataset.srch);
  };
  const skipped = (el) => !!(el && el.closest && (el.closest(SKIP) || isWord(el)));
  const origText = new WeakMap();   // צומת → הטקסט העברי המקורי
  const origAttr = new WeakMap();   // אלמנט → { attr: value מקורי }

  const norm = (x) => (/^en/i.test(String(x || '')) ? 'en' : 'he');
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function readChoice() {
    try {
      const v = localStorage.getItem(KEY);
      if (v === 'auto' || v === 'he' || v === 'en') return v;
    } catch (e) { }
    return 'auto';
  }
  function writeChoice(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { }
  }

  /* ── מילון ─────────────────────────────────────────────────────────── */
  function loadDict(code) {
    const D = code === 'en' ? window.KLI_LANG_EN : null;
    dict = D && typeof D === 'object' ? D : null;
    patterns = (dict && Array.isArray(window.KLI_LANG_EN_PATTERNS)) ? window.KLI_LANG_EN_PATTERNS : [];
    return !!dict;
  }
  function t(s) {
    if (!dict || s == null) return s;
    const str = String(s);
    const key = str.trim();
    if (!key || !/[\u05D0-\u05EA]/.test(key)) return s;
    if (Object.prototype.hasOwnProperty.call(dict, key)) return str.replace(key, dict[key]);
    for (const [re, to] of patterns) if (re.test(key)) return str.replace(key, key.replace(re, to));
    return s;
  }

  /* ── מעבר על ה-DOM ─────────────────────────────────────────────────── */
  function fixEl(el) {
    let saved = origAttr.get(el);
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v == null) continue;
      if (!saved) { saved = {}; origAttr.set(el, saved); }
      if (saved[a] === undefined || (v !== saved[a] && v !== t(saved[a]))) saved[a] = v;
      const nv = t(saved[a]);
      if (nv !== v) el.setAttribute(a, nv);
    }
  }
  function fixText(n) {
    let base = origText.get(n);
    if (base === undefined || (n.nodeValue !== base && n.nodeValue !== t(base))) { base = n.nodeValue; origText.set(n, base); }
    const nv = t(base);
    if (nv !== n.nodeValue) n.nodeValue = nv;
  }
  function translateNode(root) {
    if (!dict || !root) return;
    if (root.nodeType === 3) {
      const p = root.parentElement;
      if (p && (skipped(p) || p.closest('textarea'))) return;
      fixText(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (skipped(root)) return;
    fixEl(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 1) {
        if (skipped(n)) continue;
        fixEl(n);
      } else if (n.nodeValue && n.nodeValue.trim()) {
        const p = n.parentElement;
        if (p && (skipped(p) || p.closest('textarea'))) continue;
        fixText(n);
      }
    }
  }
  /* חזרה לעברית: מחזירים את הטקסט המקורי בלי טעינה מחדש של הדף */
  function restoreNode(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      if (origText.has(root)) root.nodeValue = origText.get(root);
      return;
    }
    if (root.nodeType !== 1) return;
    const saved = origAttr.get(root);
    if (saved) for (const a of Object.keys(saved)) root.setAttribute(a, saved[a]);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) { if (origText.has(n)) n.nodeValue = origText.get(n); continue; }
      const sv = origAttr.get(n);
      if (sv) for (const a of Object.keys(sv)) n.setAttribute(a, sv[a]);
    }
  }

  const heTitle = document.title;
  let observer = null;
  function watch() {
    if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
    observer = new MutationObserver(muts => {
      if (lang !== 'en') return;
      for (const m of muts) {
        if (m.type === 'characterData') translateNode(m.target);
        else for (const n of m.addedNodes) translateNode(n);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function styleOnce() {
    if (document.getElementById('kli-i18n-css')) return;
    const s = document.createElement('style');
    s.id = 'kli-i18n-css';
    s.textContent = 'html[lang="en"] .stext,html[lang="en"] .sbody,html[lang="en"] .nk,html[lang="en"] .pvtxt,html[lang="en"] .vq,html[lang="en"] .vq .quote,html[lang="en"] .rdbest,html[lang="en"] .bsec{ direction: rtl; text-align: right; unicode-bidi: isolate; }'
      /* תיקוני פריסה לאנגלית בלבד: כרטיסי הכפתורים נשארו מימין לשמאל; השקף בעמוד הכניסה עלה על הנקודות; תיבת החיפוש: מקום לכפתור בצד הנכון */
      + 'html[lang="en"] .hbf-card,html[lang="en"] .hbf-box{direction:ltr}html[lang="en"] .welc .wsl{flex-shrink:0}html[lang="en"] #q{padding-left:1em;padding-right:10.8em}html[lang="en"] .row.inl{flex-wrap:wrap}';
    (document.head || document.documentElement).appendChild(s);
  }

  function setLang(code) {
    const next = code === 'en' && loadDict('en') ? 'en' : 'he';
    lang = next;
    try {
      const root = document.documentElement;
      if (next === 'en') { root.setAttribute('lang', 'en'); root.setAttribute('dir', 'ltr'); styleOnce(); }
      else { root.setAttribute('lang', 'he'); root.setAttribute('dir', 'rtl'); restoreNode(document.body); }
      if (next === 'en') { translateNode(document.body); watch(); }
      document.title = next === 'en' ? t(heTitle) : heTitle;
    } catch (e) { /* תקלה בתרגום לא מפילה את התוסף */ }
    return next === 'en';
  }

  /* ── בחירה ידנית ───────────────────────────────────────────────────── */
  function setChoice(v) {
    choice = v === 'he' || v === 'en' ? v : 'auto';
    writeChoice(choice);
    if (choice === 'auto') return detect();
    return Promise.resolve(setLang(choice));
  }

  /* ── זיהוי שפת אוצריא (רק ב-auto) ─────────────────────────────────── */
  function fromBoot(p) {
    const bp = p || {};
    return (bp.app && (bp.app.language || bp.app.locale)) || bp.locale || bp.language || bp.lang || null;
  }
  let detectSeq = 0;
  async function detect(payload) {
    const my = ++detectSeq;   /* תשובה מאוחרת של זיהוי קודם לא דורסת תשובה חדשה */
    let raw = fromBoot(payload);
    if (!raw && window.Otzaria && typeof window.Otzaria.call === 'function') {
      try {
        const res = await window.Otzaria.call('app.getLocale', {});
        const d = (res && res.data) || res;
        raw = (d && (d.locale || d.language)) || (typeof d === 'string' ? d : null);
      } catch (e) { /* גרסת אוצריא בלי app.getLocale */ }
    }
    /* אוצריא קיימת ולא ענתה — נשארים עברית ולא מנחשים לפי שפת המערכת.
       רק בלי אוצריא בכלל (תצוגה מקדימה בדפדפן) משתמשים בשפת הדפדפן. */
    if (!raw && !window.Otzaria) { try { raw = navigator.language || (navigator.languages || [])[0] || null; } catch (e) { } }
    if (my !== detectSeq) return lang === 'en';
    return setLang(raw ? norm(raw) : 'he');
  }

  window[NS] = {
    get choice() { return choice; },
    get lang() { return lang; },
    setChoice,
    t,
    detect,
    reapply: () => { if (lang === 'en') translateNode(document.body); },
  };

  choice = readChoice();
  const start = () => {
    if (choice === 'he') { setLang('he'); return; }
    if (choice === 'en') { setLang('en'); return; }
    detect();   // auto — לפי אוצריא; אין כאן שום reload
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  /* שפת אוצריא מגיעה גם באירוע האתחול; בחירה ידנית גוברת */
  try {
    if (window.Otzaria && typeof window.Otzaria.on === 'function') {
      window.Otzaria.on('plugin.boot', p => { if (readChoice() === 'auto') detect(p); });
    }
  } catch (e) { }
})();
