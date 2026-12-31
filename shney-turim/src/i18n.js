/* שני טורים — שפת ממשק: לפי אוצריא (ברירת מחדל), עברית או English.
   עובד בהחלפת טקסט מדויק אחרי כל ציור (MutationObserver), בלי לגעת בלוגיקה של
   קובץ התוסף, ובלי location.reload — מעבר שפה מתבצע במקום. תוכן הספר, המפרשים,
   ההערות, הכותרות ושמות הספרים/המחברים אינם מתורגמים: הם אינם מפתח במילון,
   והם גם מוחרגים במפורש דרך SKIP. */
(function () {
  'use strict';
  const KEY = 'shney-lang';
  const NS = 'SHNEY_I18N';
  let choice = 'auto';      // auto | he | en
  let lang = 'he';          // he | en  (השפה שמוחלת בפועל)
  let dict = null;
  let patterns = [];
  const ATTRS = ['data-tooltip', 'title', 'placeholder', 'aria-label'];
  /* היכן לא נוגעים: תוכן הספר והמפרשים, כותרות, שמות וטקסטים דתיים שמוצגים בעברית תמיד */
  const SKIP = 'script,style,textarea,[contenteditable],.no-i18n,'
    + '.print-page:not(.ui-page),'
    + '.toc-text,.search-result-snippet,.search-result-path,'
    + '.library-card-title,.library-card-author,.library-info-title,'
    + '.commentary-entry-content:not(.is-empty),.commentary-entry-ref,.commentary-entry-group-title,.commentary-entry-group-subtitle,'
    + '.rng-book,.rng-item,#nav-heading-title';
  const skipped = (el) => !!(el && el.closest && el.closest(SKIP));
  /* אלמנטים שמציגים שם ספר / כותרת / תיקייה: מתרגמים בהם רק את טקסטי הממשק הקבועים */
  const TITLES = '#plugin-tabs .tab>span,#toolbar-title,#drawer-pane-nav-title,#drawer-pane-headings-title,'
    + '#nav-heading-tooltip,.new-book-card span,.library-card,.library-breadcrumbs *,.commentary-picker-row-label';
  const UI_TITLES = ['שם הספר הנוכחי', 'ספר חדש', 'לא נבחר ספר', 'לא נבחר ספר עדיין', 'ספריית אוצריא', 'הצג את כל המפרשים'];
  const isContent = (el, v) => {
    if (!el || !el.matches || !el.matches(TITLES)) return false;
    const key = String(v).trim();
    if (el.matches('.commentary-picker-row-label')) return !key.startsWith('הצג את כל ');
    return !UI_TITLES.includes(key);
  };
  const origText = new WeakMap();   // צומת → הטקסט העברי המקורי
  const origAttr = new WeakMap();   // אלמנט → { attr: value מקורי }

  const norm = (x) => (/^en/i.test(String(x || '')) ? 'en' : 'he');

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
    const D = code === 'en' ? window.SHNEY_LANG_EN : null;
    dict = D && typeof D === 'object' ? D : null;
    patterns = (Array.isArray(window.SHNEY_LANG_EN_PATTERNS)) ? window.SHNEY_LANG_EN_PATTERNS : [];
    return !!dict;
  }
  function t(s) {
    if (!dict || s == null) return s;
    const str = String(s);
    const key = str.trim();
    if (!key || !/[\u05D0-\u05EA]/.test(key)) return s;
    if (Object.prototype.hasOwnProperty.call(dict, key)) return str.replace(key, dict[key]);
    for (const [re, to] of patterns) {
      const m = re.exec(key);
      if (m) {
        /* הפונקציות במילון מצפות למערך ההתאמה (m[1]...), לא לארגומנטים של String.replace */
        try {
          const out = typeof to === 'function' ? to(m) : key.replace(re, to);
          return str.replace(key, () => out);
        } catch (e) { return s; }
      }
    }
    return s;
  }

  /* ── מעבר על ה-DOM ─────────────────────────────────────────────────── */
  function fixEl(el) {
    if (!el || !el.getAttribute) return;
    let saved = origAttr.get(el);
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v == null || !v) continue;
      if (!saved) { saved = {}; origAttr.set(el, saved); }
      if (saved[a] === undefined || (v !== saved[a] && v !== t(saved[a]))) saved[a] = v;
      const nv = isContent(el, saved[a]) ? saved[a] : t(saved[a]);
      if (nv !== v) el.setAttribute(a, nv);
    }
  }
  function fixText(n) {
    let base = origText.get(n);
    if (base === undefined || (n.nodeValue !== base && n.nodeValue !== t(base))) { base = n.nodeValue; origText.set(n, base); }
    const nv = isContent(n.parentElement, base) ? base : t(base);
    if (nv !== n.nodeValue) n.nodeValue = nv;
  }
  function translateNode(root) {
    if (!dict || !root) return;
    /* צומת מנותק מהדף (מאגר הביניים של העימוד) אינו ממשק: שם יושב טקסט הספר בלי
       .print-page מעליו, ותרגום כאן היה משנה את הספר (למשל "על" ← On). אם יצורף — ייתפס שוב. */
    if (!root.isConnected) return;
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
        else if (m.type === 'attributes') { if (m.target && m.target.nodeType === 1 && !skipped(m.target)) fixEl(m.target); }
        else for (const n of m.addedNodes) translateNode(n);
      }
    });
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  function styleOnce() {
    if (document.getElementById('shney-i18n-css')) return;
    const s = document.createElement('style');
    s.id = 'shney-i18n-css';
    s.textContent = [
      /* עמודי הספר, המפרשים, ההערות, הכותרות ותוצאות החיפוש נשארים בכיווניות עברית */
      'html[lang="en"] .print-page{direction:rtl;text-align:justify;}',
      /* עמודי ההודעות של התוסף עצמו (טעינה/שגיאה/בחר ספר) הם ממשק באנגלית */
      'html[lang="en"] .print-page.ui-page{direction:ltr;text-align:center;}',
      'html[lang="en"] .commentary-picker-row{gap:0.5em;padding-inline:0.5em;}',
      'html[lang="en"] .rng-overlay{direction:ltr;}',
      /* סרגל הכלים הראשי נשאר במבנה RTL של התוסף (מיקום קבוע של כפתורים וכותרות ניווט) */
      'html[lang="en"] #main-toolbar{direction:rtl;}',
      /* גם סרגל הספרייה: ב-LTR חץ "חזרה" פונה הפוך, וב-375px כפתור הרענון עלה על שדה החיפוש */
      'html[lang="en"] #new-book-toolbar{direction:rtl;}',
      'html[lang="en"] #new-book-toolbar input{direction:ltr;text-align:left;}',
      'html[lang="en"] .commentary-entry-content,html[lang="en"] .commentary-entry-ref,',
      'html[lang="en"] .commentary-entry-group-title,html[lang="en"] .commentary-entry-group-subtitle,',
      'html[lang="en"] .toc-text,html[lang="en"] .search-result-snippet,html[lang="en"] .search-result-path,',
      'html[lang="en"] .library-card-title,html[lang="en"] .library-card-author,html[lang="en"] .library-info-title,',
      'html[lang="en"] .rng-book,html[lang="en"] .rng-item,html[lang="en"] #nav-heading-title,',
      'html[lang="en"] .new-book-dedication-text,html[lang="en"] .library-breadcrumbs{',
      'direction:rtl;unicode-bidi:isolate;}',
      'html[lang="en"] .commentary-picker-row-label{unicode-bidi:plaintext;}'
    ].join('');
    (document.head || document.documentElement).appendChild(s);
  }

  let selectEl = null;
  function syncSelect() {
    if (!selectEl) selectEl = document.getElementById('setting-ui-lang');
    if (selectEl && selectEl.value !== choice) selectEl.value = choice;
  }
  function wireSelect() {
    selectEl = document.getElementById('setting-ui-lang');
    if (!selectEl || selectEl.__shneyLangWired) { syncSelect(); return; }
    selectEl.__shneyLangWired = true;
    selectEl.value = choice;
    selectEl.addEventListener('change', () => { setChoice(selectEl.value); });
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
      /* פריסות שתלויות בכיווניות (למשל מרכוז כותרת הניווט בסרגל) מחושבות מחדש */
      try { window.dispatchEvent(new Event('resize')); } catch (e) { }
      try { requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); } catch (e) { }
      syncSelect();
    } catch (e) { /* תקלה בתרגום לא מפילה את התוסף */ }
    return next === 'en';
  }

  /* ── בחירה ידנית ───────────────────────────────────────────────────── */
  function setChoice(v) {
    choice = v === 'he' || v === 'en' ? v : 'auto';
    writeChoice(choice);
    syncSelect();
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

  /* מאזין ל-plugin.boot של אוצריא: אם נשלחה שפה בבאשן והבחירה auto - מתאימים אליה */
  try {
    if (typeof Otzaria !== 'undefined' && Otzaria && typeof Otzaria.on === 'function') {
      Otzaria.on('plugin.boot', p => {
        if (choice !== 'auto') return;
        const raw = fromBoot(p);
        if (raw) detect(p);
      });
    }
  } catch (e) { }

  /* תצוגה מפוצלת: כשמחליפים שפה בחלונית אחת, גם השנייה מתעדכנת */
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    choice = readChoice();
    syncSelect();
    if (choice === 'auto') detect(); else setLang(choice);
  });

  choice = readChoice();
  const start = () => {
    wireSelect();
    if (choice === 'he') { setLang('he'); return; }
    if (choice === 'en') { setLang('en'); return; }
    detect();   // auto — לפי אוצריא; אין כאן שום reload
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
