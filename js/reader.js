/* 4.27.0 (#222) — לשונית ״ספרים״: קריאה בספר מספריית אוצריא.
   מסך ספרייה כמו באוצריא (תיקיות וספרים, נתיב, חיפוש, 🏠 חזרה לראש הספרייה), ובקריאה — כל מילה לחיצה בלי סימון:
   ריחוף מציג פירוש קצר, לחיצה פותחת בצד את הערך. ״זיהוי מדויק״ (בהגדרות הלשונית) — רק מילים עם פירוש מילוני ודאי.
   אותו מנוע זיהוי (glossSmart ב-js/app.js) משמש גם את עינים למקרא במצב הקריאה שלו. */
(function () {
  "use strict";
  const document = window.KLI_ENGINE && window.KLI_ENGINE.full ? window.KLI_ENGINE.doc : window.document; /* 4.32.0 — js/host.js */
  const I = window.KLI_INT; if (!I) return;
  const $ = (s, r) => (r || document).querySelector(s), esc = I.esc;
  const ls = { get(k, d) { try { const v = localStorage.getItem("kk.rd." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("kk.rd." + k, JSON.stringify(v)); } catch (e) { } } };
  const call = async (m, p) => { const r = await I.call(m, p); if (r && typeof r === "object" && "success" in r) { if (!r.success) throw new Error(r.error || "שגיאה"); return r.data; } return r; };
  /* 4.36.0: ראשי תיבות הם מילה אחת — גרשיים לפני האות האחרונה (רמב״ם), וגרש בסוף (וכו׳) */
  const TOK = /[\u05D0-\u05EA][\u0591-\u05BD\u05BF-\u05C7\u05D0-\u05EA]*(?:(?:["\u05F4\u201C\u201D]|''|\u05F3\u05F3)[\u05D0-\u05EA][\u0591-\u05BD\u05BF-\u05C7]*(?![\u0591-\u05C7\u05D0-\u05EA])|['\u05F3\u2019](?![\u05D0-\u05EA'\u05F3]))?/g, PTS = /[\u0591-\u05C7]/g;
  const STOP = new Set("של את על אל כי אשר לא הוא היא הם הן גם אם או עם כל זה זו זאת אין יש מה מי לו לה בו בה כן אלא רק עד אף כך כמו".split(" "));
  let cur = null, tree = null, libPath = [], view = "lib", aram = false;

  function shell() {
    const o = $("#out"); o.classList.add("wide"); document.body.classList.add("rd-on");
    o.innerHTML = `<div id="rdBar">
        <button type="button" class="chip" id="rdHome" title="ראש הספרייה">🏠 ספרייה</button>
        <b id="rdTitle">ספרים</b><span class="rdsp"></span>
        <button type="button" class="chip" id="rdToc" title="תוכן העניינים">☰ תוכן</button>
        <button type="button" class="chip" id="rdPrev" title="הקודם">‹</button><button type="button" class="chip" id="rdNext" title="הבא">›</button>
        <button type="button" class="chip" id="rdFsM" title="הקטנת גופן">א−</button><button type="button" class="chip" id="rdFsP" title="הגדלת גופן">א+</button>
        <span class="seg" id="rdExact" title="זיהוי מדויק: רק פירוש מילוני ודאי (ייתכנו השמטות). זיהוי מלא: כל מילה שיש לה פירוש כלשהו (ייתכנו טעויות)"><button type="button" data-v="0">זיהוי מלא</button><button type="button" data-v="1">זיהוי מדויק</button></span>
        <button type="button" class="chip" id="rdFlip" title="העברת החלונית לצד השני">⇄</button>
        <button type="button" class="chip" id="rdOtz" title="פתיחת המקום בקורא של אוצריא">↗ באוצריא</button>
      </div>
      <div id="rdMain"><nav id="rdTocSide" class="hid" aria-label="ניווט בספר"><div class="rdtoch"><b>ניווט בספר</b><button type="button" class="chip" id="rdTocX" title="סגירה">✕</button></div><div id="rdTocList"></div></nav><div id="rdText" tabindex="0"></div><aside id="rdSide"><p class="note">לחצו על מילה — הפירוש יופיע כאן. ריחוף מציג פירוש קצר.</p></aside></div>
      <div id="rdLib"></div><div id="rdTip" hidden></div>`;
    $("#rdHome").onclick = () => { libPath = []; showLib(); };
    $("#rdToc").onclick = () => tocSide(!!$("#rdTocSide").classList.contains("hid"));
    $("#rdTocX").onclick = () => tocSide(false);
    $("#rdTocList").addEventListener("click", ev => { const t = ev.target.closest("[data-toc]"); if (t) goTo(+t.dataset.toc); });
    $("#rdPrev").onclick = () => { if (cur) goTo(cur.s > 0 ? sectionOf(cur.s - 1)[0] : 0); };
    $("#rdNext").onclick = () => { if (cur && cur.e < cur.lines.length) goTo(cur.e); };
    $("#rdFsP").onclick = () => { ls.set("fs", Math.min(2.4, ls.get("fs", 1.25) + 0.1)); sync(); };
    $("#rdFsM").onclick = () => { ls.set("fs", Math.max(0.8, ls.get("fs", 1.25) - 0.1)); sync(); };
    $("#rdFlip").onclick = () => { ls.set("flip", !ls.get("flip", false)); sync(); };
    $("#rdExact").onclick = ev => { const b = ev.target.closest("button"); if (!b) return; const st = I.st(); st.rdExact = b.dataset.v === "1"; I.save(); sync(); hideTip(); };
    $("#rdOtz").onclick = () => { if (cur) call("reader.openBook", { bookId: cur.bookId, index: cur.i || cur.s || 0 }).catch(() => { }); };
    const tx = $("#rdText");
    tx.addEventListener("mouseover", ev => { const w = ev.target.closest && ev.target.closest(".rw"); if (w) tipFor(w); });
    tx.addEventListener("mouseout", ev => { if (ev.target.closest && ev.target.closest(".rw")) hideTip(); });
    tx.addEventListener("click", ev => { const w = ev.target.closest && ev.target.closest(".rw"); if (w) { ev.preventDefault(); openWord(w); } });
    tx.addEventListener("scroll", hideTip, { passive: true });
    $("#rdLib").addEventListener("click", libClick);
    sync();
  }
  const exact = () => !!I.st().rdExact;
  function sync() {
    const t = $("#rdText"); if (t) t.style.fontSize = ls.get("fs", 1.25) + "em";
    const m = $("#rdMain"); if (m) m.classList.toggle("flip", !!ls.get("flip", false));
    const e = $("#rdExact"); if (e) e.querySelectorAll("button").forEach(b => b.classList.toggle("on", (b.dataset.v === "1") === exact()));
    const lib = view === "lib"; [$("#rdMain"), $("#rdToc"), $("#rdPrev"), $("#rdNext"), $("#rdOtz")].forEach(x => x && x.classList.toggle("hid", lib)); const L = $("#rdLib"); if (L) L.classList.toggle("hid", !lib);
  }

  /* ---------- ספרייה ---------- */
  const bookTile = (b, sub) => `<button type="button" class="rdt book" data-b="${esc(JSON.stringify({ bookId: b.bookId || b.title, bookUid: b.bookUid, title: b.title || b.bookId, index: b.index, path: b.path || "" }))}"><span class="rdic">📖</span><b>${esc(b.title || b.bookId)}</b>${sub || b.author ? `<small>${esc(sub || b.author)}</small>` : ""}</button>`;
  async function showLib() {
    view = "lib"; sync(); $("#rdTitle").textContent = "ספרייה"; const L = $("#rdLib");
    L.innerHTML = `<div class="rdlhead"><input type="search" id="rdQ" placeholder="חיפוש ספר או מראה מקום (למשל: בראשית פרק א)…" autocomplete="off"><div id="rdCrumbs"></div></div><div id="rdLList"><p class="note">טוען את הספרייה…</p></div>`;
    let qt = null; $("#rdQ").addEventListener("input", () => { clearTimeout(qt); qt = setTimeout(drawLib, 250); });
    drawLib();
  }
  async function drawLib() {
    const qv = ($("#rdQ") || {}).value || "", q = qv.trim(), box = $("#rdLList"), cr = $("#rdCrumbs"); if (!box) return;
    if (q) {
      cr.innerHTML = ""; box.innerHTML = '<p class="note">מחפש…</p>'; let out = "";
      try { const r = await call("library.resolveRef", { ref: q, limit: 5 }); (r || []).filter(h => !h.isPdf).forEach(h => { out += bookTile({ bookId: h.bookId, bookUid: h.bookUid, title: h.title, index: h.index }, h.ref || "מראה מקום"); }); } catch (e) { }
      try { const f = await call("library.findBooks", { query: q, limit: 40 }); (f || []).filter(b => !b.type || b.type === "text").forEach(b => { out += bookTile(b); }); } catch (e) { }
      if ((($("#rdQ") || {}).value || "").trim() !== q) return;
      box.innerHTML = out ? `<div class="rdgrid">${out}</div>` : '<p class="note">לא נמצא ספר.</p>'; return;
    }
    let head = "";
    if (!libPath.length) {
      const rec = ls.get("recent", []); if (rec.length) head += `<h4>נפתחו לאחרונה</h4><div class="rdgrid">${rec.map(b => bookTile(b)).join("")}</div>`;
      try { const st = await call("reader.getCurrentState"); const tabs = ((st && st.openTabs) || []).filter(x => x.bookId && !x.toolId && !x.isSelf && x.type !== "pdf");
        if (tabs.length) head += `<h4>פתוחים כעת באוצריא</h4><div class="rdgrid">${tabs.map(x => bookTile({ bookId: x.bookId, bookUid: x.bookUid, title: x.title || x.bookId, index: x.index }, "פתוח באוצריא")).join("")}</div>`; } catch (e) { }
    }
    if (!tree) { try { tree = await call("library.getTree", { includeBooks: true }); } catch (e) { box.innerHTML = head + '<p class="note">לא ניתן לטעון את הספרייה (נדרשת אוצריא).</p>'; return; } }
    let node = tree; const chain = [tree]; libPath.forEach(i => { node = (node.categories || [])[i] || node; chain.push(node); });
    cr.innerHTML = chain.map((c, i) => `<button type="button" data-up="${i}">${i ? esc(c.title) : "🏠 ספרייה"}</button>`).join(" › ");
    const dirs = (node.categories || []).map((c, i) => `<button type="button" class="rdt dir" data-dir="${i}"><span class="rdic">📁</span><b>${esc(c.title)}</b></button>`).join("");
    const books = (node.books || []).filter(b => (b.source == null || b.source === "library") && !/\.pdf$/i.test(b.title || "") && (!b.type || b.type === "text")).map(b => bookTile(Object.assign({ path: chain.slice(1).map(c => c.title).join(" / ") }, b))).join("");
    box.innerHTML = head + (head ? `<h4>${esc(libPath.length ? node.title : "הספרייה")}</h4>` : "") + `<div class="rdgrid">${dirs}${books}</div>`;
  }
  function libClick(ev) {
    const u = ev.target.closest("[data-up]"); if (u) { libPath = libPath.slice(0, +u.dataset.up); drawLib(); return; }
    const d = ev.target.closest("[data-dir]"); if (d) { libPath.push(+d.dataset.dir); drawLib(); return; }
    const t = ev.target.closest("[data-toc]"); if (t) { view = "read"; sync(); goTo(+t.dataset.toc); return; }
    const b = ev.target.closest("[data-b]"); if (b) { const r = JSON.parse(b.dataset.b); openBook(r, r.index || 0); }
  }
  /* 4.29.1 (madaei#1118): ניווט בספר בחלונית צד קבועה, כמו בקורא של אוצריא (לא במסך נפרד); הפרק הנוכחי מסומן */
  function tocSide(on) { const n = $("#rdTocSide"); if (!n) return; n.classList.toggle("hid", !on); ls.set("tocSide", !!on); if (on) drawTocSide(); }
  function drawTocSide() {
    const box = $("#rdTocList"); if (!box || $("#rdTocSide").classList.contains("hid")) return;
    box.innerHTML = !cur ? '<p class="note">לא נפתח ספר.</p>' : cur.toc.length ? cur.toc.map(t => `<button type="button" class="${t.idx === cur.s ? "on" : ""}" style="padding-inline-start:${0.6 + t.lvl * 1.1}em" data-toc="${t.idx}">${esc(t.text)}</button>`).join("") : '<p class="note">לספר אין תוכן עניינים — ‹ › עוברים בין קטעים.</p>';
    const on = box.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
  }
  function showToc() {
    if (!cur) return; view = "lib"; sync(); $("#rdTitle").textContent = cur.title + " — תוכן";
    $("#rdLib").innerHTML = cur.toc.length ? `<div class="rdtoc">${cur.toc.map(t => `<button type="button" style="padding-inline-start:${0.6 + t.lvl * 1.2}em" data-toc="${t.idx}">${esc(t.text)}</button>`).join("")}</div>` : '<p class="note">לספר אין תוכן עניינים.</p>';
  }

  /* ---------- ספר ---------- */
  async function fetchLines(ref, prog) {
    const base = { bookId: ref.bookId }; if (ref.bookUid) base.bookUid = ref.bookUid;
    const LIM = 5000, res = []; let next = 0, end = Infinity, done = 0;
    async function worker() { while (next < end) { const ci = next++; let txt = "";
      for (let a = 0; a < 4; a++) { try { txt = await call("library.getBookContent", Object.assign({}, base, { offset: ci * LIM, limit: LIM })); break; } catch (e) { if (a === 3) throw e; await new Promise(r => setTimeout(r, 150 * (a + 1))); } }
      if (typeof txt !== "string") txt = (txt && (txt.data || txt.content)) || "";
      res[ci] = txt; done++; if (prog) prog(done);
      if (!txt.trim()) end = Math.min(end, ci); else if (txt.length < LIM) end = Math.min(end, ci + 1); if (ci > 4000) break; } }
    await Promise.all([worker(), worker(), worker(), worker()]);
    return res.slice(0, end === Infinity ? next : end).map(x => x || "").join("").split("\n");
  }
  function flatToc(items, lvl, out) { out = out || []; lvl = lvl || 0;
    (items || []).forEach(it => { const idx = Number(it.index != null ? it.index : (it.lineIndex != null ? it.lineIndex : it.line));
      if (Number.isFinite(idx)) out.push({ idx, text: String(it.text || it.title || it.heading || "").replace(/<[^>]+>/g, ""), lvl: it.level != null ? it.level : lvl });
      if (it.children) flatToc(it.children, lvl + 1, out); });
    return out.sort((a, b) => a.idx - b.idx); }
  async function openBook(ref, index) {
    view = "read"; sync(); const tx = $("#rdText"); tx.innerHTML = '<p class="note">טוען את הספר…</p>';
    try {
      if (!(cur && cur.bookId === ref.bookId)) {
        const lines = await fetchLines(ref, n => { tx.innerHTML = `<p class="note">טוען את הספר… (${n})</p>`; });
        let toc = []; try { const t = await call("library.getBookToc", ref.bookUid ? { bookId: ref.bookId, bookUid: ref.bookUid } : { bookId: ref.bookId }); toc = flatToc(Array.isArray(t) ? t : (t && t.items) || []); } catch (e) { }
        cur = { bookId: ref.bookId, bookUid: ref.bookUid, title: ref.title || ref.bookId, path: ref.path || "", lines, toc };
      }
      aram = /תלמוד|בבלי|ירושלמי|תרגום|אונקלוס|זוהר|גמרא/.test(cur.title + " " + cur.path);
      const rec = ls.get("recent", []).filter(x => x.bookId !== cur.bookId); rec.unshift({ bookId: cur.bookId, bookUid: cur.bookUid, title: cur.title, path: cur.path }); ls.set("recent", rec.slice(0, 12));
      goTo(Number(index) || 0);
    } catch (e) { tx.innerHTML = `<p class="note">לא ניתן לטעון את הספר: ${esc(e.message || e)}</p>`; }
  }
  function sectionOf(i) { const t = cur.toc, L = cur.lines.length;
    if (!t.length) { const s = Math.max(0, Math.floor(i / 120) * 120); return [s, Math.min(L, s + 120)]; }
    let s = 0, k = -1; for (let j = 0; j < t.length; j++) if (t[j].idx <= i) { s = t[j].idx; k = j; } else break;
    let e = L; for (let j = k + 1; j < t.length; j++) if (t[j].idx > s) { e = t[j].idx; break; }
    if (e - s > 250) { const b = Math.max(s, i - 60); return [b, Math.min(e, b + 250)]; } return [s, e]; }
  const ALLOWED = /^(B|I|BIG|SMALL|BR|SPAN|SUP|SUB|STRONG|EM|U)$/;
  function clean(html) { const t = document.createElement("template"); t.innerHTML = String(html || "");
    const walk = n => Array.from(n.childNodes).forEach(c => { if (c.nodeType === 1) { if (!ALLOWED.test(c.tagName)) { walk(c); c.replaceWith(...c.childNodes); return; } Array.from(c.attributes).forEach(a => c.removeAttribute(a.name)); walk(c); } else if (c.nodeType !== 3) c.remove(); });
    walk(t.content); return t.content; }
  function wrapWords(el) {
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = []; let n; while ((n = tw.nextNode())) nodes.push(n);
    nodes.forEach(t => { const s = t.data; TOK.lastIndex = 0; if (!TOK.test(s)) return; TOK.lastIndex = 0;
      const f = document.createDocumentFragment(); let last = 0, m;
      while ((m = TOK.exec(s))) { if (m.index > last) f.appendChild(document.createTextNode(s.slice(last, m.index))); const sp = document.createElement("span"); sp.className = "rw"; sp.textContent = m[0]; f.appendChild(sp); last = m.index + m[0].length; }
      if (last < s.length) f.appendChild(document.createTextNode(s.slice(last))); t.replaceWith(f); });
  }
  function goTo(i) {
    if (!cur) return; view = "read"; sync(); i = Math.max(0, Math.min(cur.lines.length - 1, i)); const [s, e] = sectionOf(i); cur.s = s; cur.e = e; cur.i = i;
    let h = ""; cur.toc.forEach(t => { if (t.idx <= s) h = t.text; }); $("#rdTitle").textContent = cur.title + (h ? " — " + h : ""); cur.h = h;
    if (ls.get("tocSide", true)) { const n = $("#rdTocSide"); if (n) n.classList.remove("hid"); } drawTocSide();
    const tx = $("#rdText"), f = document.createDocumentFragment();
    for (let k = s; k < e; k++) { const raw = cur.lines[k]; if (!raw || !raw.trim()) continue; const isH = /^\s*<h\d/i.test(raw);
      const el = document.createElement(isH ? "h3" : "p"); el.className = isH ? "rdh" : "rdp"; el.dataset.i = k; el.appendChild(clean(raw.replace(/<\/?h\d[^>]*>/gi, ""))); if (!isH) wrapWords(el); f.appendChild(el); }
    tx.replaceChildren(f); if (!tx.children.length) tx.innerHTML = '<p class="note">אין טקסט בפרק הזה.</p>';
    const el = tx.querySelector(`[data-i="${i}"]`); if (el && i > s) el.scrollIntoView({ block: "center" }); else tx.scrollTop = 0;
    const last = { bookId: cur.bookId, bookUid: cur.bookUid, title: cur.title, path: cur.path, index: i }; ls.set("last", last);
  }

  /* ---------- מילה ---------- */
  const plain = w => w.textContent.replace(PTS, "");
  function glossOf(w) { const p = plain(w); if (p.length < 2 || STOP.has(p)) return null; return I.gloss(p, w.textContent, exact(), aram); }
  const tip = () => $("#rdTip");
  function hideTip() { const t = tip(); if (t) t.hidden = true; }
  function tipFor(w) {
    const g = glossOf(w), t = tip(); if (!t) return; if (!g) { w.classList.add("rw-no"); hideTip(); return; }
    t.innerHTML = `<b>${esc(g.title)}</b><span>${esc(g.d.length > 160 ? g.d.slice(0, 158) + "…" : g.d)}</span>${g.src ? `<small>${esc(g.src)}</small>` : ""}`; t.hidden = false;
    const r = w.getBoundingClientRect(), tr = t.getBoundingClientRect(); let top = r.bottom + 6; if (top + tr.height > innerHeight - 8) top = r.top - tr.height - 6;
    t.style.top = Math.max(4, top) + "px"; t.style.left = Math.max(4, Math.min(innerWidth - tr.width - 4, r.left + r.width / 2 - tr.width / 2)) + "px";
  }
  function openWord(w) {
    hideTip(); document.querySelectorAll("#rdText .rw.on").forEach(x => x.classList.remove("on")); w.classList.add("on");
    const p = plain(w), para = w.closest("[data-i]"), g = glossOf(w);
    const side = $("#rdSide"); if (!g && exact()) { side.innerHTML = `<h3>${esc(p)}</h3><p class="note">בזיהוי מדויק לא נמצא פירוש מילוני ודאי למילה זו. אפשר לעבור ל״זיהוי מלא״ בסרגל.</p>`; return; }
    side.innerHTML = I.previewHtml(g ? g.title : p, para ? para.textContent.slice(0, 400) : w.textContent); side.scrollTop = 0;
    /* 4.31.0 (#235): דיווח על הזיהוי עצמו — המילה בספר זוהתה כמילה אחרת — בנפרד מדיווח על הפירוש */
    const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = "🚩 שגיאה בזיהוי — זו לא המילה"; b.onclick = () => idReport(w.textContent, g, para ? para.textContent : ""); if (!window.KK_NOREP) side.appendChild(b);
  }
  function idReport(raw, g, ctx) {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="box"><h3>שגיאה בזיהוי: ״${esc(raw)}״</h3><p class="note">${g ? `זוהתה כ: <b>${esc(g.title)}</b> — ${esc(g.d.slice(0, 160))}` : "לא זוהתה."}</p>
      <textarea id="irn" rows="3" placeholder="מה המילה הנכונה כאן, או מה הפירוש המתאים?"></textarea><p class="note" id="irm">הספר, המקום והמשפט מצורפים לבד. השליחה — רק אחרי אישור שלך בחלון של אוצריא.</p>
      <div class="pager"><button class="chip" id="irc">סגירה</button><button class="chip pri" id="irs">שליחה</button></div></div>`;
    document.body.appendChild(m); m.querySelector("#irn").focus(); m.querySelector("#irc").onclick = () => m.remove(); m.onclick = e => { if (e.target === m) m.remove(); };
    m.querySelector("#irs").onclick = async () => {
      const q = ctx.replace(/\s+/g, " ").trim(), at = Math.max(0, q.indexOf(raw) - 80), note = m.querySelector("#irn").value.trim();
      const details = `שגיאה בזיהוי בקריאה בספר\nהמילה בספר: ${raw}\nזוהתה כ: ${g ? g.title + " — " + g.d.slice(0, 200) + (g.src ? " [" + g.src + "]" : "") : "לא זוהתה"}\nהמשפט: ${q.slice(at, at + 200)}\nהערה: ${note || "—"}\nתוסף: לשון הקודש ${window.KK_VERSION || ""}`;
      const res = await I.call("feedback.report", { details, reportType: "content" }), st = res && res.success ? res.data : null;
      m.querySelector("#irm").textContent = st === "sent" ? "הדיווח נשלח. תודה!" : st === "queued" ? "הדיווח נשמר ויישלח כשיהיה חיבור." : st === "cancelled" ? "השליחה בוטלה." : "לא ניתן לשלוח כרגע.";
      if (st === "sent" || st === "queued") setTimeout(() => m.remove(), 1600);
    };
  }

  window.KLIReader = {
    show() { shell(); const l = ls.get("last", null); if (view === "read" && cur) goTo(cur.i || 0); else if (l && l.bookId && view !== "lib" && cur) openBook(l, l.index || 0); else { view = "lib"; showLib(); } },
    open: openBook,
    where: () => cur && view === "read" ? `${cur.title}${cur.h ? " — " + cur.h : ""} (שורה ${(cur.i || cur.s || 0) + 1}) · bookId: ${cur.bookId}` : ""
  };
})();
