/* 4.10.0 (#128): "הפירושים שהוספתי" — רשימה, עריכה ומחיקה של מה שהמשתמש הוסיף (ST.userDefs) ושל תיקוני שורש (ST.rootFix). לוגיקה טהורה על אובייקט ההגדרות */
(function (g) {
  const arr = v => [].concat(v || []).filter(x => x && x.d);
  const KKMine = {
    list(ST) {
      const out = [];
      for (const [w, v] of Object.entries(ST.userDefs || {})) arr(v).forEach((u, i) => out.push({ kind: "def", word: w, idx: i, d: u.d, src: u.src || "", lang: u.lang || "", root: u.root || "" }));
      for (const [w, f] of Object.entries(ST.rootFix || {})) if (f && f.r) out.push({ kind: "root", word: w, r: f.r, b: f.b || "" });
      return out;
    },
    count(ST) { return KKMine.list(ST).length; },
    /* מחזיר את ההגדרה הקודמת (לצורך הסרה מהמילון הטעון) */
    updateDef(ST, word, idx, patch) {
      const l = arr((ST.userDefs || {})[word]); if (!l[idx]) return null;
      const old = l[idx], nu = { ...old, ...patch, ts: Date.now() };
      if (!nu.d || !String(nu.d).trim()) return null;
      l[idx] = nu; ST.userDefs = { ...ST.userDefs, [word]: l }; return old;
    },
    removeDef(ST, word, idx) {
      const l = arr((ST.userDefs || {})[word]); if (!l[idx]) return null;
      const old = l.splice(idx, 1)[0], u = { ...ST.userDefs };
      if (l.length) u[word] = l; else delete u[word];
      ST.userDefs = u; return old;
    },
    updateRoot(ST, word, patch) {
      if (!ST.rootFix || !ST.rootFix[word]) return false;
      ST.rootFix = { ...ST.rootFix, [word]: { ...ST.rootFix[word], ...patch } }; return true;
    },
    removeRoot(ST, word) {
      if (!ST.rootFix || !ST.rootFix[word]) return false;
      const r = { ...ST.rootFix }; delete r[word]; ST.rootFix = r; return true;
    },
    html(ST, esc) {
      const l = KKMine.list(ST);
      if (!l.length) return `<p class="note" id="mine-empty">עדיין לא הוספתם פירושים. אפשר להוסיף מתוך ערך (״הוספת ערך״).</p>`;
      return `<div class="mine" id="mine-list">${l.map(x => x.kind === "def"
        ? `<div class="mrow" data-k="def" data-w="${esc(x.word)}" data-i="${x.idx}"><span><b>${esc(x.word)}</b> — ${esc(x.d)}<small>${esc([x.lang, x.src, x.root ? "שורש: " + x.root : ""].filter(Boolean).join(" · "))}</small></span><span class="chips"><button class="chip" data-mact="edit">עריכה</button><button class="chip" data-mact="del">מחיקה</button></span></div>`
        : `<div class="mrow" data-k="root" data-w="${esc(x.word)}"><span><b>${esc(x.word)}</b> — תיקון שורש: ${esc(x.r)}${x.b ? " · בניין: " + esc(x.b) : ""}<small>תיקון שורש/בניין</small></span><span class="chips"><button class="chip" data-mact="edit">עריכה</button><button class="chip" data-mact="del">מחיקה</button></span></div>`).join("")}</div>`;
    }
  };
  g.KKMine = KKMine; if (typeof module !== "undefined") module.exports = KKMine;
})(typeof window !== "undefined" ? window : globalThis);
