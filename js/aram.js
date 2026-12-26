/* 26/12/2026 — לשונית ״ארמית״ (בתוסף ״קונקורדנציה״ בלבד, במקום ״לועזיות״): כל המילים שבתלמוד הבבלי ובירושלמי,
   ומילוני הארמית־עברית של אוצריא. הנתונים: data/aram.js (tools/build_aram.py), נטענים רק כשצריך.
   החיבור ל-js/app.js — ב-tools/build-variant.js. */
(function () {
  "use strict";
  const K = window.KKA, D = K.D, esc = K.esc, call = K.call, $ = s => document.querySelector(s), nf = n => Number(n || 0).toLocaleString("he");
  const LET = [..."אבגדהוזחטיכלמנסעפצקרשת"], PAGE = 120, uf = KK.unfinal;
  const PRE = ["ו", "ד", "ה", "ב", "ל", "כ", "מ", "ש", "א", "וד", "וה", "וב", "ול", "וכ", "ומ", "וש", "דב", "דל", "דכ", "דמ", "דה", "אד", "מד", "כד", "בד", "לד", "וא"];
  let R = null, P = null, G = new Map(); const F = { let: "", src: "", def: "", dir: "ah", sort: "ab", shown: PAGE };
  function load() {
    return P || (P = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "data/aram.js"; s.onload = ok; s.onerror = () => { P = null; no(new Error("data/aram.js")); }; document.head.appendChild(s); }).then(() => {
      const A = window.KK_ARAM, m = new Map();
      for (const l of A.w.split("|")) { const [w, b, rb, y, ry] = l.split("~"); m.set(w, { w, b: +b, rb, y: +y, ry }); }
      for (const w of Object.keys(A.d)) if (!m.has(w)) m.set(w, { w, b: 0, rb: "", y: 0, ry: "" });
      A.w = ""; const all = [...m.values()].sort((a, b) => a.w < b.w ? -1 : 1); R = { m, d: A.d, src: A.src, books: A.books, all, nb: all.filter(x => x.b).length, ny: all.filter(x => x.y).length }; return R; }));
  }
  /* פירושים: מן המילונים; מילה עם אות שימוש — לפי הבסיס (משוער); ואם אין — מן הקונקורדנציה לתנ״ך */
  function gloss(w) {
    if (G.has(w)) return G.get(w);
    const heb = k => { const e = D.map.get(k); return ((e && e.s) || []).filter(x => x[1] && !/^(ניתוחים אפשריים|מילה שאינה|אין לה ערך)/.test(x[1])).slice(0, 2).map(x => ({ nk: x[0], d: K.plain(x[1]), src: String(x[2] || "").split(" · ")[0] })); };
    /* מילה שיש לה רק תרגום מאונקלוס (״אמר״ = שה) — הפירוש הרגיל שלה קודם */
    const of = k => { const a = (R.d[k] || []).map(([nk, d, s]) => ({ nk, d, src: R.src[s] })); return a.some(x => !/אונקלוס/.test(x.src)) ? a : heb(k).concat(a); };
    let g = of(w);
    if (!g.length && !/["' ]/.test(w)) for (const p of PRE) { if (!w.startsWith(p) || w.length - p.length < 3) continue; const b = w.slice(p.length), x = of(b); if (x.length) { g = x.map(y => ({ ...y, pre: p, base: b })); break; } }
    G.set(w, g); return g;
  }
  const refT = r => { const i = r.indexOf("."); return R.books[+r.slice(0, i)].replace("תלמוד ירושלמי", "ירושלמי") + " " + r.slice(i + 1).replace(",", ", "); };
  const cnt = x => [x.b ? "בבלי " + nf(x.b) : "", x.y ? "ירושלמי " + nf(x.y) : "", !x.b && !x.y ? "במילון בלבד" : ""].filter(Boolean).join(" · ");
  const short = g => g.length ? (g[0].pre ? `(${g[0].pre} + ${g[0].base}) ` : "") + [...new Set(g.map(x => x.d))].slice(0, 3).join(" · ") : "";
  const sel = (id, o, v) => `<select id="${id}">${o.map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("")}</select>`;
  const fail = () => { $("#out").innerHTML = `<p class="hint">רשימת המילים הארמיות לא נטענה. סגרו את התוסף ופתחו אותו שוב.</p>`; };
  let seq = 0;
  async function show(more) {
    const my = ++seq; K.setMode("loaz"); $("#out").classList.add("wide"); if (!R) $("#out").innerHTML = `<p class="hint">טוען את המילים הארמיות…</p>`;
    try { await load(); } catch (e) { return fail(); } if (my !== seq) return;
    if (!more) F.shown = PAGE; const q = KK.norm($("#q").value || ""), qu = uf(q);
    let L = R.all.filter(x => (!F.let || uf(x.w[0]) === F.let || q) && (!F.src || (F.src === "b" ? x.b : F.src === "y" ? x.y : R.d[x.w])) && (!q || (F.dir === "ah" ? uf(x.w).startsWith(qu) : (R.d[x.w] || []).some(g => (" " + KK.norm(g[1])).includes(" " + q)))) && (!F.def || !!gloss(x.w).length === (F.def === "1")));
    if (F.sort === "n") L = [...L].sort((a, b) => b.b + b.y - a.b - a.y);
    else if (q) L = [...L].sort((a, b) => (F.dir === "ah" ? (uf(b.w) === qu) - (uf(a.w) === qu) : R.d[b.w].some(g => KK.norm(g[1]) === q) - R.d[a.w].some(g => KK.norm(g[1]) === q)));
    const part = L.slice(0, F.shown);
    $("#out").innerHTML = `<div class="allhead"><h2>ארמית ולשון התלמוד</h2></div>
      <div class="fbar"><div class="az"><button class="chip ${F.let ? "" : "pri"}" data-arl="">הכל</button>${LET.map(l => `<button class="chip ${l === F.let ? "pri" : ""}" data-arl="${l}">${l}</button>`).join("")}</div>
      <div class="chips">${sel("ardir", [["ah", "חיפוש: מארמית לעברית"], ["ha", "חיפוש: מעברית לארמית"]], F.dir)}${sel("arsrc", [["", "כל המקורות"], ["b", "תלמוד בבלי"], ["y", "תלמוד ירושלמי"], ["d", "המילון הארמי־עברי"]], F.src)}${sel("ardef", [["", "פירוש: הכל"], ["1", "עם פירוש"], ["0", "בלי פירוש"]], F.def)}${sel("arsort", [["ab", "לפי האל״ף־בי״ת"], ["n", "לפי מספר המופעים"]], F.sort)}<span class="note">${nf(L.length)} מילים</span></div></div>
      <p class="note">כל המילים שבתלמוד הבבלי (${nf(R.nb)}) ובתלמוד הירושלמי (${nf(R.ny)}), גם אלה שבלשון הקודש, עם מספר המופעים והמקום הראשון; והמילונים הארמיים־עבריים שבאוצריא (${nf(Object.keys(R.d).length)} ערכים).</p>
      <div class="tiles">${part.map(x => `<button class="tile" data-arw-go="${esc(x.w)}"><b>${esc(x.w)}</b><small>${esc(short(gloss(x.w)))}</small><small>${esc(cnt(x))}</small></button>`).join("") || `<p class="hint">אין מילה כזאת.${F.dir === "ah" ? " אפשר לחפש גם מעברית לארמית." : ""}</p>`}</div>${L.length > part.length ? `<p class="chips"><button class="chip pri" id="armore">הצג עוד (${nf(L.length - part.length)})</button></p>` : ""}`;
    for (const [id, k] of [["#ardir", "dir"], ["#arsrc", "src"], ["#ardef", "def"], ["#arsort", "sort"]]) $(id).onchange = e => { F[k] = e.target.value; show(); };
    const mb = $("#armore"); if (mb) mb.onclick = () => { F.shown += PAGE; show(true); };
  }
  function body(x) {
    const g = gloss(x.w), row = (t, n, r) => n ? `<div class="mrow"><span class="mlab">${t}</span><span class="chips"><span>${n === 1 ? "מופע אחד:" : nf(n) + " מופעים · ראשון:"}</span><button class="chip" data-aref="${esc(r)}" data-arq="${esc(x.w)}">${esc(refT(r))}</button></span></div>` : "";
    return (g.length ? `<div class="senses">${g.map(s => `<div class="sense"><div class="sbody">${s.pre ? `<small class="note">${esc(s.pre)} + ${esc(s.base)} (משוער)</small> ` : ""}${s.nk ? `<b>${esc(s.nk)}</b> — ` : ""}${esc(s.d)}<span class="src">מקור: ${esc(s.src)}</span></div></div>`).join("")}</div>` : `<p class="note">אין פירוש למילה הזאת במילונים.</p>`)
      + row("תלמוד בבלי", x.b, x.rb) + row("תלמוד ירושלמי", x.y, x.ry);
  }
  function page(w) {
    const x = R.m.get(w); K.setMode("loaz"); const near = R.all.indexOf(x), nb = R.all.slice(Math.max(0, near - 4), near).concat(R.all.slice(near + 1, near + 5));
    $("#out").innerHTML = `<p class="chips"><button class="chip" id="arback">→ לכל המילים הארמיות</button></p><div class="hero"><h2>${esc(w)}</h2></div>${body(x)}
      <div class="row inl"><b>קישורים</b><div class="chips"><button class="chip pri" data-srch="${esc(w)}">כל המופעים בספריית אוצריא</button>${D.map.has(w) || D.lex._tnk().has(w) ? `<button class="chip" data-go="${esc(w)}">הערך בקונקורדנציה לתנ״ך</button>` : ""}</div></div>
      <div class="row"><b>מילים סמוכות</b><div class="chips">${nb.map(y => `<button class="chip" data-arw-go="${esc(y.w)}">${esc(y.w)}</button>`).join("")}</div></div>`;
    $("#arback").onclick = () => show(true); window.scrollTo(0, 0);
  }
  const find = w => { const n = KK.norm(w); return R.m.has(n) ? n : R.m.has(KK.refinal(n)) ? KK.refinal(n) : ""; };
  /* מילה שאינה בתנ״ך: אם היא בתלמוד או במילון הארמי — הערך שלה; אחרת ממשיכים כרגיל */
  const inTnk = w => D.map.has(w) || D.lex._tnk().has(w);
  function tryOpen(text, other) { const my = ++seq; load().then(() => { if (my !== seq) return; const n = find(text); n ? page(n) : other(); }, () => other()); }
  /* בערך של מילה מן התנ״ך: מה שיש עליה בתלמוד ובמילון הארמי */
  async function fill(w, el) { if (!el) return; try { await load(); } catch (e) { return; } const n = find(w); if (!n || !el.isConnected) return; const x = R.m.get(n);
    const own = (R.d[n] || []).length; el.insertAdjacentHTML("beforebegin", `<div class="mindef"><h4 class="gh">בתלמוד ובמילון הארמי</h4>${own ? body(x) : body(x).replace(/^[^]*?(?=<div class="mrow">)/, "")}</div>`); }
  document.addEventListener("click", async e => { const t = e.target.closest && e.target.closest("[data-arl],[data-arw-go],[data-aref]"); if (!t) return; e.preventDefault(); const d = t.dataset;
    if ("arl" in d) { F.let = d.arl; $("#q").value = ""; return void show(); }
    if (d.arwGo) { try { await load(); } catch (er) { return fail(); } return page(d.arwGo); }
    const i = d.aref.indexOf("."), bk = R.books[+d.aref.slice(0, i)], rf = d.aref.slice(i + 1), yer = bk.startsWith("תלמוד ירושלמי");
    const f = await call("library.findBooks", { query: bk, limit: 30 }), b = ((f && f.success && f.data) || []).find(y => String(y.title).trim() === bk);
    const r = b && await call("reader.openBookAtRef", { bookId: b.bookId, type: b.type || "text", ref: yer ? "פרק " + rf.replace(",", " הלכה ") : "דף " + rf, index: 0 });
    if (!r || r.success === false) call("ui.showMessage", { message: `לא ניתן לפתוח את ${refT(d.aref)} בספרייה` }); });
  /* ניתוח של כמה מילים: מילה שלא זוהתה בתנ״ך מקבלת את הפירוש הארמי */
  new MutationObserver(async () => { const a = document.querySelectorAll("#out [data-arw]"); if (!a.length) return; try { await load(); } catch (e) { return; }
    a.forEach(el => { const n = find(el.dataset.arw); el.removeAttribute("data-arw"); if (!n) return; const g = gloss(n), x = R.m.get(n);
      el.querySelector(".sbody").innerHTML = `${esc(short(g) || "אין פירוש במילונים")}<span class="src">${esc((g[0] ? g[0].src + " · " : "") + cnt(x))}</span><button class="chip" data-arw-go="${esc(n)}">לערך</button>`; }); }).observe($("#out"), { childList: true });
  window.KKAram = { show, fill, tryOpen, inTnk, load, find, gloss };
})();
