/* 4.32.0 (madaei#1135) — כל הממשק של לשון הקודש בתוך תוסף מארח (עינים למקרא), באותו קוד: בלי מסגרת ובלי מעבר לעמוד אחר.
   הממשק חי ב-Shadow DOM, ולכן הסגנונות והמזהים שלו אינם נוגעים בעמוד המארח ולהפך. הקבצים שב-js/ מקבלים מכאן "מסמך":
   חיפוש אלמנטים ואירועים — בתוך ה-shadow; יצירת אלמנטים וכל השאר — במסמך האמיתי.
   שימוש (לפני טעינת js/core.js ואילך):  window.KLI_ENGINE = KLIHost.create(el, { css, call, getTitles })
   ואחרי הטעינה:                        KLI_API.start()  — בפתיחה הראשונה של העמוד. */
(function () {
  "use strict";
  const HTML = `<header><div class="search"><input id="q" type="text" placeholder="הקלידו מילה, ראשי תיבות או שורש…" autocomplete="off" spellcheck="false" aria-label="חיפוש">
  <button id="clr" class="ic hid" aria-label="נקה">✕</button><button id="indefs" type="button" class="indefs" aria-pressed="false" title="חיפוש גם בתוך הפירושים">🔎 גם בפירושים</button><div id="sug" class="sug hid" role="listbox"></div></div>
  <nav id="modes"><button data-m="word" class="on">מילים</button><button data-m="read" title="ספר מספריית אוצריא — כל מילה לחיצה, והפירוש בצד">ספרים</button><button data-m="root">שורשים</button><button data-m="nth">כלים</button><button data-m="syn">נרדפות</button><button data-m="loaz">לועזיות</button><button data-m="fav">מועדפים והיסטוריה</button><button data-m="rules">כללי הדקדוק</button><button data-m="books">ספרי דקדוק</button><button data-m="hist" class="hid">היסטוריה</button><button data-m="set">הגדרות</button><button data-m="about" aria-label="אודות">אודות</button></nav></header>
 <main id="out"></main>`;
  function create(el, opt) {
    const real = window.document, root = el.attachShadow({ mode: "open" });
    for (const href of opt.css || []) { const l = real.createElement("link"); l.rel = "stylesheet"; l.href = href; root.appendChild(l); }
    const head = real.createElement("div"), html = real.createElement("div"), body = real.createElement("div"), app = real.createElement("div");
    html.className = "kli-html kli-hosted"; body.className = "kli-body"; app.id = "app"; app.innerHTML = HTML; html.dir = "rtl";
    body.appendChild(app); html.appendChild(body); root.append(head, html);
    /* הקלדה בשדות של לשון הקודש לא תפעיל קיצורי מקלדת של המארח (היעד נראה לו כאלמנט העוטף ולא כשדה). Alt/Escape עוברים */
    el.addEventListener("keydown", e => { if (!e.altKey && !e.ctrlKey && !e.metaKey && e.key !== "Escape") e.stopPropagation(); });
    const own = {
      documentElement: html, body, head,
      querySelector: s => root.querySelector(s), querySelectorAll: s => root.querySelectorAll(s), getElementById: i => root.getElementById(i),
      addEventListener: (t, f, o) => (t === "visibilitychange" ? real : root).addEventListener(t, f, o),
      removeEventListener: (t, f, o) => (t === "visibilitychange" ? real : root).removeEventListener(t, f, o)
    };
    const doc = new Proxy(real, { get(t, k) {
      if (k in own) return own[k]; if (k === "activeElement") return root.activeElement;
      const v = Reflect.get(t, k, t); return typeof v === "function" ? v.bind(t) : v; } });
    return { doc, root, full: true, titles: null, call: opt.call,
      /* כתיבה וקריאה של הגדרות — בתוך האחסון של המארח, בקידומת נפרדת */
      otz: { on() { }, call: (m, p) => opt.call(m, p && typeof p === "object" && /^storage\./.test(m) && p.key ? { ...p, key: "kli." + p.key } : p) },
      top() { const s = opt.scroller || el.parentElement; if (s) s.scrollTop = 0; },
      sel() { return String((root.getSelection ? root.getSelection() : window.getSelection()) || ""); } };
  }
  window.KLIHost = { create };
})();
