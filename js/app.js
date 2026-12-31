(function () {
  /* 4.30.0 (madaei#1123): מצב מנוע — התוסף המארח (עינים למקרא) טוען את הקבצים לתוך המסמך שלו, בלי מסגרת ובלי ניווט,
     ומגדיר window.KLI_ENGINE = {doc}: מסמך מנותק (createHTMLDocument) שבו חיה התצוגה הפנימית, כך שלא נוגעים בעמוד המארח. */
  const ENG = window.KLI_ENGINE || null, document = ENG ? ENG.doc : window.document;
  const HOST = !!(ENG && ENG.full); /* 4.32.0 (madaei#1135): הממשק המלא בתוך תוסף מארח — js/host.js */
  const $ = s => document.querySelector(s), O = HOST ? ENG.otz : window.KLI_EMBED || ENG ? null : window.Otzaria; /* 4.27.0 (#222) */
  const D = new KK.Dict(window.KK_DICT).useLex(new KK.Lex({ forms: window.KK_FORMS, hs: window.KK_HS, milog: window.KK_MILOG, wikt: window.KK_WIKT, academy: window.KK_ACADEMY })), MH = new KK.MhIndex(window.MH_INDEX);
  let fOpen = false, allLetter = "א", allShown = 0, mode = "word", cur = null, stack = [], sugList = [], sugIdx = -1;
  let ST = { auto: true, mode: "toast", maxWords: 8, hist: [], likes: [], azSide: false, fOpen: false, noAcr: true, fs: 100, nakdan: true, concAll: false };
  let selWords = [], selCtx = { raw: "", words: [] };
  const call = async (m, p) => { try {
    if (window.KK_NOREP && m === "feedback.report") return { success: false }; /* גרסה שאינה בחנות: הדיווחים אינם מגיעים, ולכן גם הכפתורים מוסתרים (tools/build-variant.js) */
    /* 4.29.1 (madaei#1118): דיווח בזמן קריאה בלשונית ״ספרים״ — הספר והמקום המדויק מצורפים אוטומטית */
    if (m === "feedback.report" && p && window.KLIReader && KLIReader.where) { const w = KLIReader.where(); if (w && !/נכתב בזמן קריאה/.test(p.details || "")) p = { ...p, details: String(p.details || "").slice(0, 4600) + "\nנכתב בזמן קריאה: " + w }; }
    return O ? await O.call(m, p || {}) : { success: false }; } catch (e) { return { success: false }; } };
  const selText = () => HOST ? ENG.sel() : String(window.getSelection() || "");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const deb = (f, t) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => f(...a), t); }; };
  let EXPLT = 0, OPENT = 0; /* 2.5.1: כניסה מפורשת למילה (תפריט הקשר, סרגל, קיצור, הודעה, פרמטר) — רק אז מדלגים על עמוד הכניסה. בחירה פסיבית בספר בזמן פתיחה מתפריט הכלים אינה מבטלת אותו */
  let LOADED = false; /* 2.4.5: לא שומרים לפני הטעינה — שמירה מוקדמת דרסה הגדרות (הודעה קצרה) והיסטוריה */
  const saveNow = async () => { if (!LOADED) return; const { nthHist, ...rest } = ST; rest._ts = Date.now(); if (!ENG || HOST) try { localStorage.setItem("kk-settings", JSON.stringify(rest)); } catch (e) {} /* 2.4.6: גיבוי מקומי — ההגדרות נשמרות גם אם storage של אוצריא לא החזיר אותן */ const r = await call("storage.set", { key: "settings", value: rest }); call("storage.set", { key: "nthHist", value: nthHist || [] }); if (r && r.success === false) call("ui.showMessage", { message: "שמירת ההגדרות נכשלה" }); };
  const save = deb(saveNow, 400);
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveNow(); }); window.addEventListener("pagehide", saveNow);

  async function load() {
    const r = await call("storage.get", { key: "settings" }); let sd = r.success ? r.data : null; if (typeof sd === "string") try { sd = JSON.parse(sd); } catch (e) { sd = null; }
    if (!ENG || HOST) try { const l = JSON.parse(localStorage.getItem("kk-settings") || "null"); if (l && typeof l === "object" && (!sd || typeof sd !== "object" || (l._ts || 0) > (sd._ts || 0))) sd = l; } catch (e) {}
    r.data = sd; if (sd && typeof sd === "object") ST = { ...ST, ...r.data, hist: Array.isArray(r.data.hist) ? r.data.hist : [], likes: Array.isArray(r.data.likes) ? r.data.likes : [] };
    if (!ST.lv427) { ST.listView = true; ST.lv427 = 1; } /* 4.27.0 (#222): ברירת המחדל — פירושים בשורות, המקור בסוף; אריחים בהגדרות */
    if (!ST.welc26) { ST.noWelcome = false; ST.welc26 = 1; } /* 2.6.0: עמוד הכניסה פועל כברירת מחדל (גם למי שכיבה אותו קודם) */
    const h = await call("storage.get", { key: "nthHist" }); if (h.success && Array.isArray(h.data)) ST.nthHist = h.data;
    LOADED = true; applyUserDefs(); if (window.KLI_EMBED) try { parent.postMessage({ __kli: 1, t: "ready" }, "*"); } catch (e) { }
    if (!window.KK_NOREP && ST.fbAuto && Date.now() - (ST.fbLast || 0) > 7 * 864e5) setTimeout(() => sendFbAgg(false), 20000);
  }
  /* #117: סיכום סימוני ✓/✗ — נשלח דרך feedback.report (אוצריא מציגה אישור לכל שליחה); נשלחו — ST.fbSent */
  function fbAggPending() { const sent = new Set(ST.fbSent || []); return [...ST.likes.map(k => ["✓", k]), ...(ST.dislikes || []).map(k => ["✗", k])].filter(([m, k]) => !sent.has(m + k)); }
  async function sendFbAgg(manual) {
    const P = fbAggPending(); if (!P.length) { if (manual) call("ui.showMessage", { message: "אין סימונים חדשים לשליחה." }); return 0; }
    const lines = P.slice(0, 200).map(([m, k]) => { const [n, i] = k.split("#"), r = D.get(n), s = r && r.s && r.s[+i]; return `${m} ${r ? r.title : n} — ${s ? String(s[1]).slice(0, 120) : ((ST.fbTxt || {})[k] || (+i < 0 ? "(פירוש שאינו מהמילון — פירוש קצר / מאגר חיצוני)" : "(הגדרה " + i + ")"))}${s && s[2] ? " [" + s[2] + "]" : ""}`; });
    const details = `סיכום סימוני הגדרות (✓ טובה / ✗ לא מתאימה) — ${P.length} סימונים חדשים\n` + lines.join("\n") + `\nתוסף: לשון הקודש ${window.KK_VERSION || ""}`;
    const r = await call("feedback.report", { details, reportType: "content" });
    ST.fbLast = Date.now();
    if (r && r.success !== false && !(r.data && r.data.cancelled)) { ST.fbSent = [...(ST.fbSent || []), ...P.slice(0, 200).map(([m, k]) => m + k)]; save(); return Math.min(P.length, 200); }
    save(); return 0;
  }
  // צבעי אוצריא -> אסימוני --color-* של העיצוב (1.1.1: ב-1.1.0 נכתבו שמות ישנים ולכן הצבעים לא הותאמו)
  const TOK = { primary: "primary", onPrimary: "on-primary", surface: "surface", onSurface: "on-surface", onSurfaceVariant: "on-surface-variant",
    surfaceContainerLow: "surface-container-low", surfaceContainer: "surface-container", surfaceContainerHigh: "surface-container-high",
    surfaceContainerHighest: "surface-container-highest", outline: "outline", outlineVariant: "outline-variant" };
  function theme(t) {
    const c = t && (t.colorScheme || t); if (!c || typeof c !== "object") return; const st = document.documentElement.style;
    for (const [k, v] of Object.entries(TOK)) if (typeof c[k] === "string" && c[k]) st.setProperty("--color-" + v, c[k]);
    if (c.primary) st.setProperty("--color-primary-subtle", "color-mix(in srgb, " + c.primary + " 13%, transparent)");
    if (!c.outlineVariant && c.outline) st.setProperty("--color-outline-variant", "color-mix(in srgb, " + c.outline + " 45%, transparent)");
    const mix = (x, y, n) => `color-mix(in srgb, ${x} ${n}%, ${y})`;
    if (c.surface && !c.surfaceContainerLow) st.setProperty("--color-surface-container-low", mix(c.surfaceContainerHigh || c.onSurface, c.surface, c.surfaceContainerHigh ? 40 : 4));
    if (c.surface && !c.surfaceContainer) st.setProperty("--color-surface-container", mix(c.surfaceContainerHigh || c.onSurface, c.surface, c.surfaceContainerHigh ? 70 : 7));
    if (c.onSurface && !c.onSurfaceVariant) st.setProperty("--color-on-surface-variant", mix(c.onSurface, c.surface || "transparent", 72));
    const ty = t.typography || {};
    if (ty.fontFamily) st.setProperty("--font-main", `'${ty.fontFamily}', 'FrankRuhlCLM', 'David', serif`);
    if (ty.uiFontFamily) st.setProperty("--font-ui", `'${ty.uiFontFamily}', 'Rubik', system-ui, sans-serif`);
    if (t.mode) document.documentElement.dataset.theme = t.mode;
  }

  const sv = p => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const IC = {
    copy: sv('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    up: sv('<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>'),
    down: sv('<path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>'),
    search: sv('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>'),
    side: sv('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>')
  };
  /* 3.0.0 (#66): קישור לערך אחר בתוך פירוש — [[ערך]] או "עי' ערך X" / "ראה ערך X" נעשים לחיצים */
  const linkDef0 = d => esc(d).replace(/\[\[([^\]|]{1,40})\]\]/g, (m, w) => `<button class="lnk" data-go="${w}">${w}</button>`).replace(/((?:עי(?:'|׳|ין)?|ע&quot;ע|ראה|ר&#39;)\s+(?:ערך|בערך)\s+)([\u05D0-\u05EA][\u05D0-\u05EA&quot;׳״'-]{1,20})/g, (m, a, w) => `${a}<button class="lnk" data-go="${w.replace(/&quot;/g, '"')}">${w}</button>`);
  /* 4.19.0 (#149): כל מילה בפירוש שיש לה ערך במילון — לחיצה פותחת את הערך. לא נוגע במה שכבר בתוך כפתור */
  const wordHasEntry = w => { const n = KK.norm(w); if (n.length < 2) return false; const v = D.lookup(n); return !!(v && realS(v).length); };
  const linkDef = d => { let inB = 0; return linkDef0(d).split(/(<[^>]*>)/).map((seg, k) => {
    if (k % 2) { if (/^<button/.test(seg)) inB++; else if (/^<\/button/.test(seg)) inB--; return seg; }
    return inB ? seg : seg.replace(/[\u05D0-\u05EA][\u05D0-\u05EA\u0591-\u05C7]+/g, w => wordHasEntry(w) ? `<button class="lnk wl" data-go="${w}">${w}</button>` : w);
  }).join(""); };
  const senseCard = (r, i, best) => {
    const [nk, d, src] = r.s[i], liked = ST.likes.includes(r.n + "#" + i);
    const rdk = /ספר השרשים/.test(src || ""), hmc = /אנצ׳ תורנית/.test(src || "");
    /* 4.22.0 (#201 #196 #199): לשון ספר השרשים היא קטע מקוצר מדברי הרד״ק — מוצגת כציטוט עם הסבר; ״אנצ׳ תורנית״ — אין פירוש מקומי, רק הפניה לערך */
    const body = rdk ? `<span class="note">לשון הרד״ק בקיצור (כפי שהיא בראש הערך בספר השרשים):</span> ״${linkDef(d)}״` : hmc ? `<span class="note">אין כאן פירוש — יש ערך בשם הזה באנציקלופדיה התורנית${/—/.test(d) ? " (בתחום: " + esc(d.split("—").slice(1).join("—").trim()) + ")" : ""}.</span>${hmChips([r.title]) ? ` <span class="chips">${hmChips([r.title])}</span>` : ""}` : linkDef(d); /* 4.26.1 (#220): כפתור 📘 בתוך האריח, למעלה — לא בשורת הקישורים למטה */
    return `<div class="sense${best ? " best" : ""}"><div class="sbody">${nk ? `<span class="nk">${esc(nk)}</span>` : ""}<span class="stext">${body}</span>${src ? (/ספר השרשים/.test(src) ? `<button class="src lnk" data-lib="radak">מקור: ${esc(src)} — פתח בספר ↗</button>` : `<span class="src">מקור: ${esc(src)}</span>`) : ""}</div><div class="tb"><button class="ib" data-copy="${i}" title="העתק" aria-label="העתק">${IC.copy}</button>
      <button class="ib" data-rep="${i}" title="תיקון או דיווח על הפירוש הזה דווקא" aria-label="תיקון או דיווח על הפירוש הזה דווקא">${IC.down}</button>
      <button class="ib ${liked ? "on" : ""}" data-like="${i}" title="הגדרה טובה" aria-label="הגדרה טובה">${IC.up}</button></div></div>`;
  };
  /* 1.11.0: כתיב מלא וחסר — צורות חלופיות שקיימות במילון (משל ← מושל / משל) */
  function pleneAlts(w) {
    const b = String(w || "").replace(/[^\u05D0-\u05EA]/g, ""), out = new Set();
    if (b.length < 2 || b.length > 9) return [];
    for (let i = 1; i < b.length; i++) for (const m of ["ו", "י"]) out.add(b.slice(0, i) + m + b.slice(i));
    for (let i = 1; i < b.length - 1; i++) if (b[i] === "ו" || b[i] === "י") out.add(b.slice(0, i) + b.slice(i + 1));
    if (!/["'״׳]/.test(String(w)) && b.length <= 7) for (let i = 1; i < b.length; i++) out.add(b.slice(0, i) + '"' + b.slice(i)); /* 2.9.0: גם ראשי תיבות שנכתבו בלי גרשיים (רמבם ← רמב"ם) */
    const self = D.get(b) || D.find(b), seen = new Set(), res = [];
    for (const f of out) { const r = D.get(f); /* התאמה מדויקת בלבד, בלי הסרת קידומות */ if (r && (!self || r.n !== self.n) && !seen.has(r.n)) { seen.add(r.n); res.push(r); } }
    for (let k = 1; k <= 2; k++) { const pre = b.slice(0, k), rest = b.slice(k); if (/^[והבכלמש]+$/.test(pre) && rest.length >= 2) { const r = D.get(rest); if (r && (!self || r.n !== self.n) && !seen.has(r.n)) { seen.add(r.n); res.push(r); } } } /* 3.0.0 (#71): גם בלי אותיות השימוש */
    return res.slice(0, 8);
  }
  const pleneRow = w => { if (ST.plene === false) return ""; const a = pleneAlts(w); return a.length ? `<div class="row inl"><b>כתיב מלא / חסר / ר"ת / בלי אותיות שימוש</b><div class="chips">${a.map(r => `<button class="chip" data-go="${esc(r.title)}" title="${esc((r.s[0] || [])[1] || "")}">${esc(r.title)}</button>`).join("")}</div><span class="note">אותה מילה בכתיב אחר (למשל משל ← מושל) — לבחירתכם לפי ההקשר.</span></div>` : ""; };
  const IA = (f, ...a) => window.KKA && typeof KKA[f] === "function" ? KKA[f](...a) : ""; /* 2.0: פיצ'רים מ-js/ideas-a.js */
  const chip = (t, a = "", cls = "") => `<button class="chip ${cls}" data-go="${esc(t)}" ${a}>${esc(t)}</button>`;


  /* 1.8.0: תווית ושבבים בשורה אחת; מעל 10 — השאר מקופלים */
  const chipRow = (label, a, n = 10) => a.length ? `<div class="row inl"><b>${esc(label)}</b><div class="chips">${a.slice(0, n).map(t => chip(t)).join("")}${a.length > n ? `<details class="cmore"><summary class="chip">+${a.length - n}</summary><div class="chips">${a.slice(n).map(t => chip(t)).join("")}</div></details>` : ""}</div></div>` : "";
  const grid = h => `<div class="senses">${h}</div>`;
  const KIND_NAME = { lex: "פירושים", enc: "אנציקלופדיה (המכלול)", laaz: "לעזי רש\"י", acr: "ראשי תיבות" };
  function sensesHtml(r) {
    const rk = KK.rank(r, selCtx), idx = rk.items.map(x => x.i);
    if (rk.confident) {
      const b = new Set(rk.best.map(x => x.i));
      const rest = idx.filter(i => !b.has(i));
      return `<h4 class="gh">הפירוש המתאים להקשר</h4>${grid(rk.best.map(x => senseCard(r, x.i, true)).join(""))}` +
        (rest.length ? `<details class="more"><summary>עוד פירושים (${rest.length})</summary>${grid(rest.map(i => senseCard(r, i)).join(""))}</details>` : "");
    }
    const g = { lex: [], enc: [], laaz: [], acr: [] }; for (const it of rk.items) g[it.kind].push(it.i);
    const present = Object.keys(g).filter(k => g[k].length);
    return (present.length > 1 ? `<p class="note">לא זוהה פירוש יחיד לפי ההקשר, ולכן מוצגים כל הפירושים.</p>` : "") + `<div class="sgrps">` + present.map(k => {
      const html = grid(g[k].map(i => senseCard(r, i)).join(""));
      return k === "acr" && g[k].length > 3 ? `<details class="more"><summary>${KIND_NAME[k]} (${g[k].length})</summary>${html}</details>`
        : `<div class="sgrp">${present.length > 1 ? `<h4 class="gh">${KIND_NAME[k]} (${g[k].length})</h4>` : ""}${html}</div>`;
    }).join("") + `</div>`;
  }

  const mhDefRow = r => { /* 2.5.0: #32 — צורה בלי פירוש במאגר שהיא ערך בעינים למקרא (בעל חי, צמח, מקום, אדם): מציינים מה היא */
    if (!r.virtual || (r.s || []).length > 1) return ""; const h = MH.find([r.n], D).filter(x => !x.byRoot && ["animal", "flora", "places", "people", "domem"].includes(x.g))[0]; if (!h) return "";
    const what = { animal: "בעל חי", flora: "צמח", places: "שם מקום", people: "שם אדם", domem: "דומם (אבן, מתכת וכד')" }[h.g];
    return `<div class="mindef"><h4 class="gh">מה זה</h4>${grid(`<div class="sense"><div class="sbody">${what} — ראו ערך "${esc(h.name)}"<span class="src">מקור: עינים למקרא</span><button class="chip pri" data-mhg="${esc(h.g)}" data-mhn="${esc(h.name)}">לפרטים בעינים למקרא ↗</button></div></div>`)}</div>`; }, /* 4.18.0 (#133): תצוגה אחידה — אריח כמו שאר הפירושים */
  // #115: בערך עצמו כפתורי ״עינים למקרא״ יושבים בשורה של ״חפש באוצריא״ (חוסך שורה); mhRow נשאר למילה בלי ערך במילון
  mhChips = hits => hits.map(h => `<button class="chip" data-mhg="${esc(h.g)}" data-mhn="${esc(h.name)}" title="נפתח בכרטסת של התוסף עינים למקרא">👁 ${esc(KK.MH_LABEL[h.g] || h.g)}: ${esc(h.name)}${h.byRoot ? " (לפי השורש)" : ""} ↗</button>`).join(""),
  mhRow = hits => hits.length ? `<div class="row"><b>בעינים למקרא</b><div class="chips">${hits.map(h => `<button class="chip pri" data-mhg="${esc(h.g)}" data-mhn="${esc(h.name)}">${esc(KK.MH_LABEL[h.g] || h.g)}: ${esc(h.name)}${h.byRoot ? " (לפי השורש)" : ""} ↗</button>`).join("")}</div><span class="note">נפתח בכרטסת של התוסף "עינים למקרא" (צריך להיות מותקן).</span></div>` : "";
  async function openMh(g, name) {
    const r = await call("plugin.openOther", { pluginId: KK.MH_ID, param: { section: g, entry: name } });
    if (!r || !r.success) call("ui.showMessage", { message: "לא ניתן לפתוח את עינים למקרא. ודאו שהתוסף מותקן ומופעל." });
  }
  function showMhOnly(text, hits) {
    mode = "word"; tabs(); cur = null;
    $("#out").innerHTML = `<h2>${esc(KK.norm(text))}</h2><p class="hint">אין ערך במילון, אבל יש כרטסת בעינים למקרא.</p>` + mhRow(hits);
  }
  /* 2.4.6: חלון הערה בתוך הדף (prompt/confirm חוסמים באוצריא) */
  function askNote(q) { return new Promise(res => { const d = document.createElement("div"); d.className = "welc wpage"; d.innerHTML = `<div class="card"><h3>דיווח על קטע בספר הדקדוק</h3><p class="note">«${esc(q.slice(0, 200))}${q.length > 200 ? "…" : ""}»</p><textarea id="rnote" rows="4" placeholder="מה צריך לתקן? (אפשר לציין מקור)"></textarea><div class="chips"><button class="chip pri" id="rok">שליחה</button><button class="chip" id="rno">ביטול</button></div></div>`; document.body.appendChild(d); $("#rnote").focus();
    $("#rok").onclick = () => { const v = $("#rnote").value.trim(); if (!v) return $("#rnote").focus(); d.remove(); res(v); }; $("#rno").onclick = () => { d.remove(); res(null); }; }); }
  /* 2.1.0: לכל מילה — המקום הראשון בתנ"ך, הפירוק הדקדוקי, ערך הבסיס, ופירוק לאות שימוש ("מעל" = מ + על; "בגד" = ב + גד) */
  /* 4.2.0: פירוש מינימלי לכל מילה שאין לה פירוש במילון: ויקימילון (ההגדרה הראשונה) → ערך הבסיס בוויקימילון →
     אות שימוש + מילה שיש לה פירוש. מסומן תמיד מאיפה הוא בא. (פירוש לפי השורש נבדק ונפסל — ערך השורש עצמו דו-משמעי
     ונתן פירושים שגויים, כמו "אניית" ← "אבל") */
  const WDF = w => { const W = window.KK_WIKDEF || {}, L = window.KK_LOAZDEF || {}, t = KK.refinal(w); return W[w] || W[t] || L[w] || L[t] || ""; };
  // #116: שורת ״צורת המילה״ בלבד (שם עצם, נקבה…) אינה פירוש — מילה כזו מקבלת את הפירוש הקצר
  const realS = e => ((e && e.s) || []).filter(x => !/^צורת המילה/.test(x[2] || ""));
  const hasReal = n => realS(D.map.get(n)).length > 0;
  /* 4.3.0 (#108) — פירוש מינימלי: (1) נכתב בלי מקור — מסומן "לא אומת", ולמילה שאולה — שפת המקור;
     (2) כתיב מלא של מילה שיש לה פירוש בכתיב חסר (קיבץ ← קבץ) */
  const MDF = w => {
    const M = window.KK_MINDEF || {}, t = KK.refinal(w), m = M[w] || M[t];
    if (m) return { d: m[0], src: (m[2] || "לא אומת — נכתב בלי מקור") + (m[1] ? " · מקור המילה: " + m[1] : "") }; /* 4.6.0: m[2] = מקור הפירוש (האקדמיה, ויקימילון) */
    if (w && w.length > 3) for (const v of [w[0] + w.slice(1, -1).replace(/[יו]/g, "") + w.slice(-1), w[0] + w.slice(1, -1).replace(/י/g, "") + w.slice(-1), w[0] + w.slice(1, -1).replace(/ו/g, "") + w.slice(-1)]) {
      if (v === w) continue; const e = D.map.get(v), x = firstSense(e); if (x) return { d: `כתיב מלא של «${e.title}»: ${x[1]}`, src: (x[2] || "") + " · הכתיב — התוסף" };
      const wd = WDF(v); if (wd) return { d: `כתיב מלא של «${v}»: ${wd}`, src: "ויקימילון · הכתיב — התוסף" };
    }
    /* 4.3.1 (#108): סביל של פועל שיש לו פירוש — הֻפעל ← הִפעיל (הוגדר ← הגדיר), פֻּעל ← פִּעל (דווח ← דיווח, בוסס ← ביסס) */
    const pass = [];
    if (/^הו.{3,4}$/.test(w)) { const r = w.slice(2); pass.push("ה" + r.slice(0, -1) + "י" + r.slice(-1), "ה" + r); }
    if (/^.ו.{2,3}$/.test(w) && w.length >= 4) { pass.push(w[0] + "י" + w.slice(2), w[0] + w.slice(2)); }
    for (const v of pass) {
      if (v === w) continue;
      const e = D.map.get(v), x = firstSense(e); if (x) return { d: `סביל של «${e.title}»: ${x[1]}`, src: (x[2] || "") + " · הבניין — התוסף" };
      const wd = WDF(v); if (wd) return { d: `סביל של «${v}»: ${wd}`, src: "ויקימילון · הבניין — התוסף" };
      const mm = (window.KK_MINDEF || {})[v]; if (mm) return { d: `סביל של «${v}»: ${mm[0]}`, src: "לא אומת — נכתב בלי מקור · הבניין — התוסף" };
    }
    /* 4.4.0 (#108): שם פעולה (הדלקה ← הדליק, כתיבה ← כתב, התרגשות ← התרגש) ונקבה (רופאה ← רופא, כלבה ← כלב) */
    const der = []; let mt;
    if ((mt = w.match(/^ה(.)(.)(.)ה$/))) der.push(["שם הפעולה של", "ה" + mt[1] + mt[2] + "י" + mt[3]]);
    if ((mt = w.match(/^ה(.)(.)ה$/))) der.push(["שם הפעולה של", "ה" + mt[1] + "י" + mt[2]]);
    if ((mt = w.match(/^(.)(.)י(.)ה$/))) der.push(["שם הפעולה של", mt[1] + mt[2] + mt[3]]);
    if ((mt = w.match(/^הת(.+)ות$/))) der.push(["שם הפעולה של", "הת" + mt[1]]);
    if ((mt = w.match(/^הי(.{3,4})ות$/))) der.push(["שם הפעולה של", "נ" + mt[1]]);
    if ((mt = w.match(/^ה(ש|ס|צ|ז|ט)(ת|ט|ד)(.+)ות$/))) der.push(["שם הפעולה של", "ה" + mt[1] + mt[2] + mt[3]]);
    if (w.length > 4 && /ות$/.test(w)) der.push([/^ה/.test(w) ? "שם הפעולה של" : "שם מופשט מ", w.slice(0, -2)]);
    if (w.length > 3 && /ה$/.test(w)) der.push(["נקבה של", w.slice(0, -1)]);
    if (w.length > 3 && /[^י]י$/.test(w)) der.push(["תואר מן", w.slice(0, -1)]);
    if (w.length > 4 && /ים$/.test(w)) { der.push(["רבים של", w.slice(0, -2)]); der.push(["רבים של", w.slice(0, -2) + "י"]); }
    if (w.length > 3 && /[^י]ת$/.test(w)) der.push(["נקבה של", w.slice(0, -1)]);
    if (w.length > 3 && /ית$/.test(w)) der.push(["נקבה של", w.slice(0, -2)]);
    for (const [lab, v0] of der) {
      const v = KK.refinal(v0);
      if (v === w) continue;
      const e = D.map.get(v), x = firstSense(e); if (x) return { d: `${lab} «${e.title}»: ${x[1]}`, src: (x[2] || "") + " · הגזירה — התוסף, לא אומת" };
      const wd = WDF(v); if (wd) return { d: `${lab} «${v}»: ${wd}`, src: "ויקימילון · הגזירה — התוסף, לא אומת" };
      const mm = (window.KK_MINDEF || {})[v]; if (mm) return { d: `${lab} «${v}»: ${mm[0]}`, src: "לא אומת — נכתב בלי מקור · הגזירה — התוסף" };
    }
    /* 4.5.0 (#108): שם משפחה במיון (האלבטרוסיים ← אלבטרוס), ואות שימוש + מילה שיש לה פירוש (הגרון ← ה + גרון, בתנאי ← ב + תנאי) */
    const look = v => { const e = D.map.get(v), x = firstSense(e); if (x) return x[1]; const wd = WDF(v); if (wd) return wd; const mm = (window.KK_MINDEF || {})[v]; return mm ? mm[0] : ""; };
    const fam = w && w.match(/^ה(.{2,})(יים|אים)$/);
    if (fam) for (const v0 of [fam[1], fam[1] + "ה", fam[1] + "י", fam[1] + "ית"]) { const v = KK.refinal(v0), g = look(v); if (g) return { d: `משפחה במיון בעלי החיים או הצמחים, שבה «${v}» (${g})`, src: "הגזירה — התוסף, לא אומת" }; }
    if (w) for (const p of ["וה", "שה", "מה", "בה", "לה", "ה", "ב", "ו", "ל", "כ", "מ", "ש"]) if (w.length > p.length + 2 && w.startsWith(p)) { const v = KK.refinal(w.slice(p.length)), g = look(v); if (g) return { d: `${p}' + «${v}»: ${g}`, src: "הפירוק לאות שימוש — התוסף, לא אומת" }; }
    /* 4.4.0 (#108): ראשי תיבות מוויקימילון שאין להם הגדרה — הפניה לערך; מונח אקדמיה — הפניה לדף המונח */
    if (/["״'׳]/.test(w) && ("|" + (window.KK_WIKT || "") + "|").indexOf("|" + w + "|") >= 0) return { d: "ראשי תיבות או קיצור — הפירוש המלא בערך שבוויקימילון", src: "ויקימילון" };
    /* 4.5.0 (#108): מונח אקדמיה ברבים בסיומת ־יים/־אים — כמעט תמיד שם קבוצה במיון (משפחה, סדרה). מסומן "משוער" */
    if ((window.KK_ACADEMY || {})[w] && w.length > 4 && /(יים|אים)$/.test(w)) return { d: "שם של קבוצה (משפחה או סדרה) במיון בעלי החיים או הצמחים — פרטי הקבוצה בדף המונח באתר האקדמיה", src: "הגזירה — התוסף, לפי צורת המילה", guess: true };
    if ((window.KK_ACADEMY || {})[w]) return { d: "מונח של האקדמיה ללשון העברית — ההגדרה בדף המונח באתר האקדמיה", src: "האקדמיה ללשון העברית" };
    return null;
  };
  const firstSense = e => { const x = e && (e.s || []).find(y => y[1] && y[1].length < 200 && !/^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת)/.test(y[1])); return x || null; };
  function minDef(r) {
    if (!r) return null; { const n0 = r.n.replace(/ ה(?=[א-ת]{2})/g, " "), e0 = n0 !== r.n && !(r.s || []).some(x => x[1] && !/^(ערך באנצ׳|ניתוחים אפשריים|מילה שאינה|אין לה ערך)/.test(x[1])) && D.map.get(n0), x0 = e0 && firstSense(e0); if (x0) return { d: x0[1], src: (x0[2] || "") + " · בערך " + e0.title }; } /* 4.34.0 (madaei#1154) */
    if (hasReal(r.n) || realS(r).length > 0) return null;
    let d = WDF(r.title) || WDF(r.n); if (d) return { d, src: "ויקימילון — ההגדרה הראשונה בערך" };
    /* 4.3.0 (#108): פירוש שנכתב בלי מקור (data/mindef.js), וכתיב מלא/חסר של מילה שיש לה פירוש */
    const md = MDF(r.title) || MDF(r.n); if (md) return md;
    const f = r.form || {};
    for (const b of f.bases || []) { if (b.how === "~") continue; const x = WDF(b.r.title) || WDF(b.r.n); if (x) return { d: `נטייה של «${b.r.title}»: ${x}`, src: "ויקימילון · הניתוח — התוסף" }; const y = MDF(b.r.title) || MDF(b.r.n); if (y) return { d: `נטייה של «${b.r.title}»: ${y.d}`, src: y.src + " · הניתוח — התוסף" }; }
    for (const sp of D.splits(r.n)) { const e = D.map.get(sp.rest), x = firstSense(e); if (x) return { d: `${sp.p}' + «${e.title}»: ${x[1]}`, src: (x[2] || "") + " · הפירוק לאות שימוש — התוסף" }; const w = WDF(sp.rest); if (w) return { d: `${sp.p}' + «${KK.refinal(sp.rest)}»: ${w}`, src: "ויקימילון · הפירוק — התוסף" }; }
    return null;
  }
  function minDefRow(r) { const m = minDef(r); return m ? `<div class="mindef"><h4 class="gh">פירוש קצר${m.guess ? " (משוער)" : ""}</h4>${grid(`<div class="sense"><div class="sbody">${esc(m.d)}<span class="src">מקור: ${esc(m.src)}</span></div></div>`)}<p class="note">אפשר לתקן או להוסיף פירוש בכפתור "+ הוספת פירוש".</p></div>` : ""; } /* 4.9.0 (#120): הפירוש הקצר בכרטיס כמו שאר הפירושים, לא בשורה נפרדת */
  /* 4.26.1 (#224): מילה בלי ערך במילון שיש לה ״פירוש קצר״ (גם ממאגר הפירושים הקצרים, מכתיב אחר או מהבסיס) — לא לכתוב ״מילה שאינה במאגר הפירושים״ */
  D.virtual = (orig => function (w) { const v = orig.call(this, w), s0 = v && v.s && v.s[0];
    /* 4.29.0: כשיש פירוש אחר (פירוש קצר, ערך אמיתי או ערך בסיס) — בלי ״אין לה ערך במילון״ ובלי ״מקור: צורת המילה (התוסף)״ */
    if (s0 && /^צורת המילה/.test(s0[2] || "")) { try { const other = v.s.length > 1 || !!minDef(v);
      if (other && /^(מילה שאינה במאגר הפירושים|אין לה ערך במילון)/.test(s0[1] || "")) v.s.shift(); else if (other) v.s[0] = [s0[0], s0[1], ""]; } catch (e) { } }
    return v; })(D.virtual);
  /* 4.14.0 (#133, שלב 1 — סמיכות): משמעות נוספת אפשרית כשהמילה היא צורת נסמך של מילה שיש לה פירוש.
     מוצג תמיד (גם כשיש למילה פירוש משלה), כאריח באותו עיצוב של שאר הפירושים — ״ערות (הארץ)״ ← נסמך של ״ערוה״.
     כללים: נקבה ־ה ← ־ת (ערוה/ערות, מלכה/מלכת); רבים ־ים ← ־י (דברים/דברי); זוגי ־יים ← ־י (ידיים/ידי).
     הגזירה אוטומטית — מסומנת ״לא אומת״. ההמשך (כל המשמעויות עם מקור, תצוגה אחידה) — ר׳ #133. */
  function constructCands(w) {
    const out = [];
    if (!w || w.length < 3) return out;
    if (/ת$/.test(w)) out.push(["נסמך של", w.slice(0, -1) + "ה"]);
    if (/[^י]י$/.test(w)) { out.push(["נסמך רבים של", KK.refinal(w.slice(0, -1))]); out.push(["נסמך רבים של", KK.refinal(w.slice(0, -1) + "ים")]); out.push(["נסמך זוגי של", KK.refinal(w.slice(0, -1) + "יים")]); }
    return out;
  }
  function constructRow(r) {
    const w = KK.refinal(r.n || ""), seen = new Set(), tiles = [];
    for (const [lab, v] of constructCands(w)) {
      if (v === w || seen.has(v)) continue; seen.add(v);
      const e = D.map.get(v), x = firstSense(e);
      const g = x ? x[1] : (WDF(v) || ((window.KK_MINDEF || {})[v] || [])[0] || "");
      if (!g) continue;
      tiles.push(`<div class="sense"><div class="sbody"><b>${esc(lab)} «${esc(e ? e.title : v)}»</b>: ${esc(g)}<span class="src">מקור: ${esc(x ? (x[2] || "המילון") : "ויקימילון / פירוש קצר")} · הסמיכות — התוסף, לא אומת</span><button class="chip" data-go="${esc(e ? e.title : v)}">לערך «${esc(e ? e.title : v)}» ›</button></div></div>`);
    }
    tiles.splice(2);
    return tiles.length ? `<div class="mindef cstr"><h4 class="gh">אפשרות נוספת — צורת נסמך</h4>${grid(tiles.join(""))}</div>` : "";
  }
  function formRow(r) {
    const f = r.form || {}, t = f.t || D.firstRef(r.n), sp = D.splits(r.n), bs = f.bases || [];
    const parts = [];
    if (t) parts.push(`<div class="row inl"><b>בתנ"ך</b><div class="chips"><button class="chip pri" data-psk="${esc(t.ref + "|" + r.n)}" title="פתיחת המופע הראשון"><i class=oi data-i=pin></i> ${esc(t.ref)}</button></div><span class="note">${t.v ? esc(t.v) + " · " : ""}${t.c} מופעים בצורה זו</span><div class="vq note" data-vq="${esc(t.ref + "|" + r.n)}"></div><span class="note"> — הקונקורדנציה למילה; לכל צורות השורש — מדף השורש</span></div>`);
    else { /* 2.1.3: המילה בתנ"ך רק עם אות שימוש (אביונה ← הָאֲבִיּוֹנָה) — לא לכתוב "אינה בתנ"ך" */
      const L = D.lex, pf = []; if (L) for (const p of ["ה", "ו", "ב", "כ", "ל", "מ", "ש", "וה", "וב", "וכ", "ול", "ומ", "מה", "שה", "בה", "כה", "לה"]) { const x = L.tnkGet(p + r.n); if (x) pf.push({ p, x }); if (pf.length >= 4) break; }
      if (pf.length) parts.push(`<div class="row inl"><b>בתנ"ך</b><div class="chips">${pf.map(({ p, x }) => `<button class="chip pri" data-psk="${esc(x.ref + "|" + p + r.n)}" title="פתיחת המופע הראשון"><i class=oi data-i=pin></i> ${esc(p + "' + " + KK.refinal(r.n))} · ${esc(x.ref)}</button>`).join("")}</div><span class="note">המילה נמצאת בתנ"ך עם אות שימוש${pf[0].x.v ? " (" + esc(pf[0].x.v) + ")" : ""} — הקונקורדנציה למילה; לכל צורות השורש — מדף השורש</span></div>`);
      else parts.push(`<div class="row inl"><b>בתנ"ך</b><span class="note">הצורה הזו, גם עם אותיות שימוש, אינה בתנ"ך — קונקורדנציה לשורש — מדף השורש</span></div>`); }
    if (f.morph && f.morph.length) parts.push(`<div class="row inl"><b>ניתוח</b><span>${f.morph.map(esc).join("<br>")}</span></div>`);
    if (bs.length && bs[0].how !== "~") parts.push(chipRow("ערך הבסיס", bs.map(b => b.r.title).filter((x, i, a) => a.indexOf(x) === i)));
    if (sp.length) parts.push(`<div class="row inl"><b>אפשר גם</b><div class="chips">${sp.map(x => `<button class="chip" data-go="${esc(x.rest)}">${esc(x.p)} + ${esc(KK.refinal(x.rest))}</button>`).join("")}</div><span class="note">אות שימוש ומילה (לפי ההקשר)</span></div>`);
    if (r.virtual && !f.known) parts.push(`<p class="note">המילה אינה במאגרי הצורות (תנ"ך, Hspell, מילוג, ויקימילון, האקדמיה). ייתכן שהיא בכתיב אחר — אפשר לחפש אותה באוצריא ובקונקורדנציה.</p>`);
    parts.push(`<div class="row inl"><b>תיקון</b><div class="chips"><button class="chip pri" data-addw="${esc(r.title)}"><i class=oi data-i=edit></i> + הוספת פירוש (נשמר אצלך${window.KK_NOREP ? "" : " ונשלח לכולם"})</button><button class="chip" data-rep="-1">דיווח טעות / תיקון שורש</button></div><span class="note">הפירוש נשמר מיד אצלך${window.KK_NOREP ? "" : " ונשלח למפתח להוספה לכולם"}. לקישור לערך אחר כתבו [[שם הערך]]</span></div>`);
    return parts.join("");
  }
  try { window.KK_LOAZ = Object.assign(window.KK_LOAZ || {}, { "אבולוציה": "לטינית", "אקסיומה": "יוונית" }); } catch (e) {} /* 2.7.2: #47 */
  let LZN = null; function lzOf(r) { const L = window.KK_LOAZ || {}; if (!LZN) { LZN = new Map(); for (const [w, l] of Object.entries(L)) LZN.set(KK.unfinal(KK.norm(w)), l); } return L[r.title] || LZN.get(KK.unfinal(KK.norm(r.title))) || LZN.get(KK.unfinal(r.n)) || ""; } /* 2.7.0 */
  /* 3.0.0 (#76): ערך שכולו הוספות של המשתמש — מציגים גם את הערך הקרוב שבמילון (כתיב מלא/חסר, צורת בסיס), כדי שההוספה תהיה בנוסף ולא במקום */
  const userOnly = r => (r.s || []).length > 0 && r.s.every(x => /^הוספה שלך/.test(x[2] || ""));
  function nearRow(r) { const near = [D.find && D.find(r.n), ...pleneAlts(r.title)].filter(x => x && x.n !== r.n && !userOnly(x)); const u = near.filter((x, i) => near.findIndex(y => y.n === x.n) === i).slice(0, 8);
    return u.length ? `<div class="row inl"><b>במילון</b><div class="chips">${u.map(x => `<button class="chip" data-go="${esc(x.title)}" title="${esc((x.s[0] || [])[1] || "")}">${esc(x.title)}</button>`).join("")}</div><span class="note">הפירוש שלך נוסף בנוסף לערכים שבמילון</span></div>` : ""; }
  function open(r, push = true) {
    if (!r) return; if (push && cur) stack.push(cur.n); cur = r; mode = "word"; tabs();
    ST.hist = [r.title, ...ST.hist.filter(x => x !== r.title)].slice(0, 60); saveNow();
    const lzLang = lzOf(r), nmNo = !ST.nameRoot && isName(r.n), isAram = (r.s || []).some(x => /ארמ/.test(x[2] || "") || /^ארמית|\(ארמית\)|בארמית/.test(x[1] || ""));
    const noRoot = lzLang && !ST.loazRoot ? "מילה לועזית (מ" + lzLang.replace(/,/g, " / ") + ") — אין לה שורש לפי כללי העברית" : nmNo ? "שם של אדם — אין שורש (ברירת מחדל)" : r.n.includes(" ") ? "צירוף או שם של כמה מילים — אין לו שורש אחד; השורש של כל מילה בערך שלה" : isAram && !ST.aramRoot ? "מילה ארמית — אין שורש (ברירת מחדל; אפשר להפעיל בהגדרות)" : r.virtual && !(r.form && r.form.t) && !D.analyze(r.n).ok && !ST.loazRoot ? "מילה שאינה מוכרת (לועזית, ארמית, שם או מונח חדש) — השורש אינו מאומת ולכן אינו מוצג; אפשר להפעיל בהגדרות" : "";
    const isAcr = /["'״׳]/.test(r.title), an = D.analyze(r.n), root = an.root, bin = an.binyan;
    const same = isAcr ? [] : rootWords(root).filter(x => x !== r.n).slice(0, 30).map(x => ({ title: KK.refinal(x) }));
    const sim = D.similar(r.n, 14).map(k => D.get(k)).filter(Boolean);
    const nb = D.neighbors(r.n);
    const links = {}; for (const [k, t] of r.l || []) if (!(k === "נרדף" && (ACR.test(t) || ACR.test(r.title)))) (links[k] = links[k] || []).push(t);
    $("#out").innerHTML =
      `<div class="pager"><span>${stack.length ? `<button class="chip" id="back">→ חזרה</button>` : ""}</span><button class="chip" id="allback" title="חזרה לרשימת כל המילים">כל המילים ←</button></div>
       <div class="hero"><h2>${esc(r.title)}</h2>${lzLang ? `<p class="lzbadge">מילה לועזית · ${esc(lzLang.replace(/,/g, " / "))}</p>` : isAram ? `<p class="lzbadge">ארמית</p>` : ""}${window.KKB ? KKB.hero(r) : ""}</div>` + formRow(r) + (isAcr ? "" : pleneRow(r.title)) + (isAcr ? "" : noRoot ? `<div class="row"><b>שורש</b><span class="note">${noRoot}</span>${nmNo ? ` <button class="chip" id="nmroot" title="אפשר לשנות גם בהגדרות">הצגת שורש לשמות</button>` : ""}</div>` :       `<div class="row"><b>${an.src === "user" ? "שורש (לפי התיקון שלך)" : an.ok ? (an.src === "rd" ? "שורש (מאומת מול ספר השרשים) · בניין משוער" : "שורש (נמצא במילון) · בניין משוער") : "שורש משוער, לא מאומת"}</b><div class="chips"><button class="chip pri" data-root="${esc(root)}">שורש: ${esc(KK.refinal(root))}</button>${(an.alts || []).map(x => `<button class="chip" data-root="${esc(x)}">או: ${esc(KK.refinal(x))}</button>`).join("")}<button class="chip" data-gram="הבניינים"><i class=oi data-i=book></i> ${esc(bin)} — בדקדוק</button>${IA("conjBtn", r, an)}</div>
       <span class="note">זיהוי השורש והבניין הוא הערכה אוטומטית ועלול לטעות.</span></div>`) + (userOnly(r) ? nearRow(r) : "") +
      (selWords.length > 1 ? `<div class="row selrow"><b>מילים בבחירה</b><div class="chips"><button class="chip" data-comb="1"><i class=oi data-i=clip></i> דף משולב</button>${selWords.map(t => chip(t, "", t === r.title ? "pri" : "")).join("")}</div></div>` : "") +
      `<div class="row"><div class="chips"><button class="chip pri" id="osearch">${IC.search} חפש באוצריא</button>${mhChips(isAcr ? [] : MH.find([r.n, ...(selCtx.words || [])], D))}${hmChips([r.title, selCtx.raw].filter(Boolean), (r.s || []).some(x => /אנצ׳ תורנית/.test(x[2] || "")) ? new Set(hmFind([r.title]).map(h => h.id)) : null)}${window.KKSD ? KKSD.chips([r.title, selCtx.raw]) : ""}<button class="chip" id="orel"><i class=oi data-i=book></i> פסוקים ומפרשים קשורים</button><button class="chip" id="oconc"><i class=oi data-i=lib></i> קונקורדנציה לתנ"ך</button><button class="chip" data-syn="${esc(r.title)}" title="נרדפים במאגר, והמילה בהכרמל ובספרי הנרדפות שבספרייה">נרדפות</button><button class="chip" id="ofirst" title="חיפוש המילה בספרייה לפי סדר התקופות">מקור ראשון בספרייה (משוער)</button><button class="chip" data-xplug="gematria" data-w="${esc(r.title)}" title="התוסף גימטריא מתקדמת — המילה מועתקת ללוח">גימטריא ↗</button><button class="chip" data-xplug="parparaot" data-w="${esc(r.title)}" title="התוסף פרפראות לתנ״ך (דילוגי אותיות, גימטריה, ראשי תיבות) — המילה מועתקת ללוח">פרפראות לתנ"ך ↗</button><button class="chip" data-xplug="zim" data-w="${esc(r.title)}" title="התוסף קורא ZIM (ויקיסוגיה, מילון כלי קודש ועוד) — המילה מועתקת ללוח, להדבקה בחיפוש שם">קורא ZIM ↗</button></div></div><div id="rel"></div><div id="first"></div>` +
      (isAcr ? "" : `<div class="row"><b>במילוני הספרייה</b><div class="chips">${an.ok ? `<button class="chip" data-rdk="${esc(root)}">ספר השרשים לרד"ק — שורש ${esc(KK.refinal(root))}</button>` : ""}<button class="chip" data-lib="bachur">ספר הבחור</button><button class="chip" data-lib="shivim" title="רס&quot;ג — שבעים המילים הבודדות (ספרייה גרסה 37)">שבעים המילים (רס"ג)</button><button class="chip" data-lib="karmel" title="הכרמל למלבי&quot;ם — הערך בספר שבספרייה">הכרמל (מלבי"ם)</button>${online ? `<button class="chip" id="omilog" data-ext="milog">מילוג ↗</button><button class="chip" data-ext="wiktionary">${wkHas(cur.title.replace(/[^\u05D0-\u05EA ]/g, "")) ? "ויקימילון — הערך ↗" : "ויקימילון (חיפוש) ↗"}</button><button class="chip" data-ext="wikisource">ויקיטקסט ↗</button><button class="chip" data-ext="academy">האקדמיה ללשון ↗</button>` : ""}</div>${online ? `<span class="note">קישורים חיצוניים בלבד, נפתחים בדפדפן ומוסתרים רק כשאוצריא מוגדרת "ללא גישה לאינטרנט". התוכן שם אינו מסונן.</span>` : ""}</div>`) +
      (lzLang ? `<div class="row"><b>שפת המקור</b><span>${esc(lzLang.replace(/,/g, ", "))}</span></div>` : "") + mhDefRow(r) + minDefRow(r) + sensesHtml(r) + constructRow(r) + `<div id="otzd"></div><div id="otzb"></div>` + 
      Object.entries(links).map(([k, a]) => chipRow(k.replace("_", " "), a)).join("") +
      "" +
      (isAcr ? "" : `<div id="libhits"></div>`) +
      
      (same.length ? chipRow("מאותו שורש", same.map(x => x.title)).replace(/<\/div><\/div>$/, `<button class="chip pri" data-root="${esc(root)}">כל המילים מהשורש ←</button></div></div>`) : "") + chipRow("מילים דומות", sim.map(x => x.title)) +
      `<div class="pager">${nb.prev ? chip(nb.prev.title, "", "") .replace(">", ">→ ") : "<span></span>"}${nb.next ? chip(nb.next.title).replace(">", ">← ") : ""}</div>` + `<p class="wordcopy">© כל הזכויות שמורות — לשון הקודש, תוסף לאוצריא · Hadabadra</p>`; /* 4.21.0 (#195) */
    if (!isAcr) fillLibHits(r.title.replace(/[^\u05D0-\u05EA ]/g, ""), $("#libhits")); radakMark(); relMark(r); bookMark(r); { const nw = KK.norm(r.title); if (isAcr || isAram || !(r.s || []).length) otzDict(nw, $("#otzd")); if (isName(r.n)) otzBio(nw, $("#otzb")); else if (isAcr || D.get(r.n) && (r.s || []).some(x => /אישים|ראשי תיבות/.test(x[2] || ""))) otzBio(r.title, $("#otzb"), true); /* 2.9.2: גם ר"ת של אדם (רמב"ם) — רק בהתאמה מדויקת לכינוי */ } /* 2.9.0 */
    document.querySelectorAll("[data-vq]").forEach(verseQuote);
    $("#out").scrollTop = 0; if (HOST) ENG.top(); else window.scrollTo(0, 0);
  }
  /* מילונים מתוך ספריית אוצריא (רד"ק, ספר הבחור): מאתרים את הספר ופותחים אותו על השורש/המילה */
  const LOAZ_URL = "https://hebrew-academy.org.il/%d7%90%d7%99%d7%9a-%d7%90%d7%95%d7%9e%d7%a8%d7%99%d7%9d-%d7%91%d7%a2%d7%91%d7%a8%d7%99%d7%aa/"; /* 2.5.2: כפתור "לועזית" — כרגע קישור בלבד (האתר חוסם שאיבת רשימה) */
  const LIB = { radak: ["ספר השרשים", /רד"?ק|רדק/], bachur: ["ספר הבחור", /^ספר הבחור/], tzachot: ["צחות", /צחות/], karmel: ["הכרמל", /כרמל/], gra: ["אבן שלמה", /אבן שלמה/], nirdafim: ["שמות הנרדפים", /נרדפים/], shivim: ["שבעים המילים הבודדות", /שבעים המ[יל]+ים הבודדות|המלים הבודדות/] }; /* 3.0.0 (#77): ספר רס"ג החדש בספרייה */ /* 2.5.0: הכרמל וספרי הנרדפות */
  async function openLib(which) { return openLibTerm(which, which === "radak" ? KK.refinal(D.analyze(cur.n).root) : cur.title.replace(/[^\u05D0-\u05EA ]/g, "")); }
  /* קונקורדנציה לתנ"ך: כל צורות השורש שבמילון, וכל המופעים שלהן בתנ"ך מתוך ספריית אוצריא */
  async function showConc(r, whole) {
    mode = "conc"; tabs(); const an0 = D.analyze(r.n), an = r.form && r.form.root ? { ...an0, root: r.form.root, ok: true } : (D.firstRef(r.n) && D.firstRef(r.n).root ? { ...an0, root: D.firstRef(r.n).root, ok: true } : an0); $("#out").classList.add("wide");
    /* 2.1.0: כל צורות השורש שבתנ"ך (בכל הנטיות), ואחריהן צורות מהמילון; צורה עם אות שימוש שהצורה בלעדיה כבר ברשימה — מכוסה בחיפוש עם קידומות */
    const all = (!whole ? [r.n] : [r.n, ...D.tnkByRoot(an.root), KK.refinal(an.root), ...D.byRoot(an.root).map(x => x.title)]).map(x => KK.refinal(KK.norm(x).replace(/[^א-ת]/g, ""))).filter((x, i, a) => x && a.indexOf(x) === i);
    const fset = new Set(all), forms = all.filter((x, i) => i === 0 || ![1, 2].some(k => /^[והבכלמש]+$/.test(x.slice(0, k)) && fset.has(x.slice(k)))).slice(0, 220);
    $("#out").innerHTML = `<div class="chead"><h2>קונקורדנציה: ${esc(r.title)}</h2><button class="chip" id="cback" title="חזרה לערך">חזרה לערך ←</button></div><p class="note">${whole ? "כל צורות השורש" : "המילה בלבד (עם אותיות שימוש)"} · שורש ${esc(KK.refinal(an.root))}${an.ok ? "" : " (משוער)"}${whole ? "" : ` · <button class="chip" data-rconc="${esc(an.root)}">קונקורדנציה לכל צורות השורש</button>`} · ${forms.length} צורות · ${ST.concAll ? "מכל ספריית אוצריא" : "מתוך ספרי התנ\"ך בלבד"}, כולל קידומות. <a href="#" id="cscope">${ST.concAll ? "הגבל לתנ\"ך" : "חפש בכל הספרייה"}</a></p><div class="row"><div class="search mini"><input id="cq" placeholder="הוסיפו צורה לחיפוש…"></div></div><div id="cforms" class="chips"></div><div id="cchart"></div><div id="conc"><p class="note"><span class="spin"></span>אוסף מופעים…</p></div>`;
    const card = (x, q) => `<a class="res" href="#" data-open='${esc(JSON.stringify({ id: x.id, bookId: x.bookId, type: x.type, index: x.index, q }))}'><b>${esc(plain(x.reference || x.book || ""))}</b><span>${hlForm(x.text, q)}</span></a>`;
    const out = [], box = () => $("#conc"); let pick = "";
    const draw = () => {
      const total = out.reduce((t, x) => t + x.res.length, 0), fb = $("#cforms"); if (!box()) return;
      fb.innerHTML = `<button class="chip ${pick ? "" : "pri"}" data-cf="">הכל · ${total}</button>` + out.map(x => x.res.length ? `<button class="chip ${pick === x.f ? "pri" : ""}" data-cf="${esc(x.f)}">${esc(x.f)} · ${x.res.length}${ST.concAll && x.res.length >= CMAX ? "+" : ""}</button>` : `<button class="chip zero" disabled title="ללא מופעים${ST.concAll ? "" : " בתנ\"ך"}">${esc(x.f)} · 0</button>`).join(""); /* 2.0: צורה ללא מופעים מוצגת בשורה עם 0, לא בתחתית */
      const shown = out.filter(x => !pick || x.f === pick), bf = IA("concChart", shown, draw) || null; /* 2.0: התפלגות לפי ספר + סינון לספר */
      box().innerHTML = `<div class="results conc">${shown.map(x => x.res.filter(y => !bf || bf(y)).map(y => card(y, x.f)).join("")).join("")}</div>`;
    };
    $("#cback").onclick = () => { mode = "word"; open(r, false); };
    $("#cforms").onclick = e => { const b = e.target.closest("[data-cf]"); if (b) { pick = b.dataset.cf; draw(); } };
    const books = ST.concAll ? null : await tanakhBooks();
    const add = async f => {
      let res = await runSearch(f, ST.concAll ? { limit: CMAX, order: "catalogue" } : books && books.length ? { books, limit: 20000, order: "catalogue" } : { categories: ["/תנך"], limit: 20000, order: "catalogue" });
      if (!ST.concAll) res = res.filter(isTanakh);
      const seen = new Set(out.flatMap(x => x.res.map(y => y.id + "#" + y.index)));
      out.push({ f, res: res.filter(y => !seen.has(y.id + "#" + y.index)) }); out.sort((a, b) => b.res.length - a.res.length); draw();
    };
    for (const f of forms) { if (mode !== "conc") return; await add(f); }
    if (!out.some(x => x.res.length) && box()) box().innerHTML = '<p class="hint">לא נמצאו מופעים, או שהחיפוש אינו זמין כרגע.</p>';
    const cs = $("#cscope"); if (cs) cs.onclick = e => { e.preventDefault(); ST.concAll = !ST.concAll; save(); showConc(r); };
    const cq = $("#cq"); if (cq) cq.onkeydown = e => { if (e.key === "Enter" && cq.value.trim()) { add(KK.norm(cq.value)); cq.value = ""; } };
  }
  const CMAX = 400;
  /* 1.8.0: ספרי התנ"ך בשמם המלא. קודם "דברי הימים" ו"שיר השירים" פוצלו למילים, וכל ספר שמתחיל ב"דברי"/"שיר"/"רות" נחשב תנ"ך */
  const TNK = ["בראשית", "שמות", "ויקרא", "במדבר", "דברים", "יהושע", "שופטים", "שמואל א", "שמואל ב", "מלכים א", "מלכים ב", "ישעיהו", "ירמיהו", "יחזקאל", "הושע", "יואל", "עמוס", "עובדיה", "יונה", "מיכה", "נחום", "חבקוק", "צפניה", "חגי", "זכריה", "מלאכי", "תהלים", "תהילים", "משלי", "איוב", "שיר השירים", "רות", "איכה", "קהלת", "אסתר", "דניאל", "עזרא", "נחמיה", "דברי הימים א", "דברי הימים ב"];
  const TSET = new Set(TNK), CHAP = /^(טו|טז|ק?[יכלמנסעפצ]?[א-ט]?)[,:\s]/;
  const bookOf = x => plain(x.bookTitle || x.title || x.book || "").replace(/^ספר /, "").trim();
  const isTanakh = x => { const b = bookOf(x); if (b) return TSET.has(b); const ref = plain(x.reference || x.bookId || "").replace(/^ספר /, "");
    return TNK.some(t => ref.startsWith(t + " ") && CHAP.test(ref.slice(t.length + 1)) && ref.slice(t.length + 1).search(/[,:\s]/) > 0); };
  let tnkCache = null;
  async function tanakhBooks() {
    if (tnkCache) return tnkCache; const got = [];
    for (const t of TNK) { const f = await call("library.findBooks", { query: t, limit: 8 }); const b = (f.success && Array.isArray(f.data) ? f.data : []).find(x => String(x.title || "").replace(/^ספר /, "").trim() === t);
      if (b && !got.some(g => g.bookId === b.bookId)) got.push({ bookId: b.bookId, type: b.type || "text" }); }
    return (tnkCache = got.length >= 30 ? got : null);
  }
  /* מצב מקוון לפי אוצריא (כולל ההגדרה "ללא גישה לאינטרנט") — קישורים חיצוניים מוסתרים כשאין חיבור */
  let online = false;
  async function checkOnline(force) {
    try { let r = await call("app.getConnectivity", force ? { forceRefresh: true } : {});  online = !(r.success && r.data && r.data.isOfflineMode); } /* 1.7.1: מוסתר רק כשאוצריא במצב "ללא גישה לאינטרנט" */ catch (e) { online = false; }
  }
  window.addEventListener("online", () => checkOnline(true)); 
  let WK = null; const wkHas = w => { if (!WK) WK = new Set(String(window.KK_WIKT || "").split("|")); return WK.has(w); }; /* 1.10.0: קישור ישיר לערך בוויקימילון כשהערך קיים */
  const EXT = { wiktionary: w => wkHas(w) ? "https://he.wiktionary.org/wiki/" + encodeURIComponent(w) : "https://he.wiktionary.org/w/index.php?search=" + encodeURIComponent(w), wikisource: w => "https://he.wikisource.org/w/index.php?search=" + encodeURIComponent(w), milog: w => "https://milog.co.il/" + encodeURIComponent(w.replace(/ /g, "_")), academy: w => "https://hebrew-academy.org.il/?s=" + encodeURIComponent(w) };
  async function openExt(k) { const r = await call("app.openUrl", { url: EXT[k](cur.title.replace(/[^\u05D0-\u05EA ]/g, "")) }); if (!r || r.success === false) call("ui.showMessage", { message: "לא ניתן לפתוח את האתר" }); }
  async function openEven() {
    copyText(cur.title.replace(/[^\u05D0-\u05EA ]/g, ""));
    const r = await call("app.openUrl", { url: "https://www.even-shoshan.co.il/" });
    call("ui.showMessage", { message: r && r.success !== false ? "המילה הועתקה — הדביקו אותה בחיפוש של אבן שושן" : "לא ניתן לפתוח את האתר" });
  }
  /* ===== ספרי דקדוק (1.6.0): קורא מובנה עם תוכן עניינים, חיפוש וסימנייה; ייבוא ספר ידני; הצגה בספריית אוצריא ===== */
  const BUILTIN = { id: 1, title: (window.KK_GRAMMAR || {}).title || "יסודות הדקדוק", note: (window.KK_GRAMMAR || {}).note || "", text: (window.KK_GRAMMAR || {}).text || "" };
  const bookList = () => [{ id: 1, title: BUILTIN.title, builtin: true }, ...(ST.books || [])];
  async function getBook(id) {
    if (+id === 1) return BUILTIN;
    const meta = (ST.books || []).find(b => b.id === +id); if (!meta) return null;
    const r = await call("storage.get", { key: "book:" + id }); return r.success && r.data ? { ...meta, text: r.data } : null;
  }
  function parseBook(text) {
    const secs = []; let cur = { lv: 1, title: "פתיחה", lines: [] };
    for (const ln of String(text).split(/\r?\n/)) {
      const m = /^(#{1,3})\s+(.*)/.exec(ln);
      if (m) { if (cur.lines.length || secs.length) secs.push(cur); cur = { lv: m[1].length, title: m[2].trim(), lines: [] }; } else cur.lines.push(ln);
    }
    secs.push(cur);
    return secs.filter(x => x.title !== "פתיחה" || x.lines.some(l => l.trim())).map((x, i) => ({ ...x, id: "s" + i }));
  }
  function secHtml(x, q, bm) {
    const hl = t => { let h = esc(t).replace(/\[\[([^|\]]+)\|([^\]]*)\]\]/g, (m, a, b) => a === "חיפוש" ? `<a href="#" class="blink" data-srch="${b}"><i class=oi data-i=search></i> ${b}</a>` : a === "פסוק" ? `<a href="#" class="blink psk" data-psk="${b}"><i class=oi data-i=book></i> ${b.split("|")[0]}</a>` : `<a href="#" class="blink" data-lt="${a}" data-lq="${b}">${b ? a + ": " + b : a} ↗</a>`).replace(/\[\[([^\]]+)\]\]/g, (m, a) => `<a href="#" class="blink" data-lt="${a}">${a} ↗</a>`).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>"); if (q) { const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"); h = h.replace(re, m => `<mark>${m}</mark>`); } return h; };
    let out = "", list = false, tbl = null, rule = false;
    const flush = () => { if (list) { out += "</ul>"; list = false; } if (tbl) { out += `<div class="tblw"><table${tbl[0][0] === "צורה" ? ' class="glyph"' : ""}>${tbl.map((r, i) => `<tr>${r.map(c => i ? `<td>${hl(c)}</td>` : `<th>${hl(c)}</th>`).join("")}</tr>`).join("")}</table></div>`; tbl = null; } };
    for (const l of x.lines) {
      const t = l.trim();
      if (t.startsWith("|")) { if (list) { out += "</ul>"; list = false; } (tbl = tbl || []).push(t.slice(1).split("|").map(c => c.trim())); continue; }
      if (t.startsWith("- ")) { if (tbl) flush(); if (!list) { out += "<ul>"; list = true; } out += `<li>${hl(t.slice(2))}</li>`; continue; }
      { const rk = /^:(קצר|מקור|דוגמה):\s*(.*)$/.exec(t); if (rk) { flush(); rule = true; out += `<div class="rk rk-${({ "קצר": "s", "מקור": "m", "דוגמה": "d" })[rk[1]]}"><b>${({ "קצר": "בקצרה", "מקור": "מקור", "דוגמה": "דוגמה מן המקרא" })[rk[1]]}</b> ${hl(rk[2])}</div>`; continue; } }
      if (t.startsWith("!ציור:")) { flush(); const f = ((window.KK_GRAMMAR || {}).figs || {})[t.slice(6).trim()]; if (f) out += `<figure class="fig">${f}</figure>`; continue; }
      flush(); if (t) out += /^ראו גם/.test(t) ? `<p class="see">${hl(t).replace(/&quot;([^&]+?)&quot;/g, (m, x) => `<a href="#" class="blink" data-gsec="${x}">${x}</a>`)}</p>` : `<p>${hl(t)}</p>`;
    }
    flush();
    if (/טעמ/.test(x.title) && !/קמץ|שווא/.test(x.title)) out += `<div class="ainl"></div>`; /* 2.1.0: השמעת הטעמים במקומם בספר */
    return `<section class="bsec lv${x.lv}${rule ? " rule" : ""}" id="${x.id}"><h${x.lv + 2}>${hl(x.title)}${bm ? `<button class="bm${bm.on ? " on" : ""}" data-bm="${x.id}" title="סימנייה" aria-label="סימנייה">${bm.on ? "★" : "☆"}</button>` : ""}</h${x.lv + 2}>${out}</section>`;
  }
  async function showBooks() {
    mode = "books"; tabs(); $("#out").classList.add("wide");
    const lib = [["radak", "ספר השרשים לרד\"ק"], ["bachur", "ספר הבחור"], ["tzachot", "ספר צחות לראב\"ע"]];
    $("#out").innerHTML = `<h2>ספרי דקדוק</h2>
      <section class="card bk"><h3>ספרים שייבאתם</h3><div class="opt"><button class="chip pri" data-m2="rules"><i class=oi data-i=book></i> כללי הדקדוק (הספר המובנה)</button><button class="chip" data-m2="audio"><i class=oi data-i=vol></i> השמעת הטעמים</button><button class="chip" data-ia="prep"><i class=oi data-i=note></i> הכנה לפרק</button><button class="chip" data-m2="terms"><i class=oi data-i=text></i> מפתח מונחים</button><button class="chip" data-m2="taam"><i class=oi data-i=music></i> מפת פסוק לפי הטעמים</button></div>${bookList().filter(b => !b.builtin).map(b => `<div class="opt"><button class="chip pri" data-book="${b.id}"><i class=oi data-i=book></i> ${esc(b.title)}</button>${b.builtin ? `<small>מובנה בתוסף</small>` : `<button class="ib" data-delbook="${b.id}" title="הסרת הספר" aria-label="הסרת הספר">✕</button>`}</div>`).join("")}
        <div class="opt"><span>ייבוא ספר ידני<small>קובץ טקסט (.txt / .md) או HTML. כותרות: # פרק, ## סעיף (ב-HTML: h1–h3). הספר יופיע גם בספריית אוצריא.</small></span><label class="chip">⬆ ייבוא ספר<input type="file" id="bkfile" accept=".txt,.md,.html,.htm" hidden></label></div></section>
      <section class="card bk wide"><h3>ספרי הדקדוק שבספריית אוצריא</h3><div class="ltiles">${LIBGRAM.map(([t, a, d]) => `<button class="ltile" data-lt="${esc(t)}"><b>${esc(t)}</b><small>${esc(a)}${d ? " · " + esc(d) : ""}</small></button>`).join("")}</div><h4 class="gh">ספרים שהוספתם</h4><div class="ltiles">${(ST.extraGram || []).map(t => `<div class="ltile"><button class="chip" data-lt="${esc(t)}">${esc(t)}</button> <button class="ib" data-delgram="${esc(t)}" title="הסרה מהרשימה" aria-label="הסרה מהרשימה">✕</button></div>`).join("") || `<small class="note">עדיין לא נוספו ספרים.</small>`}</div><div class="opt"><span>הוספת ספר דקדוק מהספרייה<small>שם הספר כפי שהוא מופיע בספריית אוצריא. הספר ייכלל בחיפוש "בספרי הדקדוק שבספרייה".</small></span><input id="addgram" type="search" placeholder="שם הספר"><button class="chip" id="addgramb">הוספה</button></div>${online ? `<h4 class="gh">באתרים (נפתחים בדפדפן)</h4><div class="ltiles">${WEBGRAM.map(([t, d, u]) => `<button class="ltile" data-url="${esc(u)}"><b>${esc(t)} ↗</b><small>${esc(d)}</small></button>`).join("")}</div><p class="note">קישורים חיצוניים; התוכן שם אינו מסונן. מוסתרים כשאוצריא מוגדרת "ללא גישה לאינטרנט".</p>` : ""}<p class="note">נפתחים בקורא של אוצריא, אם הספר קיים בספרייה שלך. מתוך ערך במילון, ספר השרשים וספר הבחור נפתחים ישירות על השורש או המילה.</p></section>`;
    $("#bkfile").onchange = importBook;
    const addG = async () => { const t = $("#addgram").value.trim(); if (!t) return; const b = await findLibBook(t); if (!b) return call("ui.showMessage", { message: `הספר "${t}" לא נמצא בספרייה שלך. בדקו את השם המדויק.` }); if (gramTitles().includes(t)) return call("ui.showMessage", { message: "הספר כבר ברשימה." }); ST.extraGram = [...(ST.extraGram || []), t]; libGramBooks = null; save(); showBooks(); };
    $("#addgramb").onclick = addG; $("#addgram").onkeydown = e => { if (e.key === "Enter") addG(); };
  }
  async function importBook(e) {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    let txt = await f.text();
    if (/\.html?$/i.test(f.name)) { const d = new DOMParser().parseFromString(txt, "text/html"); d.querySelectorAll("script,style").forEach(x => x.remove());
      d.querySelectorAll("h1,h2,h3").forEach(h => h.textContent = "\n" + "#".repeat(+h.tagName[1]) + " " + h.textContent.trim() + "\n");
      d.querySelectorAll("li").forEach(li => li.textContent = "\n- " + li.textContent.trim()); d.querySelectorAll("p,br,div,tr").forEach(x => x.append("\n"));
      txt = d.body.textContent.replace(/\n{3,}/g, "\n\n"); }
    const id = Math.max(1, ...(ST.books || []).map(b => b.id)) + 1, title = f.name.replace(/\.[^.]+$/, "");
    const r = await call("storage.set", { key: "book:" + id, value: txt });
    if (O && (!r || r.success === false)) return call("ui.showMessage", { message: "הספר גדול מדי לשמירה בתוסף" });
    if (!O) memBooks[id] = txt;
    ST.books = [...(ST.books || []), { id, title }]; save(); syncLibrary(); showBooks();
  }
  const memBooks = {};
  async function readBook(id, target) {
    const b = +id === 1 ? BUILTIN : (await getBook(id)) || (memBooks[id] ? { ...(ST.books || []).find(x => x.id === +id), text: memBooks[id] } : null);
    if (!b) return call("ui.showMessage", { message: "הספר לא נמצא" });
    mode = +id === 1 ? "rules" : "books"; tabs(); $("#out").classList.add("wide"); const secs = parseBook(b.text);
    const bmk = () => (ST.bmarks || []).filter(m => m.id === +id), isBm = sid => bmk().some(m => m.sec === sid);
    const bmList = () => { const l = bmk(); return l.length ? `<b>סימניות</b>${l.map(m => `<a href="#" data-sec="${m.sec}" class="lv3">★ ${esc(m.title)}</a>`).join("")}<hr>` : ""; };
    const render = q => {
      const shown = q ? secs.filter(x => (x.title + "\n" + x.lines.join("\n")).includes(q)) : secs;
      setTimeout(() => window.KKAudio && KKAudio.inline($("#bview")), 0);
      $("#bview").innerHTML = (q ? `<p class="note">${shown.length} סעיפים מכילים "${esc(q)}"</p>` : "") + (shown.length ? shown.map(x => secHtml(x, q, { on: isBm(x.id) })).join("") : '<p class="hint">לא נמצא.</p>');
    };
    $("#out").innerHTML = `<div class="reader"><div class="rbar">${+id === 1 ? "" : `<button class="chip" id="bkback">→ ספרים</button>`}<h2>${esc(b.title)}</h2><input id="bq" type="search" placeholder="חיפוש בספר…">${+id === 1 ? `<button class="chip pri" data-m2="terms" title="מפתח המונחים של הספר"><i class=oi data-i=text></i> מפתח מונחים</button><button class="chip" data-m2="audio" title="השמעת הטעמים לפי העדות"><i class=oi data-i=vol></i> טעמים</button>` : ""}<details class="expm"><summary class="ib" title="ייצוא והורדה" aria-label="ייצוא והורדה">⬇</summary><div class="expl"><button class="chip" id="bkdoc">Word (.doc)</button><button class="chip" id="bkpdf">PDF / הדפסה</button><button class="chip" id="bkdl">דף אינטרנט (.html)</button><button class="chip" id="bktxt">טקסט (.txt)</button>${+id === 1 && online ? `<button class="chip" id="bkdocx">Word מעוצב (.docx) מ-GitHub ↗</button>` : ""}<small class="note">בכל קובץ — קישורי הורדה של התוסף</small></div></details></div>
      ${b.note ? `<p class="note">${esc(b.note)}</p>` : ""}
      <div class="rgrid"><nav class="toc"><small class="note">לחיצה כפולה על מילה בספר — ניתוח המילה (שורש, בניין, ערך).</small><div id="bml">${bmList()}</div><b>תוכן עניינים</b><input id="tq" type="search" placeholder="חיפוש כותרת…">${secs.map(x => `<a href="#" data-sec="${x.id}" class="lv${x.lv}">${esc(x.title)}</a>`).join("")}</nav><article id="bview"></article></div></div>`;
    render("");
    $("#bq").oninput = deb(e => render(e.target.value.trim()), 250);
    if ($("#bkback")) $("#bkback").onclick = showBooks;
    $("#tq").oninput = e => { const v = e.target.value.trim(); document.querySelectorAll(".toc a").forEach(a => a.classList.toggle("hid", !!v && !a.textContent.includes(v))); };
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => { for (const x of es) if (x.isIntersecting) { document.querySelectorAll(".toc a.on").forEach(a => a.classList.remove("on")); const a = document.querySelector(`.toc a[data-sec="${x.target.id}"]`); if (a) { a.classList.add("on"); a.scrollIntoView({ block: "nearest" }); } } }, { rootMargin: "-20% 0px -70% 0px" }) : null;
    if (io) document.querySelectorAll("#bview .bsec").forEach(x => io.observe(x));
    const bookHtml = word => `<!DOCTYPE html><html lang="he" dir="rtl"${word ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"' : ""}><head><meta charset="UTF-8"><title>${esc(b.title)}</title><style>body{font-family:David,serif;direction:rtl;line-height:1.7}h1,h2,h3,h4{font-family:David,serif}table{border-collapse:collapse}td,th{border:1px solid #999;padding:2px 6px}</style></head><body><h1>${esc(b.title)}</h1>${b.note ? `<p><i>${esc(b.note)}</i></p>` : ""}${secs.map(x => secHtml(x, "")).join("")}<hr><p>מתוך התוסף "לשון הקודש" לאוצריא. הורדת התוסף: <a href="${LINKS.gh}">GitHub</a> ${esc(LINKS.gh)} · <a href="${LINKS.store}">חנות התוספים של אוצריא</a> ${esc(LINKS.store)}</p></body></html>`;
    /* 2.1.0: ייצוא ל-Word מתוך התוסף (מסמך HTML ש-Word פותח עם הכותרות והטבלאות) */
    $("#bkdoc").onclick = () => { const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob(["\ufeff" + bookHtml(true)], { type: "application/msword" })); el.download = b.title.replace(/[\\/:*?"<>|]/g, "") + ".doc"; document.body.appendChild(el); el.click(); el.remove(); call("ui.showMessage", { message: "הספר הורד כקובץ Word" }); };
    if ($("#bkdocx")) $("#bkdocx").onclick = () => call("app.openUrl", { url: LINKS.gh });
    document.querySelector(".expm").addEventListener("click", e => { if (e.target.closest(".expl button")) e.currentTarget.removeAttribute("open"); });
    $("#bkdl").onclick = () => { const h = `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="UTF-8"><title>${esc(b.title)}</title></head><body style="font-family:David,serif;max-width:50em;margin:2em auto;line-height:1.7"><h1>${esc(b.title)}</h1>${b.note ? `<p><i>${esc(b.note)}</i></p>` : ""}${secs.map(x => secHtml(x, "")).join("")}<hr><p>מתוך התוסף "לשון הקודש" לאוצריא. הורדת התוסף: <a href="${LINKS.gh}">GitHub</a> · <a href="${LINKS.store}">חנות התוספים של אוצריא</a></p></body></html>`;
      const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob(["\ufeff" + h], { type: "text/html;charset=utf-8" })); el.download = b.title.replace(/[\\/:*?"<>|]/g, "") + ".html"; document.body.appendChild(el); el.click(); el.remove();
      copyText(`${LINKS.gh}\n${LINKS.store}`); call("ui.showMessage", { message: "הספר הורד; קישורי ההורדה של התוסף הועתקו" }); };
    { const rb = document.createElement("button"); rb.className = "chip"; rb.id = "bkrep"; rb.title = "סמנו קטע בספר ולחצו כדי לדווח עליו"; rb.textContent = "דיווח על קטע"; const tb = document.querySelector(".rbar .expm"); if (tb) tb.before(rb); else document.querySelector(".rbar").appendChild(rb); /* 2.4.6: היה בתוך תפריט הייצוא ולא נמצא */
      rb.onclick = async () => { const q = String(selText() || "").trim(); if (!q) return call("ui.showMessage", { message: "סמנו תחילה בספר את הקטע שצריך תיקון, ואז לחצו שוב." });
        const note = await askNote(q); if (note === null) return; /* prompt() חוסם באוצריא */
        const res = await call("feedback.report", { details: `ספר הדקדוק (${b.title}) — קטע לתיקון:\n«${q.slice(0, 600)}»\nהערה: ${note}\nתוסף: לשון הקודש ${window.KK_VERSION || ""}`, reportType: "content" });
        call("ui.showMessage", { message: res && res.success && res.data === "sent" ? "הדיווח נשלח. תודה!" : res && res.success && res.data === "queued" ? "הדיווח יישלח כשיהיה חיבור." : "הדיווח לא נשלח." }); }; }
    $("#bktxt").onclick = () => { const clean = t => t.replace(/\[\[([^|\]]+)\|([^\]]*)\]\]/g, (m, a, b2) => a === "חיפוש" ? b2 : a === "פסוק" ? "(" + b2.split("|")[0] + ")" : (b2 ? a + ": " + b2 : a)).replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/^:קצר:\s*/, "בקצרה: ").replace(/^:מקור:\s*/, "מקור: ").replace(/^:דוגמה:\s*/, "דוגמה מן המקרא: ");
      const txt = [b.title, b.note || "", ...secs.flatMap(x => ["", "=".repeat(Math.max(1, 4 - x.lv)) + " " + clean(x.title), ...x.lines.filter(l => !/^!ציור:/.test(l.trim())).map(l => clean(l.trim()).replace(/^\|\s*|\s*\|$/g, "").replace(/\s*\|\s*/g, " | "))]), "", "———", `מתוך התוסף "לשון הקודש" לאוצריא. הורדת התוסף: GitHub ${LINKS.gh} · חנות התוספים של אוצריא ${LINKS.store}`].join("\n").replace(/\n{3,}/g, "\n\n");
      const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob(["\ufeff" + txt], { type: "text/plain;charset=utf-8" })); el.download = b.title.replace(/[\\/:*?"<>|]/g, "") + ".txt"; document.body.appendChild(el); el.click(); el.remove(); call("ui.showMessage", { message: "הספר הורד כקובץ טקסט" }); };
    $("#bkpdf").onclick = async () => { $("#bq").value = ""; render(""); document.body.classList.add("printing"); const f = document.createElement("p"); f.className = "pfoot"; f.textContent = `הורדת התוסף "לשון הקודש": ${LINKS.gh} · ${LINKS.store}`; $("#bview").appendChild(f);
      const r = await call("ui.exportPdf", { fileName: b.title, pageSize: "a4", marginMm: 15 }); if (!r || r.success === false) await call("ui.print", { pageSize: "a4", marginMm: 15 }); document.body.classList.remove("printing"); f.remove(); };
    $("#bview").addEventListener("dblclick", () => { const w = String(selText() || "").trim().replace(/[^\u0591-\u05C7\u05D0-\u05EA"'״׳]/g, ""); if (/[\u05D0-\u05EA]{2,}/.test(w)) go(w); }); /* 1.10.0: ניתוח מילה מתוך הספר */
    $("#bview").addEventListener("click", e => { const t = e.target.closest("[data-bm]"); if (!t) return; e.preventDefault(); const sid = t.dataset.bm, x = secs.find(y => y.id === sid);
      ST.bmarks = isBm(sid) ? (ST.bmarks || []).filter(m => !(m.id === +id && m.sec === sid)) : [...(ST.bmarks || []), { id: +id, sec: sid, title: x ? x.title : sid }]; save();
      t.classList.toggle("on", isBm(sid)); t.textContent = isBm(sid) ? "★" : "☆"; $("#bml").innerHTML = bmList(); });
    $(".toc").onclick = e => { const a = e.target.closest("[data-sec]"); if (!a) return; e.preventDefault(); if ($("#bq").value) { $("#bq").value = ""; render(""); } const el = document.getElementById(a.dataset.sec); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); ST.lastSec = { id: +id, sec: a.dataset.sec }; save(); };
    const go2 = target ? secs.find(x => x.title.includes(target)) : (ST.lastSec && ST.lastSec.id === +id ? secs.find(x => x.id === ST.lastSec.sec) : null);
    if (go2) setTimeout(() => { const el = document.getElementById(go2.id); if (el) el.scrollIntoView({ block: "start" }); }, 50);
  }
  /* הצגת הספרים בספריית אוצריא (libraryBooks), כדי שיופיעו באיתור הספרים */
  function syncLibrary() { if (HOST) return; call("library.setProviderBooks", { provider: "klikodesh-dikduk", books: bookList().map(b => ({ id: b.id, title: b.title, categoryPath: "/דקדוק", author: b.builtin ? "לשון הקודש (תוסף)" : "", tags: ["דקדוק", "לשון הקודש", "ניקוד", "טעמים"] })) }); }
  /* 2.8.0 (#49 #51): ספר השרשים לרד"ק — אינדקס כותרות הערכים מתוכן העניינים של הספר (library.getBookToc), וקישור כל שורש לערך שלו בדיוק.
     שורש שאין לו ערך בספר — בלי קישור. הכלל חל על כל השורשים (לא תיקון של ערך בודד). אם האינדקס אינו זמין (גרסת אוצריא ישנה) — חוזרים לחיפוש בספר */
  let RDK = null; const RDK_STOP = new Set(["שרש", "שורש", "אות", "ערכ", "הקדמה", "פתיחה", "שער", "חלק"]);
  function radakToc() {
    if (RDK) return RDK;
    RDK = (async () => {
      const [q, must] = LIB.radak, f = await call("library.findBooks", { query: q, limit: 10 });
      const b = (f && f.success && Array.isArray(f.data) ? f.data : []).find(x => { const t = String(x.title || x.bookId); return t.includes(q) && must.test(t); });
      if (!b) return null;
      const r = await call("library.getBookToc", { bookId: b.bookId, type: b.type || "text" }), d = r && r.success ? r.data : null;
      const list = Array.isArray(d) ? d : d && (d.toc || d.entries || d.items || d.children) || [], map = new Map();
      const walk = a => { for (const e of a || []) { if (!e || typeof e !== "object") continue;
        const t = String(e.text || e.title || e.heading || e.name || ""), i = [e.index, e.lineIndex, e.line].find(x => typeof x === "number");
        const hs = t.replace(/<[^>]+>/g, "").replace(/[\u0591-\u05C7]/g, "").replace(/[^א-ת ]/g, " ").trim().split(/\s+/).filter(Boolean).map(x => KK.unfinal(x)).filter(x => !RDK_STOP.has(x));
        if (i !== undefined) for (const k of [hs.join(""), hs[0], hs[hs.length - 1]]) if (k && k.length >= 2 && k.length <= 5 && !map.has(k)) map.set(k, i);
        walk(e.children || e.items || e.subItems || e.entries); } };
      walk(list); return { b, map: map.size > 20 ? map : null };
    })().catch(() => null); return RDK;
  }
  const rdkKey = root => KK.unfinal(KK.norm(String(root || "")).replace(/[^א-ת]/g, ""));
  /* מסמן כפתורי רד"ק בדף: שורש שאין לו ערך בספר — הכפתור מושבת */
  async function radakMark() { const T = await radakToc(); if (!T || !T.map) return;
    document.querySelectorAll("#out [data-rdk]").forEach(b => { if (!T.map.has(rdkKey(b.dataset.rdk))) { b.disabled = true; b.classList.add("zero"); b.title = "אין ערך לשורש זה בספר השרשים לרד\"ק"; } }); }
  async function openLibTerm(which, term) {
    if (which === "radak" && term) { const T = await radakToc();
      if (T && T.map) { const i = T.map.get(rdkKey(term)); if (i === undefined) return call("ui.showMessage", { message: `לשורש "${KK.refinal(rdkKey(term))}" אין ערך בספר השרשים לרד"ק.` });
        const r = await call("reader.openBook", { bookId: T.b.bookId, type: T.b.type || "text", index: i }); if (r && r.success !== false) return; } }
    const [q, must] = LIB[which];
    const f = await call("library.findBooks", { query: q, limit: 10 });
    /* 1.7.0: רק ספר שמתאים בדיוק (קודם נלקח הספר הראשון ברשימה ונפתחו ספרים אחרים) */
    const b = (f.success && Array.isArray(f.data) ? f.data : []).find(x => { const t = String(x.title || x.bookId); return t.includes(q) && must.test(t); });
    if (!b) return call("ui.showMessage", { message: `הספר "${q}" לא נמצא בספרייה שלך.` });
    const hit = term ? (await runSearch(term, { books: [{ bookId: b.bookId, type: b.type || "text" }], limit: 1, order: "catalogue" }))[0] : null;
    const r = hit ? await call("reader.openBook", { id: hit.id, bookId: hit.bookId || b.bookId, type: hit.type, index: hit.index, searchQuery: term })
                  : await call("reader.openBook", { bookId: b.bookId, searchQuery: term || "" });
    if (!r || r.success === false) call("ui.showMessage", { message: `לא ניתן לפתוח את "${b.title || b.bookId}".` });
  }
  /* 1.8.0: פתיחת ספר מהספרייה לפי שמו (התאמה מדויקת לשם), אופציונלית על מונח בתוכו */
  async function openTitle(title, term) {
    const f = await call("library.findBooks", { query: title, limit: 15 }), clean = t => String(t || "").replace(/^ספר /, "").trim(), want = clean(title);
    const list = f.success && Array.isArray(f.data) ? f.data : [];
    const b = list.find(x => clean(x.title) === want) || list.find(x => clean(x.title).startsWith(want));
    if (!b) { for (const alt of [title.replace(/["״]/g, ""), title.replace(/^לועזי/, "לעזי"), title.split(" ")[0]]) { if (alt === title || alt.length < 3) continue; const f2 = await call("library.findBooks", { query: alt, limit: 15 }), l2 = f2.success && Array.isArray(f2.data) ? f2.data : []; const b2 = l2.find(x => clean(x.title).replace(/["״]/g, "").includes(alt.replace(/["״]/g, ""))); if (b2) return openBookTerm(b2, term); } /* 3.0.0 (#68): שמות חלופיים לספר */
      return call("ui.showMessage", { message: `הספר "${title}" אינו בספרייה שלך (ייתכן שיתווסף בעדכון ספרייה). אפשר לחפש את המילה בכל הספרייה בכפתור "חפש באוצריא".` }); }
    return openBookTerm(b, term);
  }
  async function openBookTerm(b, term) {
    const hit = term ? (await runSearch(term, { books: [{ bookId: b.bookId, type: b.type || "text" }], limit: 1, order: "catalogue" }))[0] : null;
    const r = hit ? await call("reader.openBook", { id: hit.id, bookId: hit.bookId || b.bookId, type: hit.type, index: hit.index, searchQuery: term })
                  : await call("reader.openBook", { bookId: b.bookId, searchQuery: term || "" });
    if (!r || r.success === false) call("ui.showMessage", { message: `לא ניתן לפתוח את "${b.title || title}".` });
  }
  const WEBGRAM = [["מילון אבן שושן", "האתר הרשמי — הורדת האפליקציה / רכישת המילון", "https://www.even-shoshan.co.il/"], ["מילוג", "מילון עברי־עברי מקוון", "https://milog.co.il/"], ["האקדמיה ללשון — מילון המונחים", "מונחי דקדוק ולשון", "https://terms.hebrew-academy.org.il/"], ["ויקימילון", "ערכים ונטיות", "https://he.wiktionary.org/"], ["האקדמיה ללשון העברית", "החלטות בדקדוק", "https://hebrew-academy.org.il/topic/hahlatot/grammardecisions/"], ["האקדמיה ללשון — המילים החדשות", "המילים שאישרה האקדמיה בכל שנה (כגון מזנבת)", "https://hebrew-academy.org.il/topic/milim/%d7%94%d7%9b%d7%99%d7%a8%d7%95-%d7%90%d7%aa-%d7%94%d7%9e%d7%99%d7%9c%d7%99%d7%9d-%d7%94%d7%97%d7%93%d7%a9%d7%95%d7%aa/"], ["האקדמיה ללשון — איך אומרים בעברית", "חלופות עבריות למילים לועזיות", "https://hebrew-academy.org.il/%d7%90%d7%99%d7%9a-%d7%90%d7%95%d7%9e%d7%a8%d7%99%d7%9d-%d7%91%d7%a2%d7%91%d7%a8%d7%99%d7%aa/"], ["היברובוקס", "ספרי דקדוק סרוקים (חיפוש באתר)", "https://hebrewbooks.org/"], ["ויקיטקסט", "חיפוש \"דקדוק\"", "https://he.wikisource.org/w/index.php?search=%D7%93%D7%A7%D7%93%D7%95%D7%A7"]];
  /* ספרי הדקדוק שבספריית אוצריא (לפי רשימת הספרייה) */
  const LIBGRAM = [["ספר השרשים", "רד\"ק", "מילון השורשים של המקרא"], ["ספר מכלול", "רד\"ק", "תורת הדקדוק השיטתית"], ["מחברת מנחם", "ר' מנחם בן סרוק", "מילון המקרא הראשון בעברית; שיטת השורש בן שתי אותיות"],
    ["ספר אותיות הנוח (תרגום ראבע)", "ר' יהודה חיוג'", "יסוד שיטת השורש בן שלוש אותיות"], ["ספר אותיות הנוח (תרגום רמבג)", "ר' יהודה חיוג'", ""], ["ספר פעלי הכפל (תרגום ראבע)", "ר' יהודה חיוג'", "השורשים הכפולים (ע\"ע)"], ["ספר פעלי הכפל (תרגום רמבג)", "ר' יהודה חיוג'", ""],
    ["ספר הנקוד (תרגום ראבע, מהדורת נוט)", "ר' יהודה חיוג'", "כללי הניקוד"], ["דקדוקי הטעמים", "ר' אהרן בן אשר", "יסודות הניקוד והטעמים ממסורת טבריה"], ["ספר זכרון", "ר' יוסף קמחי", ""], ["שפת יתר", "ראב\"ע", ""], ["צחות", "ראב\"ע", "ספר צחות"], ["אבן עזרא בראשית שיטה אחרת - דקדוק", "ראב\"ע", ""],
    ["מעשה אפוד", "ר' יצחק ב\"ר משה הלוי", ""], ["בינת מקרא", "ר' מנשה בן פורת", ""], ["רדיפי מיא", "ר' יהודה ליב אדל", ""], ["שפה לנאמנים", "ר' יהודה ליב אדל", ""],
    ["ספר הבחור", "ר' אליהו בחור", ""], ["פרקי אליהו", "ר' אליהו בחור", ""], ["ספר הרכבה", "ר' אליהו בחור", ""]];
  /* 1.9.0: חיפוש המילה בכל ספרי הדקדוק שבספרייה בבת אחת; מוצגים רק ספרים שיש בהם מופע, וכל כפתור נפתח על המופע */
  let libGramBooks = null;
  const gramTitles = () => [...LIBGRAM.map(x => x[0]), ...(ST.extraGram || [])];
  async function findLibBook(t) {
    const clean = x => String(x || "").replace(/^ספר /, "").trim();
    try { const f = await call("library.findBooks", { query: t, limit: 15 }); const l = f && f.success && Array.isArray(f.data) ? f.data : []; const b = l.find(x => clean(x.title) === clean(t)); return b ? { t, bookId: b.bookId, type: b.type || "text" } : null; } catch (e) { return null; }
  }
  async function gramBooks() {
    if (libGramBooks) return libGramBooks;
    return (libGramBooks = (await Promise.all(gramTitles().map(findLibBook))).filter(Boolean));
  }
  /* 1.9.1: אופציה בהגדרות — חיפוש גם בצורות השורש שבמילון (ST.gramRoot); מונה מופעים ותצוגה מקדימה בריחוף */
  async function fillLibHits(w, el) {
    if (!el || !w) return;
    const books = await gramBooks(); if (!books.length) return;
    let forms = [w];
    if (ST.gramRoot) { const an = D.analyze(w); if (an && an.root) forms = [w, ...D.byRoot(an.root).map(x => x.title.replace(/[^\u05D0-\u05EA]/g, ""))].filter((x, i, a) => x && x.length > 1 && a.indexOf(x) === i).slice(0, 8); }
    const bk = books.map(b => ({ bookId: b.bookId, type: b.type }));
    const all = (await Promise.all(forms.map(f => runSearch(f, { books: bk, limit: 60, order: "catalogue" }).then(r => r.map(h => ({ ...h, _q: f }))).catch(() => [])))).flat();
    const per = new Map(); for (const h of all) { const id = h.bookId; if (id == null) continue; const e = per.get(id) || per.set(id, { h, n: 0 }).get(id); e.n++; }
    const hits = books.filter(b => per.has(b.bookId)).map(b => ({ b, ...per.get(b.bookId) }));
    if (!el.isConnected || !hits.length) return;
    const tip = h => { const t = plain(h.text || "").replace(/\s+/g, " ").trim(); const i = t.indexOf(h._q); const s0 = Math.max(0, i - 60); return (s0 ? "…" : "") + t.slice(s0, s0 + 160) + (t.length > s0 + 160 ? "…" : ""); };
    el.innerHTML = `<div class="row inl"><b>בספרי הדקדוק שבספרייה</b><div class="chips">${hits.map(({ b, h, n }) => `<button class="chip" title="${esc(tip(h))}" data-open="${esc(JSON.stringify({ id: h.id, bookId: h.bookId, type: h.type, index: h.index, q: h._q }))}">${esc(b.t)} <small>(${n >= 60 ? "60+" : n})</small></button>`).join("")}</div></div>`;
  }
  /* 1.11.0: חיפוש חדש מתוך התוסף מנקה את הבחירה הקודמת (קודם נשארו "מילים בבחירה" ודף משולב מבחירה ישנה) */
  function clearSel() { selWords = []; selCtx = { raw: "", words: [] }; }
  function searchAll(q) { clearSel();
    const w = KK.norm(q), r = D.find(w), secs = parseBook(BUILTIN.text).filter(x => (x.title + "\n" + x.lines.join("\n")).includes(w));
    mode = "word"; tabs(); cur = r || null; $("#q").value = w;
    if (r) open(r); else lookup(w);
    if (secs.length) $("#out").insertAdjacentHTML("afterbegin", `<div class="row inl"><b>בספר הדקדוק</b><div class="chips">${secs.slice(0, 12).map(x => `<button class="chip" data-gsec="${esc(x.title)}" data-gq="${esc(w)}"><i class=oi data-i=book></i> ${esc(x.title)}</button>`).join("")}</div></div>`);
  }
  function lookup(text, push = true) {
    if (!selWords.length) selCtx = { raw: text, words: [] };
    const r = D.find(text) || (KK.norm(text).includes(" ") ? null : D.lookup(text));
    if (r) return open(r, push), true;
    const mhHits = MH.find(KK.norm(text).split(" "), D);
    mode = "word"; tabs(); cur = null; const w = KK.norm(text);
    $("#out").innerHTML = `<div class="hero"><h2>${esc(w)}</h2></div><p class="hint">אין ערך במאגר. אפשר לחפש במקורות אחרים, או להוסיף ערך בעצמך:</p><p class="chips"><button class="chip pri" data-addw="${esc(w)}"><i class=oi data-i=edit></i> הוספת ערך למילה זו</button></p>` + pleneRow(w) + linksRow(w, mhHits) + `<div id="libhits"></div>` + sugHtml(D.similar(w, 12).map(k => D.get(k)));
    fillLibHits(w, $("#libhits")); radakMark(); $("#libhits").insertAdjacentHTML("beforebegin", `<div id="otzd"></div>`); otzDict(w, $("#otzd"));
    return false;
  }
  /* 1.8.0: מילה שאינה במאגר — המילה בלבד עם קישורים (בלי הגדרה) */
  const linksRow = (w, hits) => `<div class="row inl"><b>קישורים</b><div class="chips"><button class="chip pri" data-srch="${esc(w)}">${IC.search} חפש באוצריא</button><button class="chip" data-rdk="${esc(D.analyze(w).root || w)}">ספר השרשים לרד"ק</button>${window.KKSD ? KKSD.chips([w]) : ""}${hmChips([w])}${hits.map(h => `<button class="chip" data-mhg="${esc(h.g)}" data-mhn="${esc(h.name)}">עינים למקרא — ${esc(KK.MH_LABEL[h.g] || h.g)}: ${esc(h.name)}${h.byRoot ? " (לפי השורש)" : ""} ↗</button>`).join("")}${online ? `<button class="chip" data-even="${esc(w)}">מילוג ↗</button>${Object.keys(EXT).map(k => `<button class="chip" data-ext2="${k}" data-w="${esc(w)}">${EXTN[k]} ↗</button>`).join("")}` : ""}</div></div>`;
  const EXTN = { wiktionary: "ויקימילון", wikisource: "ויקיטקסט", academy: "האקדמיה ללשון" };
  const sugHtml = a => a.length ? `<div class="row"><b>אולי התכוונתם</b><div class="chips">${a.map(x => chip(x.title)).join("")}</div></div>` : "";
  /* 2.2.0: אינדקס שורשים מלא — כל המילים מכל המאגרים (המילון, צורות התנ"ך, מילוג, ויקימילון, האקדמיה), נבנה ברקע במנות */
  const SRCN = { d: "המילון", t: "צורות התנ\"ך", g: "מילוג", w: "ויקימילון", a: "האקדמיה" };
  let RIX = null, RMETA = null, RIXP = null, rixPct = 0;
  function rootIndex() {
    if (RIX) return Promise.resolve(RIX); if (RIXP) return RIXP;
    RIXP = new Promise(res => {
      /* 4.2.0 (#100): מילה לועזית או שם של אדם לא יוצרים שורש (כשההגדרה כבויה) — קודם נכנסו לרשימת השורשים המשוערים */
      const LZS = new Set(Object.keys(window.KK_LOAZ || {}).map(w => KK.norm(w)));
      const idx = new Map(), meta = new Map(), jobs = [], pend = [], ok = w => w && w.length >= 2 && !/[ "'״׳\-]/.test(w) && (ST.loazRoot || !LZS.has(w)) && (ST.nameRoot || !isName(w));
      for (const k of D.keys) if (ok(k)) jobs.push([k, "d"]);
      const T = D.lex ? D.lex._tnk() : new Map(); for (const [n, x] of T) if (ok(n)) jobs.push([n, "t", x.root]);
      for (const [src, c] of [[window.KK_MILOG, "g"], [window.KK_WIKT, "w"]]) for (const w of String(src || "").split("|")) { const n = KK.norm(w); if (ok(n)) jobs.push([n, c]); }
      for (const w of Object.keys(window.KK_ACADEMY || {})) { const n = KK.norm(w); if (ok(n)) jobs.push([n, "a"]); }
      const put = (r, w, c, a) => { if (!r || r.length < 2 || r.length > 4) return; let m = idx.get(r); if (!m) idx.set(r, m = new Map()); const o = m.get(w) || ""; if (!o.includes(c)) m.set(w, o + c);
        let x = meta.get(r); if (!x) meta.set(r, x = { ok: 0, alt: 0, n: 0 }); if (!o) x.n++; if (!a || a.ok) x.ok = 1; /* 2.4.2: שורש שלא אושר באף מילה — נשמר, מסומן "משוער", ומוצג רק בסינון "משוער" */ if (a && a.alts && a.alts.length) x.alt = 1; };
      let i = 0; const step = () => { const end = Math.min(jobs.length, i + 3000);
        for (; i < end; i++) { const [w, c, tr] = jobs[i]; const a = D.analyze(w);
          /* 2.4.1: רק שורש מזוהה נכנס לאינדקס (משוער — לא: יצר "שורשים" כמו אאט מ"אאטמט"); במילים ממילוג וויקימילון — רק שורש מאומת מול רד"ק/הרשימה, כי ערכי מילון תלת־אותיים לועזיים (אוהיו, מאזדה) יצרו שורשים מדומים */
          if (a.ok && (a.src !== "dict" || c === "d" || c === "t" || c === "a")) put(a.root, KK.unfinal(w), c, a); else if (a.root && a.root[0] !== a.root[1]) pend.push([a.root, KK.unfinal(w), c]); const tu = tr && KK.unfinal(tr); if (tu && tu !== a.root && (D.radak.has(tu) || (D.tnkRoots && D.tnkRoots.has(tu)))) put(tu, KK.unfinal(w), c, { ok: 1 }); }
        rixPct = Math.round(100 * i / jobs.length); const pe = $("#rixp"); if (pe) pe.textContent = `בונה את אינדקס השורשים… ${rixPct}%`;
        if (i < jobs.length) setTimeout(step, 0); else { /* מילה ששורשה המשוער כבר אושר במילה אחרת — נכנסת לשורש (משגל, תשגל ← שגל); שורש משוער שאין לו אף אישור (אאט) — לא */
          const conf = new Set(idx.keys()); for (const [r, w, c] of pend) if (conf.has(r)) put(r, w, c, null); else { put(r, w, c, { ok: 0 }); meta.get(r).guess = 1; } RIX = idx; RMETA = meta; res(idx); } };
      setTimeout(step, 0);
    });
    return RIXP;
  }
  /* מילים לשורש: מהאינדקס המלא כשמוכן, אחרת מהמילון בלבד */
  function rootWords(root) { const r = KK.unfinal ? KK.unfinal(KK.norm(root)) : KK.norm(root);
    if (RIX) { const m = RIX.get(r); return m ? [...m.keys()].sort((a, b) => ((m.get(b).includes("d")) - (m.get(a).includes("d"))) || a.length - b.length) : []; }
    return D.byRoot(root).map(x => x.n); }
  const RF = { q: "", letter: "", len: "", gz: "", src: "", shown: 0, open: false };
  /* 2.4.2: "שורש בן שתיים" — הגרעין הדו־עיצורי של השורשים החלשים (שיטת מנחם ודונש: קם מן קם, שב מן שב), כפי שמובא אצל המדקדקים הראשונים */
  const core2 = r => /^.[וי].$/.test(r) ? r[0] + r[2] : /ה$/.test(r) && r[0] !== "ה" ? r.slice(0, 2) : /^נ/.test(r) ? r.slice(1) : /^י/.test(r) ? r.slice(1) : r[1] === r[2] ? r.slice(0, 2) : "";
  const GZF = { 'ל"ה': r => /ה$/.test(r), 'ע"ו/ע"י': r => /^.[וי].$/.test(r), 'פ"נ': r => /^נ/.test(r), 'פ"י': r => /^י/.test(r), 'ע"ע': r => r.length === 3 && r[1] === r[2], 'גרוניות': r => /[אהחע]/.test(r) };
  async function showRoots(q) {
    mode = "root"; tabs(); $("#out").classList.add("wide"); if (q !== undefined) { RF.q = KK.unfinal ? KK.unfinal(KK.norm(q)) : KK.norm(q); RF.shown = 0; }
    if (!RIX) { $("#out").innerHTML = `<h2>שורשים</h2><p class="note" id="rixp"><span class="spin"></span>בונה את אינדקס השורשים… ${rixPct}%</p>`; await rootIndex(); if (mode !== "root") return; }
    const sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("")}</select>`;
    let list = [...RMETA.keys()].filter(r => r.length >= 2 && r.length <= 4);
    if (RF.q) list = list.filter(r => r.startsWith(RF.q)); if (RF.letter) list = list.filter(r => r[0] === RF.letter);
    if (RF.len === "2") list = list.filter(r => r.length === 3 && !!core2(r)); else if (RF.len) list = list.filter(r => r.length === +RF.len); if (RF.gz) list = list.filter(GZF[RF.gz]);
    if (RF.src !== "guess" && RF.src !== "all") list = list.filter(r => !RMETA.get(r).guess); if (RF.src === "rd") list = list.filter(r => D.radak.has(r)); else if (RF.src === "dict") list = list.filter(r => !D.radak.has(r)); else if (RF.src === "guess") list = list.filter(r => RMETA.get(r).guess); else if (RF.src === "alt") list = list.filter(r => RMETA.get(r).alt);
    list.sort((a, b) => a.localeCompare(b, "he")); RF.shown = Math.max(RF.shown, 200); const part = list.slice(0, RF.shown);
    $("#out").innerHTML = `<div class="allhead"><h2>${RF.q ? "שורשים המתחילים ב־" + esc(KK.refinal(RF.q)) : "כל השורשים"}</h2><button class="chip" id="wlmode" title="אריחים · טבלה · טבלה עם תצוגה מקדימה">${WLM[wlMode()][1]}</button><button class="ftoggle ${RF.open ? "" : "on"}" id="rftog">${RF.open ? "✕ סגירת הסינון" : "☰ סינון"}</button><button class="chip" data-addw="" title="הוספת מילה ופירוש (ואפשר גם תיקון שורש)">+ הוספת ערך</button>${RF.q ? `<button class="chip" id="rall">כל השורשים ←</button>` : ""}</div>
      ${RF.open ? "" : `<div class="fsum">${[RF.letter && "אות: " + RF.letter, RF.len && { 2: "בן שתיים", 3: "בן שלוש", 4: "מרובע" }[RF.len], RF.gz, RF.src && { rd: "רד\"ק", dict: "מן המילון", alt: "במחלוקת", guess: "משוער", all: "הכל" }[RF.src]].filter(Boolean).join(" · ") || "ללא סינון"}</div>`}
      <div class="fbar rf${RF.open ? "" : " hid"}"><div class="az"><button class="chip ${RF.letter ? "" : "pri"}" data-rl="">הכל</button>${LETTERS.map(l => `<button class="chip ${l === RF.letter ? "pri" : ""}" data-rl="${l}">${l}</button>`).join("")}</div>
      <div class="chips">${sel("rflen", [["", "כל האורכים"], ["3", "שורש בן שלוש"], ["4", "שורש מרובע"], ["2", "שורש בן שתיים (גרעין דו־עיצורי)"]], RF.len)}${sel("rfgz", [["", "כל הגזרות"], ...Object.keys(GZF).map(k => [k, k])], RF.gz)}${sel("rfsrc", [["", "כל המקורות (ללא משוער)"], ["all", "הכל — מאומת ומשוער"], ["rd", "בספר השרשים לרד\"ק"], ["dict", "מזוהה מן המילון בלבד"], ["alt", "במחלוקת / כמה אפשרויות"], ["guess", "משוער — לא אומת (מילים לועזיות וחדשות)"]], RF.src)}</div></div>
      <p class="note">${list.length.toLocaleString("he")} שורשים · ${RF.src === "guess" ? "שורשים משוערים — זוהו לפי משקל בלבד ולא אומתו; רובם מילים לועזיות או חדשות שאין להן שורש עברי" : RF.len === "2" ? "השורשים החלשים לפי הגרעין הדו־עיצורי שלהם (כשיטת מנחם ודונש); בשורש ע\"ו ול\"ה הגרעין הוא שתי האותיות היציבות" : "רק שורשים שאומתו (ספר השרשים לרד\"ק, המילון או צורות התנ\"ך); השורשים המשוערים — בסינון \"משוער\""}; השיוך של כל מילה לשורש אוטומטי. לחיצה פותחת את כל המילים מהשורש מכל המאגרים. <button class="chip pri" data-addw="${esc(KK.refinal(RF.q || ""))}" title="הוספת שורש או מילה שחסרים (נשמר אצלך ונשלח למפתח)">+ הוספת שורש</button></p>${RF.q && !list.length ? `<p class="hint">השורש "${esc(KK.refinal(RF.q))}" לא נמצא באינדקס. אפשר להוסיף אותו בכפתור "+ הוספת שורש".</p>` : ""}
      ${wlMode() !== "tiles" ? rootTable(part) : `<div class="tiles">` + part.map(r => { const m = RMETA.get(r); return `<button class="tile" data-root="${esc(r)}"><b>${esc(KK.refinal(r))}</b><small>${RF.len === "2" ? "גרעין " + esc(KK.refinal(core2(r))) + " · " : ""}${m.n} מילים${D.radak.has(r) ? " · רד\"ק" : m.guess ? " · משוער" : ""}${m.alt ? " · במחלוקת" : ""}</small></button>`; }).join("") + `</div>`}` +
      (!list.length ? `<p class="hint">לא נמצא שורש כזה. <button class="chip" data-addw="">+ הוספת ערך עם השורש</button></p>` : "") + (RF.shown < list.length ? `<p style="text-align:center"><button class="chip pri" id="rmore">הצג עוד (${(list.length - RF.shown).toLocaleString("he")})</button></p>` : "");
    $("#out").querySelectorAll("[data-rl]").forEach(b => b.onclick = () => { RF.letter = b.dataset.rl; RF.shown = 0; showRoots(); });
    for (const [id, k] of [["rflen", "len"], ["rfgz", "gz"], ["rfsrc", "src"]]) $("#" + id).onchange = e => { RF[k] = e.target.value; RF.shown = 0; showRoots(); };
    $("#rftog").onclick = () => { RF.open = !RF.open; showRoots(); }; wlBind(() => showRoots());
    if ($("#rmore")) $("#rmore").onclick = () => { RF.shown += 200; showRoots(); };
    if ($("#rall")) $("#rall").onclick = () => { $("#q").value = ""; showRoots(""); };
  }
  /* 4.31.0 (#237, #230): השורשים בטבלה, כמו רשימת המילים — השורש, מילים לדוגמה עם פירוש, מספר המילים והמקור */
  function rootTable(part) {
    const row = r => { const m = RMETA.get(r), ws = [...(RIX.get(r) || new Map())].filter(([, c]) => c.includes("d")).map(([w]) => w).sort((a, b) => a.length - b.length), ex = ws.slice(0, 5).map(w => (D.get(w) || {}).title || KK.refinal(w));
      const g = ws.map(w => D.map.get(w)).map(e => e && firstSense(e)).find(x => x && !/^(פועל|שם עצם|שם תואר|בתנ"ך)/.test(x[1])); const hit = g && ws.find(w => { const e = D.map.get(w); return e && firstSense(e) === g; });
      return `<tr class="tile" data-root="${esc(r)}"><td class="w"><b>${esc(KK.refinal(r))}</b></td><td>${esc(ex.join(" · "))}</td><td class="best">${g ? `<b>${esc((D.map.get(hit) || {}).title || "")}</b> — ${esc(cutT(g[1], 120))}` : ""}</td><td class="s">${m.n.toLocaleString("he")}</td><td class="s">${D.radak.has(r) ? "רד\"ק" : m.guess ? "משוער" : "המילון"}${m.alt ? " · במחלוקת" : ""}</td></tr>`; };
    const t = `<div class="tiles wl-table"><table class="wlt"><thead><tr><th>שורש</th><th>מילים מהשורש</th><th>פירוש לדוגמה</th><th>מספר המילים</th><th>מקור</th></tr></thead><tbody>${part.map(row).join("")}</tbody></table></div>`;
    return wlMode() === "preview" ? `<div class="wlsplit">${t}<aside class="wlprev" id="wlprev"><p class="note">לחיצה על שורש מציגה כאן את המילים שלו.</p></aside></div>` : t;
  }
  function rootPreview(root) {
    const box = $("#wlprev"); if (!box) return; const ws = [...(RIX.get(root) || new Map()).keys()].sort((a, b) => a.length - b.length);
    box.innerHTML = `<h3>שורש: ${esc(KK.refinal(root))}</h3><p class="note">${ws.length.toLocaleString("he")} מילים</p><p class="rtw">${ws.slice(0, 80).map(w => `<button class="lnk" data-go="${esc(KK.refinal(w))}">${esc(KK.refinal(w))}</button>`).join(" · ")}${ws.length > 80 ? " …" : ""}</p><p><button class="chip pri" data-root="${esc(root)}">לדף השורש המלא ←</button></p>`; box.scrollTop = 0;
  }
  /* 2.8.0 (#53): המחלוקת בדף השורש — מילים מהשורש שיש להן שורש חלופי (ראשונים/מילונים חלוקים), ושורשים שהשורש הזה חלופה להם */
  function rootAlts(root, m) { const g = new Map(), by = (k, w) => { const a = g.get(k) || g.set(k, []).get(k); if (a.length < 12 && !a.includes(w)) a.push(w); };
    let n = 0; for (const w of m.keys()) { if (++n > 400) break; const an = D.analyze(w); for (const x of an.alts || []) if (x !== root) by(x, w); if (an.root && an.root !== root && (an.alts || []).includes(root)) by(an.root, w); }
    if (!g.size) return "";
    return `<div class="row"><b>במחלוקת — שורשים חלופיים</b>${[...g].map(([r2, ws]) => `<div class="chips"><button class="chip pri" data-root="${esc(r2)}">שורש ${esc(KK.refinal(r2))}</button>${ws.map(w => `<button class="chip" data-go="${esc(KK.refinal(w))}">${esc(KK.refinal(w))}</button>`).join("")}</div>`).join("")}<span class="note">יש מילים שהמילונים והמפרשים חלוקים בשורשן; לחיצה על שורש פותחת את דף השורש החלופי.</span></div>`; }
  async function showRoot(root) {
    mode = "root"; tabs(); root = KK.unfinal ? KK.unfinal(KK.norm(root)) : KK.norm(root);
    if (!RIX) { $("#out").innerHTML = `<h2>שורש: ${esc(KK.refinal(root))}</h2><p class="note" id="rixp"><span class="spin"></span>בונה את אינדקס השורשים… ${rixPct}%</p>`; await rootIndex(); if (mode !== "root") return; }
    const m = RIX.get(root) || new Map(), meta = RMETA.get(root), g = {};
    for (const [w, c] of m) { const k = c.includes("d") ? (D.analyze(w).binyan || "—").split(" (")[0] : "מילים ממאגרים נוספים"; (g[k] = g[k] || []).push([w, c]); }
    const order = Object.keys(g).sort((a, b) => (a === "מילים ממאגרים נוספים") - (b === "מילים ממאגרים נוספים"));
    $("#out").innerHTML = `<div class="allhead"><h2>שורש: ${esc(KK.refinal(root))}</h2><button class="chip pri" data-rconc="${esc(root)}"><i class=oi data-i=lib></i> קונקורדנציה לשורש</button><button class="chip" id="rexp">⬇ ייצוא</button><button class="chip" id="rall">כל השורשים ←</button></div><p class="note">${m.size.toLocaleString("he")} מילים מכל המאגרים${D.radak.has(root) ? " · השורש בספר השרשים לרד\"ק" : meta && meta.ok ? "" : " · שורש משוער"}. השיוך לשורש אוטומטי ועלול לטעות.</p>
      <div class="row"><div class="chips"><button class="chip" data-rdk="${esc(root)}">ספר השרשים לרד"ק — שורש ${esc(KK.refinal(root))}</button><button class="chip" data-srch="${esc(KK.refinal(root))}">${IC.search} חפש באוצריא</button><button class="chip" id="rcopy"><i class=oi data-i=clip></i> העתקה</button><button class="chip" id="rrep"><i class=oi data-i=edit></i> דיווח / תיקון שורש</button><button class="chip" data-gram="הבניינים"><i class=oi data-i=book></i> הבניינים — בדקדוק</button></div></div>${rootAlts(root, m)}` +
      (m.size ? order.map(b => `<div class="row"><b>${esc(b)}</b><div class="chips">${g[b].map(([w, c]) => `<button class="chip" data-go="${esc(KK.refinal(w))}" title="${esc([...c].map(x => SRCN[x]).join(", "))}">${esc(KK.refinal(w))}</button>`).join("")}</div></div>`).join("") : `<p class="hint">לא נמצאו מילים לשורש הזה. <button class="chip" data-addw="">+ הוספת ערך</button></p>`);
    $("#rall").onclick = () => { $("#q").value = ""; showRoots(""); };
    $("#rcopy").onclick = () => { copyText(`שורש ${KK.refinal(root)}: ${[...m.keys()].map(w => KK.refinal(w)).join(", ")}`); call("ui.showMessage", { message: "הועתק" }); };
    $("#rrep").onclick = () => report({ title: "שורש " + KK.refinal(root), n: root, s: [] }, -1); radakMark();
    $("#rexp").onclick = () => dlText([`שורש ${KK.refinal(root)} — ${m.size} מילים`, "", ...order.map(b => `${b}: ${g[b].map(([w]) => KK.refinal(w)).join(", ")}`)].join("\n"), `שורש ${KK.refinal(root)}.txt`, "דף השורש הורד כקובץ טקסט");
  }
  function showFav() {
    mode = "fav"; tabs();
    const items = ST.likes.map(k => { const [n, i] = k.split("#"), r = D.get(n); return r && r.s[+i] ? { r, i: +i, k } : null; }).filter(Boolean);
    $("#out").innerHTML = `<h2>מועדפים</h2>` + (items.length ? `<p><button class="chip" id="favexp">⬇ ייצוא מועדפים</button></p><p class="note">הגדרות שסימנתם <i class=oi data-i=thumb></i>. לחיצה על הכותרת פותחת את הערך.</p><div class="senses">${items.map(x =>
      `<div class="sense"><button class="chip pri" data-go="${esc(x.r.title)}">${esc(x.r.title)}</button><div class="sbody">${esc(x.r.s[x.i][1])}</div><div class="tb"><button class="ib on" data-unfav="${esc(x.k)}" title="הסר ממועדפים" aria-label="הסר ממועדפים">${IC.up}</button></div></div>`).join("")}</div>`
      : `<p class="hint">עדיין אין מועדפים. לחצו <i class=oi data-i=thumb></i> על הגדרה כדי לשמור אותה כאן.</p>`);
    /* 4.23.0 (#202): ייצוא רשימת מילים — עד 10 מילים נבחרות, או כל המילים שמתחילות באות מסוימת; עם הפירושים, קישורי הורדה וזכויות */
    $("#out").insertAdjacentHTML("beforeend", `<section class="card"><h3>ייצוא רשימת מילים</h3><p class="note">כתבו עד 10 מילים (מופרדות ברווח או בפסיק), או בחרו אות — וייווצר קובץ עם הפירושים.</p><input id="wlw" type="search" placeholder="למשל: אהבה, שלום, ברכה"> <select id="wll"><option value="">— או אות —</option>${[..."אבגדהוזחטיכלמנסעפצקרשת"].map(c => `<option>${c}</option>`).join("")}</select> <button class="chip pri" id="wlgo">⬇ ייצוא</button></section>`);
    $("#wlgo").onclick = () => exportWordList($("#wlw").value, $("#wll").value);
    if (HOST) { $("#out").insertAdjacentHTML("beforeend", `<section class="card"><h3>הפירושים שהוספתי</h3><div id="mine-box">${KKMine.html(ST, esc)}</div></section>`); bindMine(); }
  }
  function exportWordList(words, letter) {
    let keys;
    if (letter) keys = D.keys.filter(k => KK.norm(k).startsWith(letter) && realS(D.map.get(k)).length).sort((a, b) => a.localeCompare(b, "he"));
    else keys = String(words || "").split(/[\s,،;]+/).map(w => w.trim()).filter(Boolean).slice(0, 10).map(w => { const r = D.find ? D.find(w) : D.get(w); return r ? r.title : w; });
    if (!keys.length) return call("ui.showMessage", { message: letter ? "לא נמצאו מילים באות זו" : "כתבו מילה אחת לפחות (עד 10)" });
    const body = keys.map(k => { const r = D.get(k); const ss = r && r.s ? r.s.filter(x => x && x[1]) : []; return `<h3>${esc(r ? r.title : k)}</h3>` + (ss.length ? `<ol>${ss.map(x => `<li>${esc(x[1])}${x[2] ? ` <small>[${esc(x[2])}]</small>` : ""}</li>`).join("")}</ol>` : `<p><i>לא נמצא פירוש במילון.</i></p>`); }).join("");
    const title = letter ? `מילים באות ${letter}` : "רשימת מילים";
    const credit = esc((window.HB_CREDIT && HB_CREDIT.line1) || "© כל הזכויות שמורות — לשון הקודש, תוסף לאוצריא מאת Hadabadra (חד בדרא).");
    const html = `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="UTF-8"><title>${title} — לשון הקודש</title></head><body style="font-family:David,serif;max-width:50em;margin:2em auto"><h1>${title} — לשון הקודש</h1><p>${keys.length.toLocaleString("he")} מילים</p>${body}<hr><p>${credit}</p><p>הורדת התוסף: <a href="${LINKS.gh}">GitHub</a> · <a href="${LINKS.store}">חנות התוספים של אוצריא</a></p></body></html>`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + html], { type: "text/html;charset=utf-8" })); a.download = letter ? `leshon-hakodesh-${letter}.html` : "leshon-hakodesh-words.html"; document.body.appendChild(a); a.click(); a.remove();
  }
  function showHist() {
    $("#out").classList.add("wide"); $("#out").innerHTML = ST.hist.length ? `<div class="allhead"><h2>היסטוריה</h2><button class="chip" id="clrh">נקה היסטוריה</button></div><div class="tiles">${ST.hist.map(t => { const r = D.find(t); return `<button class="tile" data-go="${esc(t)}"><b>${esc(t)}</b><small>${esc(r ? (r.s[0] || [])[1] || "" : "")}</small></button>`; }).join("")}</div>` : `<p class="hint">אין היסטוריה עדיין.</p>`;
  }
  function showSet() {
    const sw = (id, on) => `<input type="checkbox" class="sw" id="${id}" ${on ? "checked" : ""}>`;
    const seg = (id, opts, val) => `<div class="seg" id="${id}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(val) === String(v) ? "on" : ""}">${t}</button>`).join("")}</div>`;
    const opt = (t, sub, ctl) => `<div class="opt"><span>${t}${sub ? `<small>${sub}</small>` : ""}</span>${ctl}</div>`;
    $("#out").innerHTML = `<h2>הגדרות</h2><div class="set">
     <section class="card"><h3>שפת ממשק</h3><div class="opt"><span>שפת ממשק<small>ברירת מחדל: לפי אוצריא — התוסף עוקב אחרי שפת האפליקציה</small></span><select id="s-lang"><option value="auto">לפי אוצריא (ברירת מחדל)</option><option value="he">עברית</option><option value="en">English</option></select></div></section>
${HOST ? `<section class="card"><h3>זיהוי בזמן לימוד</h3><p class="note">הזיהוי בזמן לימוד, הכפתורים בקורא וקיצורי המקלדת הם של עינים למקרא, ונקבעים בהגדרות שלו.</p></section>` : `     <section class="card"><h3>זיהוי בזמן לימוד</h3>
      ${opt("זיהוי אוטומטי", "מילה שמסמנים בספר מזוהה מעצמה", sw("s-auto", ST.auto))}
      ${opt("אופן הצגה", "מה קורה כשמילה מזוהה", seg("s-mode", [["toast", "הודעה"], ["panel", "פתיחת המילון"], ["off", "כבוי"]], ST.mode))}
      ${opt("אורך ההודעה הקופצת", "הודעה קצרה נעלמת מהר יותר. אוצריא קובעת את זמן ההצגה ואינה מאפשרת לתוסף לשנותו", seg("s-tlen", [["short", "קצרה"], ["normal", "רגילה"]], ST.tLen || "normal"))}
      ${opt("השמטת ראשי תיבות מההודעה", "מונע הצפה בערכים כמו א\"א", sw("s-noacr", ST.noAcr))}
      ${opt("מקסימום מילים בבחירה", "", seg("s-max", [[1, "1"], [2, "2"], [3, "3"], [4, "4"], [6, "6"], [8, "8"]], ST.maxWords))}
     </section>`}
     <section class="card"><h3>תצוגה</h3>
      ${HOST || window.KK_NOREP ? "" : opt("הצעה לשלוח דיווח קריסה", "כשהתוסף נתקל בשגיאה — אוצריא תציג חלון אישור לשליחת הפרטים למפתח", sw("s-crash", !ST.noCrashRep))}${opt("שורש למילים לועזיות", "כבוי כברירת מחדל — למילה לועזית אין שורש לפי כללי העברית", sw("s-lzr", !!ST.loazRoot))}${opt("שורש למילים ארמיות", "כבוי כברירת מחדל — הזיהוי האוטומטי בנוי לעברית", sw("s-arr", !!ST.aramRoot))}${opt("שורש לשמות בני אדם", "כבוי כברירת מחדל — לשמות אין שורש; הדליקו להצגת שורש משוער", sw("s-nmr", !!ST.nameRoot))}${HOST ? "" : opt("עמוד הכניסה", "בפתיחה מתפריט הכלים (בכניסה מבחירת מילה — מדלגים עליו)", sw("s-welc", !ST.noWelcome))}
      ${opt("מצב קומפקטי", "סרגלים, כותרות ואריחים צפופים יותר — למסכים קטנים", sw("s-cmp", ST.compact))}
      ${opt("הפירושים בשורות (ברירת מחדל)", "כל פירוש בשורה והמקור בסופה. כיבוי — אריחים זה ליד זה (#202, #222)", sw("s-lst", ST.listView))}
      ${opt("גודל גופן", "", seg("s-fs", [[90, "קטן"], [100, "רגיל"], [115, "גדול"], [130, "גדול מאוד"]], ST.fs || 100))}
      ${opt("חיפוש בספרי הדקדוק לפי שורש", "כבוי: רק הצורה המדויקת. פועל: גם צורות אחרות של השורש שבמילון (איטי יותר)", sw("s-groot", ST.gramRoot))}
      ${opt("הצעת כתיב מלא / חסר", "בערך מוצגות גם צורות בכתיב אחר שקיימות במילון (משל / מושל)", sw("s-plene", ST.plene !== false))}
      ${opt("תרגול", "לשונית תרגול (רשות): זיהוי שורש ובניין של מילים מהמילון", sw("s-pr", ST.practice))}
      ${opt("קונקורדנציה בכל הספרייה", "כבוי (ברירת מחדל): מופעים מהתנ\"ך בלבד", sw("s-conc", ST.concAll))}
      ${opt("מיקום סרגל האותיות", "בתצוגת \"כל המילים\"", seg("s-side", [[0, "למעלה"], [1, "בצד"]], ST.azSide ? 1 : 0))}
      ${opt("סרגל האותיות פתוח כברירת מחדל", "", sw("s-fopen", ST.fOpen))}
     </section>
     <section class="card"><h3>הנקדן המקומי</h3>
      ${opt("ניקוד הבחירה בעזרת הנקדן", "כשהתוסף \"הנקדן\" פועל, המילה מנוקדת לפי המשפט, וכך נבחר הפירוש הנכון (למשל אָשֵׁר / אֲשֶׁר)", sw("s-nak", ST.nakdan))}
      <div class="opt"><span id="nak-st">בודק חיבור…</span><span class="chips"><button class="chip" id="nak-copy"><i class=oi data-i=clip></i> העתקת קישור להורדה</button></span></div>
      <p class="note">הנקדן הוא תוסף אוצריא נפרד (באדיבות יוסף שלום בן שטרית) שאינו בחנות; מורידים אותו מהפורום: ${KKNakdan.FORUM}</p>
     </section>
     <section class="card"><h3>סימוני ✓ / ✗ על הגדרות</h3>
      ${window.KK_NOREP ? "" : opt("שליחת סיכום הסימונים למפתחים מדי פעם", "פעם בשבוע לכל היותר, כשיש סימונים חדשים (👍 הגדרה טובה / 👎 הגדרה לא מתאימה), מוצע לשלוח את רשימתם כדיווח — באישור שלכם בכל פעם", sw("s-fbagg", !!ST.fbAuto))}
      <div class="opt"><span id="fbagg-st"></span><span class="chips"><button class="chip" id="fbagg-now">שליחת הסיכום עכשיו</button></span></div>
     </section>
     <section class="card"><h3>הפירושים שהוספתי</h3><div id="mine-box">${KKMine.html(ST, esc)}</div></section>
${HOST ? "" : `     <section class="card"><h3>המלצות</h3>${window.AchatPromo ? AchatPromo.settingsHtml() : ""}</section>
     <section class="card"><h3>קיצורים</h3><p class="note">Ctrl+Alt+M על מילה מסומנת פותח את המילון. אפשר לשנות במסך ההגדרות של אוצריא ← קיצורי מקשים. יש גם כפתור בסרגל הקורא.</p></section>`}</div>`;
    const segOn = (id, f) => $("#" + id).onclick = e => { const b = e.target.closest("button"); if (!b) return; $("#" + id).querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); f(b.dataset.v); save(); };
    if (!HOST) { segOn("s-mode", v => ST.mode = v); segOn("s-tlen", v => ST.tLen = v); segOn("s-max", v => ST.maxWords = +v); }
    segOn("s-fs", v => { ST.fs = +v; applyFs(); }); segOn("s-side", v => ST.azSide = v === "1");
    if (!HOST) $("#s-welc").onchange = e => { ST.noWelcome = !e.target.checked; save(); };
    $("#s-nmr").onchange = e => { ST.nameRoot = e.target.checked; save(); }; if (!HOST) $("#s-crash").onchange = e => { ST.noCrashRep = !e.target.checked; save(); }; $("#s-lzr").onchange = e => { ST.loazRoot = e.target.checked; save(); }; $("#s-arr").onchange = e => { ST.aramRoot = e.target.checked; save(); };
    if (!HOST) $("#s-auto").onchange = e => { ST.auto = e.target.checked; save(); };
    $("#s-nak").onchange = e => { ST.nakdan = e.target.checked; save(); };
    $("#s-fbagg").onchange = e => { ST.fbAuto = e.target.checked; save(); };
    $("#fbagg-st").textContent = "סימונים חדשים שטרם נשלחו: " + fbAggPending().length;
    $("#fbagg-now").onclick = async () => { const n = await sendFbAgg(true); $("#fbagg-st").textContent = n ? "נשלחו " + n + " סימונים. תודה!" : "סימונים חדשים שטרם נשלחו: " + fbAggPending().length; };
    $("#s-groot").onchange = e => { ST.gramRoot = e.target.checked; save(); };
    $("#s-plene").onchange = e => { ST.plene = e.target.checked; save(); };
    $("#s-conc").onchange = e => { ST.concAll = e.target.checked; save(); };
    $("#s-pr").onchange = e => { ST.practice = e.target.checked; save(); prTab(); };
    bindMine();
    if (!HOST && window.AchatPromo) AchatPromo.bind($("#out")); /* 2.5.0: מתג "הצג המלצות" (רכיב משותף shared/promo) */
    $("#nak-copy").onclick = () => { copyText(KKNakdan.FORUM); call("ui.showMessage", { message: "הקישור הועתק" }); };
    KKNakdan.scan(true).then(p => { const el = $("#nak-st"); if (el) el.textContent = p ? "🟢 הנקדן מחובר" : "⚪ הנקדן לא מחובר — המילון פועל כרגיל"; });
    $("#s-cmp").onchange = e => { ST.compact = e.target.checked; applyFs(); save(); };
    $("#s-lst").onchange = e => { ST.listView = e.target.checked; applyFs(); save(); };
    if (!HOST) $("#s-noacr").onchange = e => { ST.noAcr = e.target.checked; save(); };
    $("#s-fopen").onchange = e => { ST.fOpen = e.target.checked; fOpen = ST.fOpen; save(); };
    /* שפת ממשק: לפי אוצריא (ברירת מחדל), עברית או English — js/i18n.js */
    const sLang = $("#s-lang"); if (sLang) { sLang.value = window.KLI_I18N ? KLI_I18N.choice : "auto"; sLang.onchange = e => { if (window.KLI_I18N) KLI_I18N.setChoice(e.target.value); }; }
  }
  /* 2.2.0: "מילים" — כל המילים מכל המאגרים, עם סינון לפי אות, מקור, הופעה בתנ"ך ומקור ההגדרה */
  let ALLW = null; const AF = { src: new Set(["d", "a", "w"]), /* 4.24.0 (#210): ברירת המחדל — כל המקורות, כדי שמילה כמו ״אבידה״ (ממילוג/ויקימילון) תופיע; 4.26.1 (#224): בלי מילוג (אפשר להוסיף בסינון) */ tnk: "", def: new Set(), name: "", acr: new Set() }; /* 2.9.0: בחירה מרובה בלחיצה (src/def/acr) */ const isAcrW = w => /"/.test(w) || !!(D.get(w) && D.get(w).s.some(x => /ראשי תיבות/.test(x[2] || ""))); let NAMES = null; const isName = w => { if (!NAMES) { NAMES = new Set(); const M = window.MH_INDEX || {}; for (const g of ["people", "amoraim"]) for (const ns of M[g] || []) for (const x of ns) NAMES.add(KK.norm(String(x).replace(/\s*\(.*\)\s*/g, ""))); } return NAMES.has(w); }; /* 2.5.0: מסנן שמות בני אדם (לפי ערכי האישים והתנאים והאמוראים של עינים למקרא) */ /* 2.4.0: ברירת המחדל — ערכים עם פירוש בלבד; שאר המאגרים בסינון */
  const BLOCKW = ["אונגליון", "אוונגליון"];
  function allWords() {
    if (ALLW) return allWordsH(); const m = new Map(), add = (w, c) => { w = KK.norm(w); if (!w || /[ "'״׳\-]/.test(w) || w.length < 2 || (c !== "d" && /^(.)\1+$/.test(w))) return; const o = m.get(w) || ""; if (!o.includes(c)) m.set(w, o + c); };
    for (const k of D.keys) add(k, "d"); for (const [src, c] of [[window.KK_MILOG, "g"], [window.KK_WIKT, "w"]]) for (const w of String(src || "").split("|")) add(w, c);
    for (const w of Object.keys(window.KK_ACADEMY || {})) add(w, "a"); if (D.lex) for (const n of D.lex._tnk().keys()) add(n, "t");
    for (const k of D.keys) if (/["״]/.test(k) && !k.includes(" ") && k.length <= 12 && !m.has(k)) m.set(k, "d"); /* 2.9.1: ראשי התיבות עם גרשיים (רמב"ם, א"א) — נדחו קודם בגלל הגרשיים, ולכן "רק ר"ת" לא הציג אותם */
    for (const w of BLOCKW) m.delete(w); /* 3.0.0 (#62) */
    ALLW = [...m].sort((a, b) => a[0].localeCompare(b[0], "he")); return allWordsH();
  }
  /* 4.17.0 (#173): ״כל הנטיות״ — כל כ-470 אלף הצורות העבריות (הספל) ברשימה, כשבוחרים מקור זה. נבנה רק כשנבחר (כבד) */
  let ALLWH = null;
  function allWordsH() {
    if (!AF.src.has("h") || !D.lex || !D.lex._hs) return ALLW;
    if (!ALLWH) { const m = new Map(ALLW); for (const k of D.lex._hs().keys()) { const w = KK.norm(k); if (!w || w.length < 2 || /[ "'״׳\-]/.test(w)) continue; const o = m.get(w) || ""; if (!o.includes("h")) m.set(w, o + "h"); } ALLWH = [...m].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); }
    return ALLWH;
  }
  // 4.1: מקור אחד לכל קבוצה — כל לעזי רש"י תחת כפתור אחד, וכל ההגדרות מדיווחים בגיטהאב תחת כפתור אחד
  const srcGroup = x => { x = String(x || "").split(" · ")[0].split(" — ")[0].trim(); return /לעזי רש"י/.test(x) ? 'לעזי רש"י' : /דיווח|#\d|github|issue/i.test(x) ? "דיווחים בגיט" : x; };
  let DEFS = null; const defSrcs = () => DEFS || (DEFS = [...new Set(D.keys.flatMap(k => D.get(k).s.map(x => srcGroup(x[2]))))].filter(Boolean).sort());
  /* 4.15.0 — חיפוש בתוך הפירושים: אינדקס נבנה פעם אחת (מילה → טקסט ההגדרות בלי ניקוד) */
  let DEFIDX = null;
  function defHits(q, have) {
    if (!DEFIDX) DEFIDX = D.keys.map(k => { const r = D.get(k); return [KK.norm(k), KK.norm((r && r.s || []).map(x => x[1]).join(" ")), "d"]; });
    const out = []; for (const [w, t, c] of DEFIDX) if (!have.has(w) && t.includes(q)) { out.push([w, c]); if (out.length >= 400) break; }
    return out;
  }
  function showAll(letter, more) {
    { const ib = $("#indefs"); if (ib) ib.setAttribute("aria-pressed", ST.inDefs ? "true" : "false"); }
    if (!AF.acrInit) { AF.acrInit = 1; if (ST.noAcr && !AF.acr.size) AF.acr = new Set(["0"]); } /* 2.9.1: "השמטת ראשי תיבות" (דולקת כברירת מחדל) — ברירת המחדל של הסינון; הבחירה בסינון גוברת */
    mode = "word"; tabs(); cur = null; if (letter) { allLetter = letter; allShown = 0; } if (!more) allShown = Math.max(allShown, PAGE);
    const L = unf(allLetter), T = D.lex;
    const QF = KK.unfinal(KK.norm($("#q").value || "")); let list = QF ? allWords().filter(([w]) => KK.unfinal(w).startsWith(QF)) : allWords().filter(([w]) => unf(w[0]) === L); /* 2.7.0: הקלדה מסננת את העמוד */
    if (QF && ST.inDefs && QF.length >= 2) list = list.concat(defHits(KK.norm($("#q").value || ""), new Set(list.map(([w]) => w)))); /* 4.15.0: גם בתוך הפירושים */
    if (AF.src.size) list = list.filter(([, c]) => [...AF.src].some(x => c.includes(x)));
    if (AF.acr.size === 1) list = list.filter(([w]) => isAcrW(w) === AF.acr.has("1"));
    if (AF.tnk) list = list.filter(([w]) => !!(T && T.tnkGet(w)) === (AF.tnk === "1"));
    if (AF.name) list = list.filter(([w]) => isName(w) === (AF.name === "p"));
    if (AF.def.size) list = list.filter(([w, c]) => c.includes("d") && D.get(w) && D.get(w).s.some(x => AF.def.has(srcGroup(x[2]))));
    const part = list.slice(0, allShown);
    const sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, t]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    /* 4.2.1: כפתור "הכל" בכל שורת סינון — בוחר את כל האפשרויות (או מנקה, אם כולן כבר בחורות) */
    const MSO = {}, ms = (k, t, opts) => { MSO[k] = opts.map(o => o[0]); const allOn = opts.length && opts.every(([v]) => AF[k].has(v));
      return `<div class="mrow"><span class="mlab">${t}</span><div class="chips"><button class="chip tg${allOn ? " pri" : ""}" data-afall="${k}" title="בחירת כל האפשרויות בשורה (לחיצה נוספת מנקה)">הכל</button>${opts.map(([v, x]) => `<button class="chip tg${AF[k].has(v) ? " pri" : ""}" data-afk="${k}" data-afv="${esc(v)}">${esc(x)}</button>`).join("")}</div></div>`; };
    const az = `<div class="fbar${fOpen ? "" : " hid"}"><div class="az">${LETTERS.map(l => `<button class="chip ${l === allLetter ? "pri" : ""}" data-letter="${l}">${l}</button>`).join("")}</div>
      ${ms("src", "מקור המילה", [["d", "המילון (עם פירוש)"], ["a", "האקדמיה ללשון"], ["g", "מילוג"], ["w", "ויקימילון"], ["t", "צורות התנ\"ך (התוסף)"], ["h", "כל הנטיות (כ-470 אלף צורות)"]])}${ms("acr", "ראשי תיבות", [["1", "רק ר\"ת"], ["0", "בלי ר\"ת"]])}${ms("def", "מקור ההגדרה", defSrcs().map(x => [x, x]))}
      <div class="chips">${sel("aftnk", [["", "תנ\"ך: הכל"], ["1", "נמצאת בתנ\"ך"], ["0", "לא נמצאת בתנ\"ך"]], AF.tnk)}${sel("afname", [["", "שמות: הכל"], ["p", "שמות בני אדם"], ["x", "בלי שמות בני אדם"]], AF.name)}</div><p class="note">אפשר לבחור כמה אפשרויות יחד — מוצגות המילים שמתאימות לאחת מהן. לחיצה נוספת מבטלת.</p></div>`;
    $("#out").classList.add("wide");
    $("#out").innerHTML = `<div class="allhead"><h2>כל המילים</h2><button class="chip" id="wlmode" title="מעבר בין מצבי התצוגה: אריחים · טבלה · טבלה עם תצוגה מקדימה בצד">${WLM[wlMode()][1]}</button>${wlMode() !== "tiles" ? wlCols() : ""}<button class="ftoggle ${fOpen ? "" : "on"}" id="ftog" aria-expanded="${fOpen}">${fOpen ? "✕ סגירת הסינון" : "☰ סינון"}</button></div>
      ${fOpen ? "" : `<div class="fsum">אות: ${allLetter}${AF.src.size ? " · " + [...AF.src].map(x => SRCN[x]).join(" / ") : ""}${AF.acr.size === 1 ? (AF.acr.has("1") ? " · רק ר\"ת" : " · בלי ר\"ת") : ""}${AF.tnk ? (AF.tnk === "1" ? " · בתנ\"ך" : " · לא בתנ\"ך") : ""}${AF.def.size ? " · " + esc([...AF.def].join(" / ")) : ""}${AF.name ? (AF.name === "p" ? " · שמות בני אדם" : " · בלי שמות") : ""} · ${list.length.toLocaleString("he")} מילים</div>`}
      <div class="${ST.azSide && fOpen ? "allwrap" : ""}">${az}<div class="allbody">${fOpen ? `<p class="note">${list.length.toLocaleString("he")} מילים באות ${allLetter} · חיפוש בשורה למעלה מציג רק את המילה המבוקשת</p>` : ""}
      <p class="chips"><button class="chip" id="libchk" title="חיפוש כל מילה בעמוד בספריית אוצריא">בדיקה בספרייה למילים בעמוד</button></p><div class="${wlMode() === "preview" ? "wlsplit" : ""}"><div class="tiles${wlMode() === "tiles" ? "" : " wl-table"}">${wlMode() !== "tiles" ? wlTable(part) : part.map(([w, c]) => { const r = c.includes("d") ? D.get(w) : null; let md = ""; if (!r) { try { const v = D.get(w) || D.virtual(w), m = v && minDef(v); md = m ? m.d : ""; } catch (e) { } } return `<button class="tile" data-go="${esc(r ? r.title : KK.refinal(w))}"><b>${esc(r ? r.title : KK.refinal(w))}</b><small>${esc(r ? (r.s[0] || [])[1] || "" : md || [...c].map(x => SRCN[x]).join(" · "))}</small></button>`; }).join("")}</div>${wlMode() === "preview" ? `<aside class="wlprev" id="wlprev"><p class="note">לחיצה על מילה מציגה כאן את הפירוש וכל המידע עליה, בלי לצאת מהרשימה.</p></aside>` : ""}</div>` +
      (allShown < list.length ? `<p style="text-align:center"><button class="chip pri" id="more">הצג עוד (${(list.length - allShown).toLocaleString("he")})</button></p>` : "") + `</div></div>`;
    $("#libchk").onclick = async () => { const b = $("#libchk"); b.disabled = true; const tiles = [...document.querySelectorAll(".tiles .tile")]; let k = 0;
      for (const el of tiles) { if (mode !== "word" || !el.isConnected) return; k++; b.textContent = `בודק… ${k}/${tiles.length}`; const w = el.dataset.go.replace(/[^\u05D0-\u05EA]/g, ""); const h = await runSearch(w, { limit: 1 });
        el.classList.toggle("inlib", h.length > 0); el.classList.toggle("nolib", !h.length); el.querySelector("b").insertAdjacentHTML("beforeend", h.length ? ' <span class="lib-ok">✓</span>' : ' <span class="lib-no">✗</span>'); }
      b.textContent = "✓ נמצאה בספרייה · ✗ לא נמצאה (בכתיב זה)"; };
    wlBind(() => showAll(null, true));
    $("#out").querySelectorAll("[data-afall]").forEach(b => b.onclick = () => { const k = b.dataset.afall, S = AF[k], all = MSO[k] || []; if (all.every(v => S.has(v))) S.clear(); else all.forEach(v => S.add(v)); allShown = 0; showAll(null); });
    $("#out").querySelectorAll("[data-afv]").forEach(b => b.onclick = () => { const S = AF[b.dataset.afk], v = b.dataset.afv; S.has(v) ? S.delete(v) : S.add(v); allShown = 0; showAll(null); });
    for (const [id, k] of [["aftnk", "tnk"], ["afname", "name"]]) { const el = $("#" + id); if (el) el.onchange = e => { AF[k] = e.target.value; allShown = 0; showAll(null); }; }
  }
  /* 4.25.0 (#211): שלושה מצבי תצוגה לרשימת המילים — אריחים, טבלה (המילה ולידה הפירוש), וטבלה עם תצוגה מקדימה בצד (ברירת המחדל) */
  const WLM = { preview: ["preview", "▤▯ טבלה + תצוגה מקדימה"], table: ["table", "▤ טבלה"], tiles: ["tiles", "▦ אריחים"] };
  const wlMode = () => WLM[ST.wlMode] ? ST.wlMode : "preview";
  /* 4.29.0: הטבלה כמו ליד הספר — ״הפירוש המתאים ביותר״ (אותו מנוע של מצב הקריאה), פירוש נוסף ומקור;
     ובכל טבלה (כל המילים, לועזיות, נרדפות) אפשר להוסיף עמודות ״לועזית״ ו״נרדפות״ */
  const cutT = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
  function rowOf(w, c) {
    const r = (c || "d").includes("d") ? D.get(w) : null; let best = "", more = "", src = "";
    try { const g = glossSmart(r ? r.title : KK.refinal(w), r ? r.title : KK.refinal(w), false); if (g && g.d) { best = g.d; src = String(g.src || "").split(" · ")[0]; } } catch (e) { }
    if (r) { const ss = (r.s || []).filter(x => x[1] && !/^(ניתוחים אפשריים|מילה שאינה|אין לה ערך)/.test(x[1])); if (!best) best = (ss[0] || [])[1] || ""; more = ((ss.find(x => x[1] !== best) || [])[1]) || ""; if (!src) src = [...new Set(ss.map(x => String(x[2] || "").split(" · ")[0]).filter(Boolean))].slice(0, 2).join(" · "); }
    if (!best || /^אין לה ערך/.test(best)) { best = ""; try { const v = D.get(w) || D.virtual(w), m = v && minDef(v); if (m) { best = m.d; src = String(m.src || "").split(" · ")[0]; } } catch (e) { } }
    if (!src && c && c !== "d") src = [...c].map(x => SRCN[x] || "").filter(Boolean).join(" · ");
    return { t: r ? r.title : KK.refinal(w), n: KK.norm(w), best, more, src };
  }
  function wlCols() { return `<span class="chips wlcols"><button class="chip tg${ST.wlLz ? " pri" : ""}" data-wlcol="wlLz" title="עמודת שפת המקור למילים לועזיות">+ לועזית</button><button class="chip tg${ST.wlSyn ? " pri" : ""}" data-wlcol="wlSyn" title="עמודת מילים נרדפות">+ נרדפות</button></span>`; }
  function tableOf(rows, data) {
    const LZ0 = window.KK_LOAZ || {}, lz = ST.wlLz, sy = ST.wlSyn;
    const body = rows.map(x => { const syn = sy ? (() => { try { return synOf(x.n).slice(0, 5).join(" · "); } catch (e) { return ""; } })() : "";
      return `<tr class="tile" ${data || "data-go"}="${esc(x.t)}"><td class="w"><b>${esc(x.t)}</b></td><td class="best">${esc(cutT(x.best, 200))}</td><td>${esc(cutT(x.more, 120))}</td>${lz ? `<td class="lz">${esc(String(x.lang || LZ0[x.n] || LZ0[x.t] || "").replace(/,/g, " · "))}</td>` : ""}${sy ? `<td>${esc(syn)}</td>` : ""}<td class="s">${esc(cutT(x.src, 60))}</td></tr>`; }).join("");
    return `<table class="wlt"><thead><tr><th>מילה</th><th>הפירוש המתאים ביותר</th><th>פירוש נוסף</th>${lz ? "<th>לועזית</th>" : ""}${sy ? "<th>נרדפות</th>" : ""}<th>מקור</th></tr></thead><tbody>${body}</tbody></table>`;
  }
  function wlTable(part) { return tableOf(part.map(([w, c]) => rowOf(w, c))); }
  /* מחבר את כפתורי מצב התצוגה והעמודות בכל עמוד שיש בו טבלה; rerender — ציור העמוד מחדש */
  function wlBind(rerender) {
    const m = $("#out").querySelector("#wlmode"); if (m) m.onclick = () => { const ks = Object.keys(WLM); ST.wlMode = ks[(ks.indexOf(wlMode()) + 1) % ks.length]; save(); rerender(); };
    $("#out").querySelectorAll("[data-wlcol]").forEach(b => b.onclick = () => { const k = b.dataset.wlcol; ST[k] = !ST[k]; save(); rerender(); });
    if (wlMode() === "preview") $("#out").querySelectorAll(".wl-table").forEach(tl => tl.addEventListener("click", ev => { const el = ev.target.closest("tr.tile"); if (!el) return; ev.preventDefault(); ev.stopPropagation(); tl.querySelectorAll(".tile.on").forEach(x => x.classList.remove("on")); el.classList.add("on"); if (el.dataset.root) rootPreview(el.dataset.root); else wlPreview(el.dataset.go || el.dataset.syn); }, true));
  }
  function wlBlock(rows, data) { /* טבלה (עם תצוגה מקדימה בצד במצב ״preview״) */
    const t = `<div class="tiles wl-table">${tableOf(rows, data)}</div>`;
    return wlMode() === "preview" ? `<div class="wlsplit">${t}<aside class="wlprev" id="wlprev"><p class="note">לחיצה על מילה מציגה כאן את הפירוש.</p></aside></div>` : t;
  }
  /* 4.27.0 (#222): ממשק פנימי למצב הקריאה (js/reader.js) */
  function previewHtml(w, raw) {
    let r = null; try { r = D.get(w) || D.get(KK.norm(w)) || D.virtual(KK.norm(w)); } catch (e) { }
    const g = glossSmart(w, raw || w, false); if ((!r || !(r.s || []).some(x => x[1] && !/^ניתוחים אפשריים/.test(x[1]))) && g) { try { r = D.get(g.title) || r; } catch (e) { } }
    PVR = r; const keep = selCtx; selCtx = { raw: raw || "", words: KK.norm(raw || "").split(" ") };
    let body = ""; try { body = r && r.s && r.s.length ? sensesHtml(r) : ""; } catch (e) { body = ""; } selCtx = keep;
    const head = g ? `<p class="rdbest"><b>הפירוש המתאים ביותר:</b> ${linkDef(g.d)}${g.src ? ` <span class="src">(${esc(g.src)})</span>` : ""}</p>` : "";
    if (!body && !head) body = `<p class="note">אין פירוש במילון למילה זו.</p>`;
    const t = r ? r.title : (g ? g.title : w);
    return `<h3>${esc(t)}</h3>${head}${body}<p><button class="chip pri" data-go="${esc(t)}">פתיחת הערך המלא ←</button></p>`;
  }
  window.KLI_INT = { gloss: glossSmart, previewHtml, esc, call: (m, p) => call(m, p), setMode: m => { mode = m; tabs(); }, st: () => ST, save: () => save() };
  function wlPreview(w) {
    const box = $("#wlprev"); if (!box) return; let r = null; try { r = D.get(w) || D.get(KK.norm(w)) || D.virtual(KK.norm(w)); } catch (e) { }
    let body = ""; try { body = r && r.s && r.s.length ? sensesHtml(r) : ""; } catch (e) { body = ""; }
    if (!body) { try { const m = r && minDef(r); body = m ? `<p>${esc(m.d)}</p>` : `<p class="note">אין פירוש במילון למילה זו.</p>`; } catch (e) { body = `<p class="note">אין פירוש במילון למילה זו.</p>`; } }
    box.innerHTML = `<h3>${esc(r ? r.title : w)}</h3>${body}<p><button class="chip pri" data-go="${esc(r ? r.title : w)}">פתיחת הערך המלא ←</button></p>`;
  }
  const LETTERS = "אבגדהוזחטיכלמנסעפצקרשת".split(""), PAGE = 120; /* 1.7.0: הוחזרו — חסרו מאז 1.3.0 ולכן "כל המילים" לא נפתחה */
  const unf = s => s.replace(/[ךםןףץ]/g, c => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" }[c]));
  async function genReport() {
    const note = await new Promise(res => { const d = document.createElement("div"); d.className = "modal";
      d.innerHTML = `<div class="mbox"><h3>משוב או דיווח כללי</h3><textarea id="gtxt" rows="6" placeholder="כתבו כאן הצעה, תקלה או הערה…"></textarea><label class="note"><input type="checkbox" id="gurg"> באג מיידי — התוסף לא נפתח, קורס או נתקע (השאר ייכלל בעדכון השבועי)</label><div class="chips"><button class="chip pri" id="gok">שליחה</button><button class="chip" id="gno">ביטול</button></div></div>`;
      document.body.appendChild(d); d.querySelector("#gtxt").focus();
      d.onclick = e => { if (e.target.id === "gok") { const t = d.querySelector("#gtxt").value.trim(); res(t && d.querySelector("#gurg").checked ? "דחיפות: מיידי\n" + t : t); d.remove(); } else if (e.target.id === "gno" || e.target === d) { res(""); d.remove(); } }; });
    if (!note) return;
    const details = `משוב כללי:\n${note}\nתוסף: לשון הקודש ${window.KK_VERSION || ""}`;
    let r = await call("feedback.report", { details, reportType: "general" });
    if (!r || r.success === false) r = await call("feedback.report", { details, reportType: "content" });
    call("ui.showMessage", { message: r && r.success !== false ? "תודה! המשוב נשלח" : "השליחה נכשלה" });
  }
  /* 2.2.0: אודות מסודר — מה התוסף עושה, נתונים, מקורות, ותכנון ויומן שינויים בתיבות סגורות */
  const FEAT = [["מילים", "כל המילים מכל המאגרים, עם סינון לפי אות, מקור המילה, הופעה בתנ\"ך ומקור ההגדרה; חיפוש מציג את הערך המבוקש"],
      ["פירוש מילה מסומנת", "סימון מילה או ביטוי בספר מציג פירוש, שורש ובניין; גם מהתפריט בלחיצה ימנית ומהסרגל העליון של הקורא"],
      ["שורשים", "כל השורשים, עם סינון לפי אות, אורך (שתיים, שלוש, מרובע), גזרה ומקור; לכל שורש — כל המילים ממנו מכל המאגרים"],
      ["ניתוח", "כתיבה או הדבקה של משפט או פסוק: שורש, בניין ופירוש לכל מילה, הכללים שבה, הניקוד ומפת הטעמים"],
      ["קונקורדנציה לתנ\"ך", "כל צורות השורש בתנ\"ך ומופעיהן, מתוך ספריית אוצריא"],
      ["כללי הדקדוק וספרי דקדוק", "ספר דקדוק מובנה עם מפתח מונחים, ספר השרשים לרד\"ק וספר הבחור מהספרייה, וייבוא ספרים"],
      ["מועדפים, היסטוריה ודיווח", "שמירת הגדרות, ייצוא, ודיווח על טעות בהגדרה או בשורש ישירות למפתח"]];
  /* 2.5.0: לשונית "נרדפות" — הנרדפים שבמאגר (בשני הכיוונים) וחיפוש המילה בספרי הנרדפות שבספרייה */
  let SYNR = null; const SYNB = [["karmel", "הכרמל", "המלבי\"ם — ההבדל בין מילים נרדפות במקרא"], ["nirdafim", "באור שמות הנרדפים שבתנ\"ך", "ביאור שמות נרדפים במקרא"], ["gra", "אבן שלמה", "בסופו — ביאור הגר\"א לשמות נרדפים"]];
  const ACR = /["״'׳]/; /* 4.31.0 (#237): ראשי תיבות אינם נרדפים — הוסרו מכל רשימות הנרדפות (א"י ~ ארץ ישראל וכד׳) */
  function synOf(n) { if (ACR.test(n)) return []; if (!SYNR) { SYNR = new Map(); for (const k of D.keys) { const e = D.map.get(k); if (ACR.test(e.title)) continue; for (const [t, w] of e.l || []) if (t === "נרדף" && !ACR.test(w)) { const m = KK.norm(w); (SYNR.get(m) || SYNR.set(m, new Set()).get(m)).add(e.title); } }
      for (const g of (window.KK_NIR || {}).y || []) for (const x of g[0]) { const m = KK.norm(x), S = SYNR.get(m) || SYNR.set(m, new Set()).get(m); for (const z of g[0]) if (z !== x) S.add(z); } }
    const e = D.get(n), out = new Set(); for (const [t, w] of (e && e.l) || []) if (t === "נרדף" && !ACR.test(w)) out.add(w); for (const w of SYNR.get(n) || []) out.add(w); out.delete(e ? e.title : n); return [...out]; }
  document.addEventListener("click", e => { if (e.target.closest("#nmroot")) { ST.nameRoot = true; save(); if (cur) go(cur.title); } });
  const deEnt = s => { const t = document.createElement("textarea"); let v = s; for (let k = 0; k < 3 && /&(#x?[0-9a-f]+|[a-z]+);/i.test(v); k++) { t.innerHTML = v; v = t.value; } return v; }; let PV = [], synStack = [];
  document.addEventListener("click", e => { const b = e.target.closest("[data-pv]"); if (!b) return; const p = PV[+b.dataset.pv], box = $("#synpv"); if (!p || !box) return; $("#synwrap").classList.add("pvon");
    const e2 = D.get(KK.norm(p.w)), sn = e2 && (e2.s || []).slice(0, 2); /* 2.8.0 (#52): תצוגה בסגנון דף ערך מלא */
    box.innerHTML = `<div class="pvhead"><span class="lzbadge">${esc(p.t)}</span><button class="chip" id="pvx" title="סגירה">✕</button></div><div class="hero"><h2>${esc(e2 ? e2.title : p.w)}</h2>${p.ref ? `<p class="note">${esc(p.ref)}</p>` : ""}</div>${sn && sn.length ? `<div class="senses">${sn.map(x => `<div class="sense"><div class="sbody">${esc(x[1])}</div></div>`).join("")}</div>` : ""}<h4>בספר</h4><div class="pvtxt">${esc(p.x).split(esc(p.w)).join(`<mark>${esc(p.w)}</mark>`)}</div><p class="chips"><button class="chip pri" data-libw="${p.k}" data-w="${esc(p.w)}">פתיחה בספר באוצריא</button>${e2 ? `<button class="chip" data-go="${esc(e2.title)}">הערך המלא ←</button>` : ""}</p>`; $("#pvx").onclick = () => { $("#synwrap").classList.remove("pvon"); box.innerHTML = ""; }; });
  async function synLib(w) { /* 2.6.0: המילה בתוך ספרי הנרדפות שבספרייה — מוצג בתוך הלשונית */
    const box = $("#synlib"); if (!box) return; let html = "";
    for (const [k, t] of SYNB) { const [q, must] = LIB[k]; const f = await call("library.findBooks", { query: q, limit: 10 }); const b = (f && f.success && Array.isArray(f.data) ? f.data : []).find(x => must.test(String(x.title || x.bookId)));
      if (!b) { html += `<p class="note">${esc(t)} — אינו בספרייה שלך.</p>`; continue; } /* 2.9.1 */
      const hs = await runSearch(w, { books: [{ bookId: b.bookId, type: b.type || "text" }], limit: 5, order: "catalogue" }); if (mode !== "syn" || !box.isConnected) return;
      html += `<div class="synbook"><h4><i class=oi data-i=book></i> ${esc(t)} <small>(${hs.length})</small></h4>` + (hs.length ? `<div class="tiles syn">` + hs.map(h => { const x = deEnt(String(h.text || "").replace(/<[^>]+>/g, "")).replace(/\s+/g, " "), i = Math.max(0, x.indexOf(w) - 70); PV.push({ t, k, w, x, ref: h.reference || h.ref || h.title || "" }); return `<button class="tile" data-pv="${PV.length - 1}"><small>${esc((i ? "…" : "") + x.slice(i, i + 220))}…</small></button>`; }).join("") + `</div>` : `<p class="note">המילה לא נמצאה בספר זה.</p>`) + `</div>`; }
    box.innerHTML = html || `<p class="note">לא נמצא.</p>`;
  }
  /* קבוצות הנרדפים מתוך הספרים עצמם (#240): יאיר אור — כותרות הסימנים; הכרמל — הפניות "עיין" שבסוף הערכים (data/nirdafim.js, tools/nirdafim) */
  function nirCard(w) { const N = window.KK_NIR; if (!N || !w) return ""; const has = g => g[0].some(x => KK.norm(x) === w);
    const row = (g, ref) => `<p class="chips">${g[0].map(x => `<button class="chip" data-syn="${esc(x)}">${esc(x)}</button>`).join("")} <small class="note">${ref}</small></p>`;
    const y = N.y.filter(has), k = N.k.filter(has); if (!y.length && !k.length) return "";
    return `<section class="card"><h3>קבוצות נרדפים בספרי המלבי"ם</h3>` +
      (y.length ? `<h4>יאיר אור</h4>` + y.map(g => row(g, `${esc(g[1])}, עמ' ${g[2]}`)).join("") : "") +
      (k.length ? `<h4>הכרמל — "עיין"</h4>` + k.map(g => row(g, `ערך "${esc(g[0][0])}", עמ' ${g[1]} בקובץ`)).join("") + `<p class="note">ההפניות בהכרמל הן לערכים קרובים, ולפעמים גם להפכים.</p>` : "") +
      `<p class="note">הועתק מסריקת הספרים, ייתכנו טעויות קריאה — לא אומת. <a href="#" data-nirurl="https://hebrewbooks.org/52213">יאיר אור</a> · <a href="#" data-nirurl="https://hebrewbooks.org/32825">הכרמל</a> בהיברובוקס.</p></section>`; }
  document.addEventListener("click", e => { const a = e.target.closest("[data-nirurl]"); if (a) { e.preventDefault(); call("app.openUrl", { url: a.dataset.nirurl }); } });
  function showSyn(v) {
    mode = "syn"; tabs(); const w = KK.norm(v || ""), e = w ? D.get(w) : null, syn = w ? synOf(w) : [];
    if (w && synStack[synStack.length - 1] !== (e ? e.title : v)) synStack.push(e ? e.title : v); PV = [];
    const T = w ? (e ? e.title : v) : "", gl = x => { const r = D.get(KK.norm(x)); return r ? ((r.s[0] || [])[1] || "") : ""; }; /* 2.9.1: פריסה מסודרת — נרדפים וספרים כאריחים ברשת */
    $("#out").innerHTML = `<div class="allhead"><h2>מילים נרדפות${w ? ": " + esc(T) : ""}</h2><button class="chip" id="wlmode" title="אריחים · טבלה · טבלה עם תצוגה מקדימה">${WLM[wlMode()][1]}</button>${wlMode() !== "tiles" ? wlCols() : ""}${synStack.length > 1 || w ? `<button class="chip" id="synback">→ חזרה</button>` : ""}</div>` +
      (w ? `<section class="card"><h3>נרדפים במאגר${syn.length ? ` <small>(${syn.length})</small>` : ""}</h3>${syn.length ? (wlMode() === "tiles" ? `<div class="tiles">${syn.map(x => `<button class="tile" data-syn="${esc(x)}"><b>${esc(x)}</b><small>${esc(gl(x))}</small></button>`).join("")}</div>` : wlBlock(syn.map(x => { const r = rowOf(KK.norm(x), "d"); r.t = x; return r; }), "data-syn")) : `<p class="note">לא נמצאו נרדפים במאגר למילה זו.</p>`}</section>` + nirCard(w) : `<p class="hint">הקלידו מילה בשורת החיפוש, או פתחו מילה ובחרו בלשונית זו.</p>`) +
      `<section class="card"><h3>ספרי הנרדפות שבספרייה</h3><div class="tiles bk3">${SYNB.map(([k, t, d]) => `<div class="tile static"><b>${esc(t)}</b><small>${esc(d)}</small><span class="chips">${w ? `<button class="chip pri" data-libw="${k}" data-w="${esc(e ? e.title.replace(/[^\u05D0-\u05EA ]/g, "") : w)}">חפש "${esc(T)}"</button>` : ""}<button class="chip" data-libopen="${k}">פתיחת הספר</button></span></div>`).join("")}</div><p class="note">הספרים נפתחים מספריית אוצריא; ספר שלא נמצא — אינו בספרייה שלך.</p></section>`;
    if (w) { $("#out").insertAdjacentHTML("beforeend", `<section class="card"><h3>"${esc(e ? e.title : v)}" בספרי הנרדפות — מתוך ספריית אוצריא</h3><div id="synwrap" class="synwrap"><div id="synlib" class="synbooks"><p class="note"><span class="spin"></span>מחפש בספרים…</p></div><aside id="synpv" class="synpv"></aside></div></section>`); synLib(e ? e.title.replace(/[^\u05D0-\u05EA ]/g, "") : w); }
    if ($("#synback")) $("#synback").onclick = () => { synStack.pop(); const p = synStack.pop() || ""; $("#q").value = p; showSyn(p); };
    if (!w) synStack = [];
    if (!w) { synOf(""); const all = [...SYNR.keys()].filter(x => D.get(x)).sort((a, b) => a.localeCompare(b, "he")); /* 2.6.0: רשימה מובנית של כל המילים שיש להן נרדפים במאגר */
      $("#out").insertAdjacentHTML("afterbegin", `<section class="card"><h3>רשימת המילים הנרדפות במאגר (${all.length.toLocaleString("he")})</h3>${wlMode() === "tiles" ? `<div class="tiles">${all.map(x => `<button class="tile" data-syn="${esc(D.get(x).title)}"><b>${esc(D.get(x).title)}</b><small>${esc([...SYNR.get(x)].slice(0, 4).join(" · "))}</small></button>`).join("")}</div>` : wlBlock(all.slice(0, 600).map(x => rowOf(x, "d")), "data-syn")}</section>`); }
    wlBind(() => showSyn(v));
  }
  /* 2.5.3: לשונית "לועזיות" — מילים לועזיות שנכנסו לעברית ושפת המקור (data/loaz.js, מקטגוריות המקור בוויקימילון; tools/fetch_wordlists.py loaz) */
  let LZ = { lang: "", shown: 120, let: "", def: "" };
  const LZ_BLOCK = new Set("אנטיכריסטוס דיסקו דיסקוטק יוגה מריחואנה מסגד פורני רוקנ'רול".split(" ")); /* מילים שאינן ראויות לתוסף — מוסתרות */
  function showLoaz(more) { /* 2.6.0: באותו עיצוב של "כל המילים" — אריחים, סרגל סינון (אות/שפה/פירוש), פירוש קצר בכל אריח */
    mode = "loaz"; tabs(); cur = null; const DEF = window.KK_LOAZDEF || {}, q = KK.norm($("#q").value || "");
    const all = Object.entries(window.KK_LOAZ || {}).filter(([w]) => !LZ_BLOCK.has(w)), gl = w => { const r = D.get(KK.norm(w)); return r && (r.s[0] || [])[1] || DEF[w] || ((window.KK_MINDEF || {})[w] || [])[0] || ""; };
    if (!more) LZ.shown = PAGE; const langs = [...new Set(all.flatMap(([, l]) => l.split(",")))].sort((a, b) => a.localeCompare(b, "he"));
    let list = all.filter(([w, l]) => (!LZ.lang || l.split(",").includes(LZ.lang)) && (!q || KK.norm(w).startsWith(q)) && (!LZ.let || unf(w[0]) === LZ.let) && (!LZ.def || !!gl(w) === (LZ.def === "1")));
    const part = list.slice(0, LZ.shown), sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, t]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    $("#out").classList.add("wide");
    $("#out").innerHTML = `<div class="allhead"><h2>מילים לועזיות</h2><button class="chip" id="wlmode" title="אריחים · טבלה · טבלה עם תצוגה מקדימה">${WLM[wlMode()][1]}</button>${wlMode() !== "tiles" ? wlCols() : ""}${online ? `<button class="chip" data-url="${esc(LOAZ_URL)}">חלופות עבריות — האקדמיה ללשון ↗</button>` : ""}<button class="ftoggle ${fOpen ? "" : "on"}" id="lztog">${fOpen ? "✕ סגירת הסינון" : "☰ סינון"}</button></div>` + (all.length ?
      `${fOpen ? "" : `<div class="fsum">${LZ.let ? "אות: " + LZ.let + " · " : ""}${LZ.lang ? esc(LZ.lang) + " · " : ""}${list.length.toLocaleString("he")} מילים</div>`}<div class="fbar${fOpen ? "" : " hid"}"><div class="az"><button class="chip ${LZ.let ? "" : "pri"}" data-lzl="">הכל</button>${LETTERS.map(l => `<button class="chip ${l === LZ.let ? "pri" : ""}" data-lzl="${l}">${l}</button>`).join("")}</div>
       <div class="chips">${sel("lzlang", [["", "כל השפות"], ...langs.map(l => [l, l])], LZ.lang)}${sel("lzdef", [["", "פירוש: הכל"], ["1", "עם פירוש"], ["0", "בלי פירוש"]], LZ.def)}<span class="note">${list.length.toLocaleString("he")} מילים</span></div></div>
       <p class="note">מילים שנכנסו לעברית משפות אחרות ושפת המקור שלהן (ויקימילון). למילים לועזיות אין שורש לפי כללי העברית, ולכן לא מוצג להן שורש.</p>
       ${wlMode() === "tiles" ? `<div class="tiles">${part.map(([w, l]) => `<button class="tile" data-go="${esc(w)}"><b>${esc(w)}</b><small class="lzlang">${esc(l.replace(/,/g, " · "))}</small><small>${esc(gl(w))}</small></button>`).join("")}</div>` : wlBlock(part.map(([w, l]) => { const x = rowOf(w, "d"); x.t = w; x.lang = l; if (!x.best) x.best = gl(w); return x; }))}${list.length > part.length ? `<p style="text-align:center"><button class="chip pri" id="lzmore">הצג עוד (${(list.length - part.length).toLocaleString("he")})</button></p>` : ""}`
      : `<p class="hint">הרשימה עדיין לא נטענה לגרסה זו.</p>`);
    $("#lztog").onclick = () => { fOpen = !fOpen; ST.fOpen = fOpen; save(); showLoaz(); }; wlBind(() => showLoaz());
    const sl = $("#lzlang"); if (sl) sl.onchange = e => { LZ.lang = e.target.value; showLoaz(); };
    const sd = $("#lzdef"); if (sd) sd.onchange = e => { LZ.def = e.target.value; showLoaz(); };
    $("#out").querySelectorAll("[data-lzl]").forEach(b => b.onclick = () => { LZ.let = b.dataset.lzl; showLoaz(); });
    const mb = $("#lzmore"); if (mb) mb.onclick = () => { LZ.shown += PAGE; showLoaz(true); };
  }

  function showAbout() {
    const feat = FEAT;
    mode = "about"; tabs(); const n = x => Number(x || 0).toLocaleString("he");

    $("#out").innerHTML = `<div class="about"><div class="hero"><h2>לשון הקודש</h2><p class="note">פירוש וניתוח לשון הקודש · גרסה ${esc(window.KK_VERSION || "")}</p></div>
     ${!HOST && window.HBFinal && HBFinal.pauseHtml ? `<section class="card hbpause">${HBFinal.pauseHtml()}</section>` : ""}
     <section class="card"><h3>מה התוסף עושה</h3><dl class="feat">${feat.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></section>
     <section class="card"><h3>במספרים</h3><p>${n(D.keys.length)} ערכים עם פירוש · ${n(D.lex && D.lex._hs().size)} צורות עבריות בכל הנטיות · ${n(D.lex && D.lex._tnk().size)} צורות בתנ"ך · ${n(allWords().length)} מילים בסך הכל${RMETA ? " · " + n(RMETA.size) + " שורשים" : ""}</p></section>
     <section class="card" id="kkbook"></section>
     <section class="card"><h3>מקורות</h3><p>ההגדרות, הנרדפים וראשי התיבות — ממאגר המילון של פרויקט כליקודש (KleiKodeshProject); המקור של כל הגדרה מצוין בערך. רשימות מילים נוספות: מילוג, ויקימילון והאקדמיה ללשון (המילים בלבד). קישורי הכרטסות — לפי שמות הערכים של "עינים למקרא".</p>
     <p class="note"><b>שימו לב:</b> המאגר עדיין בסינון, וייתכנו בו ערכים לא מילוניים, הגדרות כפולות או חסרות. השורשים והבניינים הם זיהוי אוטומטי של התוסף ועלולים לטעות — אפשר לתקן דרך "דיווח" בכל ערך.</p></section>
     ${!HOST && window.AchatPromo ? AchatPromo.aboutHtml() : ""}
     <p class="chips"><button class="chip pri" id="genrep"><i class=oi data-i=mail></i> שליחת משוב או דיווח כללי</button><button class="chip" data-url="${esc(LINKS.gh)}">GitHub ↗</button><button class="chip" data-url="${esc(LINKS.store)}">חנות התוספים ↗</button></p>
     ${HOST ? "" : `<section class="card"><h3>עדכונים</h3><p>גרסה חדשה יוצאת מיד בגיטהאב. כדי לא להכביד, לחנות היא עולה אוטומטית פעמיים בשבוע, ורק אם היה עדכון; הקצב תלוי גם בשאר המפתחים.</p><p class="chips"><button class="chip" data-url="https://github.com/Hadabadra/KLI-MULON/releases">הגרסאות בגיטהאב ↗</button></p></section>`}
     <p class="note hbcopy">${esc((window.HB_CREDIT && HB_CREDIT.line1) || "© כל הזכויות שמורות — לשון הקודש, תוסף לאוצריא מאת Hadabadra (חד בדרא).")}</p>
     <details class="more"><summary>יומן שינויים</summary><div class="rmdoc">${window.KK_CHANGELOG || "<p>היומן אינו זמין.</p>"}</div></details>
     <details class="more"><summary>בתכנון</summary><div class="rmdoc">${window.KK_ROADMAP || "<p>המסמך אינו זמין.</p>"}</div></details></div>`;
    if (HOST) $("#kkbook").innerHTML = `<h3>לשון הקודש כמפרש על התנ"ך</h3><p>מסד הפירושים להצמדה לספרי התנ"ך באוצריא.</p><p class="chips"><button class="chip pri" data-url="https://github.com/Hadabadra/KLI-MULON/releases/download/db-latest/leshon-hakodesh.db">⬇ הורדת המסד</button></p>`;
    else if (window.PluginDB) PluginDB.render(document.getElementById("kkbook"));   // #1108 — המסד בתוך קבצי התוסף
    if (!HOST && window.AchatPromo) AchatPromo.bind($("#out"));
    if (!HOST && window.HBFinal && HBFinal.wire) { const hp = $("#out .hbpause"); if (hp) HBFinal.wire(hp); } /* 4.13.0 */
  }

  /* 2.8.0 (#48 #51): הוספת ערך ידנית — נשמר אצל המשתמש מיד (ST.userDefs) ומוצג כהגדרה "הוספה שלך", ונשלח למפתח (feedback.report) עם המקור וההסבר.
     שפה "לועזי רש"י (צרפתית עתיקה)" — נכנסת גם לרשימת הלועזיות. ספר "לועזי רש"י" שבספרייה (אם קיים) נפתח מהחלון */
  const UL = ["עברית", "ארמית", "לועזי רש\"י (צרפתית עתיקה)", "לועזית — שפה אחרת"];
  function applyUserDefs() {
    for (const [t, uu] of Object.entries(ST.userDefs || {})) for (const u of [].concat(uu || [])) { if (!u || !u.d) continue; const n = KK.norm(t), sense = ["", u.d, "הוספה שלך" + (u.src ? " · " + u.src : "")]; /* 3.0.0 (#76): כמה פירושים לאותה מילה */
      const e = D.map.get(n); if (e) { if (!e.s.some(x => x[1] === u.d)) e.s.unshift(sense); } else { D.map.set(n, { title: t, n, s: [sense], l: [] }); D.keys.push(n); }
      if (/לועז/.test(u.lang || "")) { window.KK_LOAZ = window.KK_LOAZ || {}; KK_LOAZ[t] = /רש/.test(u.lang) ? "צרפתית עתיקה (לועזי רש\"י)" : (u.lang2 || "לועזית"); LZN = null; } }
  }
  /* 4.10.0 (#128): ניהול ההוספות האישיות מההגדרות */
  function dropSense(w, d) { const n = KK.norm(w), e = D.map.get(n); if (!e) return; e.s = e.s.filter(x => !(x[1] === d && /^הוספה שלך/.test(x[2] || ""))); if (!e.s.length && !(e.l || []).length) { D.map.delete(n); const i = D.keys.indexOf(n); if (i >= 0) D.keys.splice(i, 1); } }
  function mineRefresh() { applyUserDefs(); RIX = null; RIXP = null; const b = $("#mine-box"); if (b) { b.innerHTML = KKMine.html(ST, esc); bindMine(); } }
  function bindMine() {
    const box = $("#mine-box"); if (!box) return;
    box.onclick = async e => {
      const bt = e.target.closest("[data-mact]"), row = e.target.closest(".mrow"); if (!bt || !row) return;
      const k = row.dataset.k, w = row.dataset.w, i = +row.dataset.i;
      if (bt.dataset.mact === "del") {
        const c = await call("ui.showConfirm", { title: "מחיקת הוספה", content: "למחוק את ההוספה שלך למילה ״" + w + "״?" });
        if (!c || c.success === false || c.data === false) return;
        if (k === "def") { const old = KKMine.removeDef(ST, w, i); if (old) dropSense(w, old.d); } else KKMine.removeRoot(ST, w);
        save(); mineRefresh(); return;
      }
      const old = k === "def" ? [].concat((ST.userDefs || {})[w] || []).filter(x => x && x.d)[i] : (ST.rootFix || {})[w]; if (!old) return;
      const m = document.createElement("div"); m.className = "modal";
      m.innerHTML = k === "def"
        ? `<div class="box"><h3>עריכת הוספה: ${esc(w)}</h3><textarea id="med" rows="3">${esc(old.d)}</textarea><label>מקור: <input id="mes" value="${esc(old.src || "")}"></label><p class="note" id="mem"></p><div class="pager"><button class="chip" id="mec">ביטול</button><button class="chip pri" id="meok">שמירה</button></div></div>`
        : `<div class="box"><h3>עריכת תיקון שורש: ${esc(w)}</h3><label>שורש: <input id="mer" value="${esc(KK.refinal(old.r || ""))}"></label><label>בניין: <input id="meb" value="${esc(old.b || "")}"></label><p class="note" id="mem"></p><div class="pager"><button class="chip" id="mec">ביטול</button><button class="chip pri" id="meok">שמירה</button></div></div>`;
      document.body.appendChild(m); const $m = x => m.querySelector(x);
      $m("#mec").onclick = () => m.remove(); m.onclick = ev => { if (ev.target === m) m.remove(); };
      $m("#meok").onclick = () => {
        if (k === "def") { const d = $m("#med").value.trim(); if (!d) { $m("#mem").textContent = "יש למלא פירוש."; return; } const o = KKMine.updateDef(ST, w, i, { d, src: $m("#mes").value.trim() }); if (o) dropSense(w, o.d); }
        else { const r = $m("#mer").value.trim().replace(/[^\u05D0-\u05EA]/g, ""); if (!r) { $m("#mem").textContent = "יש למלא שורש."; return; } KKMine.updateRoot(ST, w, { r: KK.unfinal(KK.norm(r)), b: $m("#meb").value.trim() }); }
        save(); m.remove(); mineRefresh();
      };
    };
  }
  function addEntry(w) {
    const oldL = [].concat((ST.userDefs || {})[w] || []), old = { ...(oldL[oldL.length - 1] || {}), d: "", why: "" }, m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="box"><h3>הוספת ערך: ${esc(w || "")}</h3>
      <label>מילה: <input id="aw" value="${esc(w || "")}"></label>
      <label>שפה: <select id="al">${UL.map(x => `<option${x === old.lang ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
      <label id="al2w" hidden>שפת המקור: <input id="al2" value="${esc(old.lang2 || "")}" placeholder="למשל: יוונית"></label>
      <textarea id="ad" rows="3" placeholder="הפירוש (לקישור לערך אחר: [[שם הערך]])">${esc(old.d || "")}</textarea>
      <label>מקור (שם ספר / קישור): <input id="as" value="${esc(old.src || "")}" placeholder="למשל: רש&quot;י שמות כח, יא"></label>
      <label>תיקון שורש (לא חובה): <input id="ar" placeholder="למשל: צוה"></label>
      <textarea id="ax" rows="2" placeholder="${window.KK_NOREP ? "הערה" : "הסבר למפתח"} (לא חובה)">${esc(old.why || "")}</textarea>
      <p class="chips"><button class="chip" data-lt="לועזי רש&quot;י" data-lq="${esc(w || "")}">חיפוש בספר "לועזי רש"י" שבספרייה</button></p>
      <p class="note" id="am">הערך נשמר אצלך מיד ומופיע בתוסף.${window.KK_NOREP ? "" : " הוא גם יישלח למפתח לבדיקה ולהוספה לכולם — לאחר אישור שלך בחלון של אוצריא."}</p>
      <div class="pager"><button class="chip" id="ac">סגירה</button>${oldL.length ? `<button class="chip" id="adel">מחיקת ההוספות שלי (${oldL.length})</button>` : ""}<button class="chip pri" id="aok">${window.KK_NOREP ? "שמירה" : "שמירה ושליחה"}</button></div></div>`;
    document.body.appendChild(m); const $m = x => m.querySelector(x), lang2 = () => { $m("#al2w").hidden = $m("#al").value !== UL[3]; }; lang2(); $m("#al").onchange = lang2;
    $m("#ac").onclick = () => m.remove(); m.onclick = e => { if (e.target === m) m.remove(); };
    if ($m("#adel")) $m("#adel").onclick = () => { const u = { ...(ST.userDefs || {}) }; delete u[w]; ST.userDefs = u; save(); m.remove(); call("ui.showMessage", { message: "ההוספה נמחקה (תוסר לגמרי אחרי פתיחה מחדש של התוסף)." }); };
    $m("#aok").onclick = async () => {
      const t = $m("#aw").value.trim(), d = $m("#ad").value.trim(); if (!t || !d) { $m("#am").textContent = "יש למלא מילה ופירוש."; return; }
      const u = { d, src: $m("#as").value.trim(), lang: $m("#al").value, lang2: $m("#al2").value.trim(), why: $m("#ax").value.trim(), ts: Date.now() };
      const prev = [].concat((ST.userDefs || {})[t] || []).filter(x => x && x.d !== d); ST.userDefs = { ...(ST.userDefs || {}), [t]: [...prev, u] }; const nr = $m("#ar").value.trim().replace(/[^\u05D0-\u05EA]/g, ""); if (nr) { ST.rootFix = { ...(ST.rootFix || {}), [KK.norm(t)]: { r: KK.unfinal(KK.norm(nr)), b: "" } }; u.root = nr; } save(); applyUserDefs(); RIX = null; RIXP = null;
      const details = `הוספת ערך: ${t}\nשפה: ${u.lang}${u.lang2 ? " (" + u.lang2 + ")" : ""}\nפירוש: ${d}${u.src ? "\nמקור: " + u.src : ""}${u.root ? "\nתיקון שורש: " + u.root : ""}${u.why ? "\nהסבר: " + u.why : ""}\nתוסף: לשון הקודש ${window.KK_VERSION || ""}`;
      const res = await call("feedback.report", { details, reportType: "content" }), st = res && res.success ? res.data : null;
      $m("#am").textContent = "נשמר אצלך. " + (window.KK_NOREP ? "" : st === "sent" ? "נשלח למפתח — תודה!" : st === "queued" ? "יישלח למפתח כשיהיה חיבור." : "לא נשלח למפתח (אפשר לשלוח שוב מאוחר יותר).");
      setTimeout(() => { m.remove(); const r = D.get(KK.norm(t)); if (r) open(r, !!cur); }, 1300);
    };
  }
  /* 2.8.0 (#54): ערכים קשורים — מילים שיש להן ערך ומוזכרות בפירוש הערך, ומילים שבפירושן מוזכר הערך הזה (אלקטרון ← אטום). מילים נפוצות מדי מסוננות */
  let INV = null;
  function invIndex() { if (INV) return INV; INV = new Map();
    const put = (k, txt) => { const seen = new Set(); for (const w of KK.norm(String(txt || "")).split(" ")) if (w.length > 2 && w !== k && !seen.has(w)) { seen.add(w); const a = INV.get(w) || INV.set(w, []).get(w); if (a.length < 400) a.push(k); } };
    for (const k of D.keys) { const e = D.map.get(k); if (e) put(k, (e.s || []).map(x => x[1]).join(" ")); }
    for (const [w, d] of Object.entries(window.KK_LOAZDEF || {})) put(KK.norm(w), d);
    return INV; }
  const relText = r => [...(r.s || []).map(x => x[1]), (window.KK_LOAZDEF || {})[r.title] || ""].join(" ");
  function relWords(r) { const I = invIndex(), out = [], LD = window.KK_LOAZDEF || {}, has = k => { const e = D.map.get(k); return e && (e.s || []).length ? e.title : (LD[k] ? k : ""); };
    const add = k => { const t = has(k); if (k !== r.n && t && !out.includes(t)) out.push(t); };
    for (const w0 of KK.norm(relText(r)).split(" ")) { const w = [w0, /^[והבכלמש]/.test(w0) ? w0.slice(1) : "", /^[והבכלמש]{2}/.test(w0) ? w0.slice(2) : ""].find(x => x.length > 2 && has(x)); /* גם עם אותיות שימוש: "האטום" ← אטום */
      if (w && (I.get(w) || []).length < 120) add(w); }
    const back = I.get(r.n) || []; if (back.length && back.length < 60) back.forEach(add);
    return out.slice(0, 18); }
  /* 4.22.0 (#200): המילה היא שם של ספר בספריית אוצריא — כפתור לפתיחת הספר */
  async function bookMark(r) {
    try {
      const want = KK.norm(r.title); if (want.length < 3) return;
      const f = await call("library.findBooks", { query: r.title, limit: 10 }); if (!cur || cur !== r) return;
      const list = (f && f.success && Array.isArray(f.data) ? f.data : []).filter(x => KK.norm(String(x.title || "").replace(/^ספר /, "")) === want.replace(/^ספר /, "")).slice(0, 3);
      if (!list.length || $("#bookw")) return;
      const btns = list.map(x => `<button class="chip" data-openlib="${esc(x.bookId || x.title)}">📖 ${esc(x.title)}${x.author ? " — " + esc(x.author) : ""} ↗</button>`).join("");
      /* 4.26.1 (#220): אריח ראשון בין הפירושים — ״ספר בספריית אוצריא״ עם הכפתור; בלי אריחים — שורה מתחת לכותרת כמו קודם */
      const sg = $("#out .senses"); if (sg) { sg.insertAdjacentHTML("afterbegin", `<div class="sense bookt" id="bookw"><div class="sbody"><span class="note">ספר בשם הזה יש בספריית אוצריא:</span> <span class="chips">${btns}</span><span class="src">מקור: ספריית אוצריא</span></div></div>`); return; }
      const html = `<div class="row" id="bookw"><b>ספר בספרייה</b><div class="chips">${btns}</div></div>`;
      const at = $("#out .hero"); if (at) at.insertAdjacentHTML("afterend", html);
    } catch (_) {}
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-openlib]"); if (!b) return; call("reader.openBook", { bookId: b.dataset.openlib, index: 0 }); });
  function relMark(r) { setTimeout(() => { if (!cur || cur !== r || mode !== "word" || $("#relw")) return; const a = relWords(r).filter(t => KK.norm(t) !== r.n); if (!a.length) return;
    const html = `<div class="row" id="relw"><b>ערכים קשורים</b><div class="chips">${a.map(t => `<button class="chip" data-go="${esc(t)}">${esc(t)}</button>`).join("")}</div><span class="note">מילים שמוזכרות בפירוש הערך, ומילים שבפירושן מוזכר הערך.</span></div>`;
    /* 4.22.0 (#198): אחרי *כל* הפירושים (המילון והמכלול יחד), לא ביניהם */
    const ss = document.querySelectorAll("#out .senses"), at = ss.length ? ss[ss.length - 1] : $("#libhits"); if (at) at.insertAdjacentHTML("afterend", html); }, 30); }
  function report(r, i) {
    if (!r || (i >= 0 && !r.s[i])) return; const [nk, d, src] = i >= 0 ? r.s[i] : ["", "הוספת פירוש חדש או תיקון לערך", ""];
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="box"><h3>${i < 0 ? "הוספת פירוש או תיקון" : "תיקון או דיווח על הפירוש הזה"} בערך: ${esc(r.title)}</h3><p class="note">${esc(d)}</p>
      <label>סיבה: <select id="rr">${i < 0 ? "<option>הצעת פירוש חדש</option><option>תיקון לפירוש / לניתוח / לשורש</option>" : "<option>תיקון לפירוש הזה דווקא</option>"}<option>ערך או הגדרה לא מילוניים</option><option>הגדרה שגויה או לא מדויקת</option><option>הגדרה כפולה</option><option>תוכן לא ראוי</option><option>אחר</option></select></label>
      <details class="rootfix"${i < 0 ? " open" : ""}><summary>תיקון השורש / הבניין</summary><label>שורש נכון: <input id="rroot" value="${esc(KK.refinal(D.analyze(r.n).root || ""))}"></label> <label>בניין / משקל: <input id="rbin" value="${esc(String(D.analyze(r.n).binyan || "").split(" (")[0])}"></label></details>
      <textarea id="rn" rows="3" placeholder="${i < 0 ? "כתבו כאן את הפירוש או התיקון" : "כתבו כאן את התיקון לפירוש הזה (אין צורך לצטט אותו — הוא מצורף לדיווח), או הערה"}"></textarea>
      <p class="note" id="rm">הדיווח יישלח למפתח התוסף דרך אוצריא, רק לאחר אישור שלך בחלון האישור.</p>
      <div class="pager"><button class="chip" id="rc">סגירה</button><button class="chip pri" id="rs">שליחה</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("#rc").onclick = () => m.remove(); m.onclick = e => { if (e.target === m) m.remove(); };
    m.querySelector("#rs").onclick = async () => {
      const an0 = D.analyze(r.n), nr = m.querySelector("#rroot").value.trim(), nb = m.querySelector("#rbin").value.trim(), fx = [nr && nr !== KK.refinal(an0.root || "") ? `שורש: ${KK.refinal(an0.root || "")} ← ${nr}` : "", nb && nb !== String(an0.binyan || "").split(" (")[0] ? `בניין: ${String(an0.binyan || "").split(" (")[0]} ← ${nb}` : ""].filter(Boolean).join("; ");
      if (fx) { ST.rootFix = { ...(ST.rootFix || {}), [r.n]: { r: KK.unfinal(KK.norm(nr || KK.refinal(an0.root || ""))), b: nb } }; save(); RIX = null; RIXP = null; if (mode === "word" && cur && cur.n === r.n) setTimeout(() => open(cur, false), 1200); }
      const note = [m.querySelector("#rn").value.trim(), fx ? "תיקון " + fx : ""].filter(Boolean).join(" · "), why = m.querySelector("#rr").value;
      const details = `ערך: ${r.title}\n${i < 0 ? "בקשה: " : "הגדרה מס' " + (i + 1) + ": "}${d}${nk ? " [" + nk + "]" : ""}${src ? "\nמקור ההגדרה: " + src : ""}\nסיבה: ${why}${note ? "\nהערה: " + note : ""}\nתוסף: לשון הקודש ${window.KK_VERSION || ""}`;
      const res = await call("feedback.report", { details, reportType: "content" });
      const st = res && res.success ? res.data : null;
      m.querySelector("#rm").textContent = st === "sent" ? "הדיווח נשלח. תודה!" : st === "queued" ? "הדיווח נשמר ויישלח אוטומטית כשיהיה חיבור." : st === "cancelled" ? "השליחה בוטלה." : "לא ניתן לשלוח כרגע.";
      if (st === "sent" || st === "queued") setTimeout(() => m.remove(), 1600);
    };
  }
  /* 4.7.0 — תוספים קשורים מהחנות. הם אינם מקבלים param, ולכן המילה מועתקת ללוח והתוסף נפתח. לא מותקן — דף התוסף בחנות */
  const XPLUG = { gematria: { id: "app.lishkod.gematria", name: "גימטריא מתקדמת", store: "https://otzaria.org/plugins/6acd7405b9775d9e1a5cea82" },
                  parparaot: { id: "com.tzur.tanach-parparaot", name: "פרפראות לתנ״ך", store: "https://otzaria.org/plugins/6a759687995edd3bf893afa4" },
                  /* 4.17.0 (#178): ״אנצ׳ תורנית״ — מקבל {articleId}: פותח את הערך עצמו (אינדקס הכותרות: data/hamichlol-titles.js) */
                  hamichlol: { id: "local.hamichlol.torani", name: "אנצ׳ תורנית", store: "https://otzaria.org/plugins/6b1edbb1496767f325ef04fa", art: true },
                  /* 4.19.0 (#144): ״קורא ZIM״ — אינו מקבל param (נבדק ב-0.7.8), ולכן המילה מועתקת ללוח */
                  zim: { id: "com.otzaria.zim-reader", name: "קורא ZIM", store: "https://otzaria.org/plugins/6a046c40ac3cf8ffe1582035" } };
  /* 4.17.0 (#178): ערכי ״אנצ׳ תורנית״ למילה — לפי הכותרת (בלי הסוגריים), עד 3 */
  const hmNorm = t => String(t || "").replace(/[\u0591-\u05C7]/g, "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/״/g, '"').replace(/׳/g, "'").replace(/[־-]/g, " ").replace(/\s+/g, " ").trim();
  const hmFind = ws => { const T = (HOST && ENG.titles) || window.HAMICHLOL_TITLES, out = [], seen = new Set(); if (!T) return out; ws.forEach(w => (T[hmNorm(w)] || []).forEach(([id, t]) => { if (!seen.has(id)) { seen.add(id); out.push({ id, t: t || hmNorm(w) }); } })); return out.slice(0, 3); };
  const hmChips = (ws, skip) => hmFind(ws).filter(h => !(skip && skip.has(h.id))).map(h => `<button class="chip" data-xplug="hamichlol" data-art="${esc(h.id)}" title="הערך בתוסף ״אנצ׳ תורנית״">📘 ${esc(h.t)} ↗</button>`).join("");
  async function openXPlug(k, w, art) {
    const p = XPLUG[k]; if (!p) return;
    if (!O) { window.open(p.store, "_blank", "noopener"); return; }
    const li = await call("plugin.listInstalled"), arr = Array.isArray(li && li.data) ? li.data : Array.isArray(li) ? li : [];
    const inst = arr.find(x => x && x.pluginId === p.id);
    if (inst && inst.enabled === false) { call("ui.showMessage", { message: "התוסף ״" + p.name + "״ מותקן אבל כבוי. אפשר להפעיל אותו בפאנל התוספים." }); return; }
    if (inst || !arr.length) {
      if (p.art) { const r = await call("plugin.openOther", { pluginId: p.id, param: { articleId: art || "", source: "לשון הקודש" } }); if (r && r.success !== false) return; }
      else {
      if (w) copyText(w);
      const r = await call("plugin.openOther", { pluginId: p.id, param: { word: w || "", source: "לשון הקודש" } });
      if (r && r.success !== false) { if (w) call("ui.showMessage", { message: "המילה \"" + w + "\" הועתקה ללוח — אפשר להדביק אותה ב״" + p.name + "״." }); return; }
      }
    }
    const c = await call("ui.showConfirm", { title: "התוסף ״" + p.name + "״ אינו מותקן", content: "אפשר להתקין אותו מחנות התוספים של אוצריא. לפתוח את דף התוסף בחנות?" });
    if (c && c.success && c.data && c.data.confirmed === true) { const o = await call("app.openUrl", { url: p.store }); if (!o || o.success === false) call("ui.showMessage", { message: "דף התוסף: " + p.store }); }
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-xplug]"); if (b) { e.preventDefault(); e.stopPropagation(); openXPlug(b.dataset.xplug, b.dataset.w, b.dataset.art); } }, true);
  function copyText(t) { const fb = () => { const x = document.createElement("textarea"); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand("copy"); } catch (e2) {} x.remove(); }; try { navigator.clipboard.writeText(t).catch(fb); return; } catch (e) { const x = document.createElement("textarea"); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand("copy"); } catch (e2) {} x.remove(); } }
  /* חיפוש באוצריא: פסוקים ומקורות/מפרשים קשורים, עם קישורים לפתיחה בקורא */
  async function runSearch(q, extra) {
    let res = [];
    try {
      const it = O.call("search.query", { query: q, limit: 14, mode: "exact", options: { "קידומות דקדוקיות": true }, ...extra });
      let it2 = it; if (it2 && typeof it2.then === "function" && !it2[Symbol.asyncIterator]) { const z = await it2; if (z && (z[Symbol.asyncIterator] || (z.data && z.data[Symbol.asyncIterator]))) it2 = z[Symbol.asyncIterator] ? z : z.data; else it2 = z; }
      // ה-chunk הראשון נושא רק ספירות; קוראים עד שמגיעים ל-limit או לסוף הזרם (תיקון 1.1.0)
      const lim = (extra && extra.limit) || 14;
      if (it2 && it2[Symbol.asyncIterator]) { for await (const ch of it2) { res = res.concat((ch && ch.results) || []); if (res.length >= lim) break; } }
      else { const x = it2; res = (x && (x.data && x.data.results || x.data)) || []; }
    } catch (e) { res = []; }
    if (!res.length) { // גיבוי: search.fullText (בלי id; reader.openBook מקבל bookId+type)
      try { const x = await call("search.fullText", { query: q, limit: (extra && extra.limit) || 14 }); if (x && x.success && Array.isArray(x.data)) res = x.data.map(y => ({ ...y, bookId: y.bookId || y.book, reference: y.reference || y.book })); } catch (e) {}
    }
    return Array.isArray(res) ? res : [];
  }
  const dec = t => { let x = String(t || ""); for (let k = 0; k < 2 && /&[#a-z0-9]+;/i.test(x); k++) { const e = document.createElement("textarea"); e.innerHTML = x; x = e.value; } return x; };
  const plain = t => dec(String(t || "").replace(/<[^>]+>/g, ""));
  const snip = (t, n = 220) => esc(plain(t).slice(0, n));
  /* 1.8.0: המילה מודגשת בתוך הפסוק, בלי תלות בניקוד ובטעמים */
  const hlForm = (t, f) => { const h = esc(plain(t)); if (!f) return h; const N = "[\u0591-\u05C7]*", L = [...KK.norm(f).replace(/[^\u05D0-\u05EA]/g, "")];
    if (!L.length) return h; const fin = c => ({ "כ": "[כך]", "מ": "[מם]", "נ": "[נן]", "פ": "[פף]", "צ": "[צץ]" }[c] || c);
    try { return h.replace(new RegExp("([\u05D0-\u05EA]" + N + "){0,3}" + L.map(fin).join(N) + N, "g"), m => `<mark>${m}</mark>`); } catch (e) { return h; } };
  /* 2.4.0: מקור ראשון בספרייה לפי סדר התקופות (כמו באבן שושן) — חיפוש בכל תקופה לפי סדרה; משוער: תלוי בחלוקת הקטגוריות של הספרייה ובכתיב */
  const PERIODS = [["תנ\"ך", ["/תנך"]], ["משנה ותוספתא", ["/משנה", "/תוספתא"]], ["תלמוד", ["/תלמוד בבלי", "/תלמוד ירושלמי"]], ["מדרש", ["/מדרש"]], ["ראשונים", ["/ראשונים"]], ["אחרונים", ["/אחרונים"]]];
  /* 2.5.0: ציטוט עם מילות הקשר לפני ואחרי המילה (מקור ראשון בספרייה) */
  const ctxQuote = (t, f, k = 7) => { const ws = plain(t).replace(/\s+/g, " ").trim().split(" "); if (!ws[0]) return ""; const want = KK.norm(f).replace(/[^\u05D0-\u05EA]/g, "");
    let i = ws.findIndex(w => { const n = KK.norm(w).replace(/[^\u05D0-\u05EA]/g, ""); return n === want || (n.endsWith(want) && n.length - want.length <= 3); }); if (i < 0) i = 0;
    const a = Math.max(0, i - k), b = Math.min(ws.length, i + k + 1); return (a ? "… " : "") + hlForm(ws.slice(a, b).join(" "), f) + (b < ws.length ? " …" : ""); };
  const catOf = x => String(x.categoryPath || x.category || x.path || "");
  async function firstSource(r) {
    const box = $("#first"); if (!box) return; const q = r.title.replace(/[^\u05D0-\u05EA ]/g, "").trim() || r.n;
    box.innerHTML = '<p class="note"><span class="spin"></span>מחפש לפי סדר התקופות…</p>';
    for (const [name, cats] of PERIODS) {
      let hits = name.startsWith("תנ") ? (await runSearch(q, { ...((await tanakhBooks()) ? { books: await tanakhBooks() } : { categories: cats }), limit: 6, order: "catalogue" })).filter(isTanakh) : await runSearch(q, { categories: cats, limit: 6, order: "catalogue" });
      if (!name.startsWith("תנ")) hits = hits.filter(x => !isTanakh(x) && (!catOf(x) || cats.some(c => catOf(x).includes(c.slice(1)))));
      if (hits.length) { const x = hits[0], unv = !name.startsWith("תנ") && !catOf(x);
        box.innerHTML = `<div class="row"><b>מקור ראשון (משוער)</b><span>${esc(name)}: <a href="#" data-open='${esc(JSON.stringify({ id: x.id, bookId: x.bookId, type: x.type, index: x.index, q: r.n }))}'>${esc(plain(x.reference || x.book || ""))}</a></span>${x.text ? `<div class="vq">${ctxQuote(x.text, q)}</div>` : ""}<span class="note">${unv ? "התקופה לא אומתה מול קטגוריית הספר · " : ""}לפי החיפוש בספריית אוצריא בכתיב זה; ייתכן מקור קדום יותר בכתיב אחר.</span></div>`; return; }
    }
    box.innerHTML = `<p class="note">המילה לא נמצאה בספריית אוצריא בכתיב זה.</p>`;
  }
  /* 2.4.0: פסוק שהודבק בלי טעמים — הפסוק המוטעם מן התנ"ך שבספרייה */
  async function verseFromLib(text) {
    const n = KK.norm(text); if (n.split(" ").length < 2) return null;
    try { const bks = await tanakhBooks(); const hits = (await runSearch(n, bks ? { books: bks, limit: 4 } : { categories: ["/תנך"], limit: 4 })).filter(isTanakh);
      for (const x of hits) { const v = plain(x.text); if (!/[\u0591-\u05AF]/.test(v)) continue; const ws = v.split(/\s+/), N = KK.norm(v).split(" ");
        const want = n.split(" "); for (let i = 0; i + want.length <= N.length; i++) if (want.every((w, k) => N[i + k] === w)) return { text: ws.slice(i, i + want.length).join(" "), ref: plain(x.reference || "") }; } } catch (e) {}
    return null;
  }
  async function related(r) {
    const box = $("#rel"); box.innerHTML = '<p class="note"><span class="spin"></span>מחפש באוצריא…</p>';
    const q = r.title.replace(/[^\u05D0-\u05EA ]/g, "").trim() || r.n;
    const bks = await tanakhBooks(), v = (await runSearch(q, bks ? { books: bks, limit: 40, order: "catalogue" } : { categories: ["/תנך"], limit: 40 })).filter(isTanakh).slice(0, 8), o = await runSearch(q, { limit: 30 });
    const key = x => x.id + "#" + x.index, vs = new Set(v.map(key)), others = o.filter(x => !vs.has(key(x))).slice(0, 10);
    const card = x => `<a class="res" href="#" data-open='${esc(JSON.stringify({ id: x.id, bookId: x.bookId, type: x.type, index: x.index, q: r.n }))}'><b>${esc(x.reference || x.book || "")}</b><span>${snip(x.text)}</span></a>`;
    box.innerHTML = (v.length ? `<div class="row"><b>פסוקים (${v.length})</b><div class="results">${v.map(card).join("")}</div></div>` : "") +
      (others.length ? `<div class="row"><b>מקורות ומפרשים (${others.length})</b><div class="results">${others.map(card).join("")}</div></div>` : "") +
      (!v.length && !others.length ? '<p class="hint">לא נמצאו תוצאות, או שהחיפוש אינו זמין כרגע.</p>' : "");
  }
  /* 2.9.1 (0.9.98.1+): שמירת המסך אצל אוצריא — חזרה לאותה מילה/לשונית אחרי פינוי הלשונית, נפילה או הפעלה מחדש */
  let KVT = 0; function keepView() { if (HOST) return; clearTimeout(KVT); KVT = setTimeout(() => call("plugin.setRestoreState", { state: { mode, word: cur ? cur.title : "" } }), 500); }
  /* 4.34.0 (madaei#1149): המארח מציג את הלשוניות, החיפוש, ההגדרות והאודות אצלו */
  const navTell = () => { if (HOST && ENG.onNav) ENG.onNav({ m: mode, w: mode === "word" && cur ? cur.title : "" }); };
  function tabs() { keepView(); if (HOST) setTimeout(navTell, 0);
    $("#out").classList.toggle("entryv", mode === "word" || mode === "root");
    if (mode !== "all") $("#out").classList.remove("wide"); const TM = { pr: "nth", hist: "fav" }; if (mode !== "read") document.body.classList.remove("rd-on"); document.querySelectorAll("#modes button").forEach(b => b.classList.toggle("on", b.dataset.m === (TM[mode] || mode))); }

  /* חיפוש תוך כדי הקלדה */
  function renderSug() {
    const box = $("#sug");
    if (!sugList.length) return box.classList.add("hid");
    box.innerHTML = sugList.map((r, i) => `<div data-i="${i}" class="${i === sugIdx ? "act" : ""}">${esc(r.title)}<small>${esc((r.s[0] || [])[1] || "").slice(0, 50)}</small></div>`).join("");
    box.classList.remove("hid");
  }
  /* 2.1.3: הצעת כתיבה גם מכל המילים שנוספו (מילוג, ויקימילון, האקדמיה) — לא רק מערכי המילון */
  let XW = null;
  function moreSug(v, base) {
    const n = KK.norm(v); if (!n || n.includes(" ") || n.length < 2) return base;
    if (!XW) { const set = new Set(); for (const src of [window.KK_MILOG, window.KK_WIKT]) for (const w of String(src || "").split("|")) if (w && !/[ "'״׳]/.test(w)) set.add(KK.norm(w));
      for (const ln of [].concat(window.KK_FORMS || [])) for (const it of String(ln).split("|")) { const w = it.split("~")[0]; if (w) set.add(KK.norm(w)); } /* צורות התנ"ך (ישגלנה) */ XW = [...set].sort(); }
    const have = new Set(base.filter(Boolean).map(x => x.n)), pre = [];
    let lo = 0, hi = XW.length; while (lo < hi) { const m = (lo + hi) >> 1; if (XW[m] < n) lo = m + 1; else hi = m; }
    for (let i = lo; i < XW.length && XW[i].startsWith(n) && pre.length < 12; i++) if (!have.has(XW[i])) pre.push(XW[i]);
    const starts = base.filter(x => x && x.n.startsWith(n)), rest = base.filter(x => x && !x.n.startsWith(n));
    const out = [...starts]; for (const w of pre) { if (out.length >= 12) break; const r = D.lookup(w); if (r && !have.has(r.n)) { have.add(r.n); out.push(r); } }
    for (const x of rest) { if (out.length >= 12) break; out.push(x); }
    return out.sort((a, b) => (a.n !== n) - (b.n !== n) || a.n.length - b.n.length).slice(0, 12);
  }
  let picked = 0; // אחרי Enter/בחירה לא פותחים מחדש את רשימת ההצעות (תיקון 1.1.0)
  const onType = deb(() => {
    if (Date.now() - picked < 250) return;
    const v = $("#q").value; $("#clr").classList.toggle("hid", !v);
    if (!KK.norm(v)) { sugList = []; renderSug(); if (mode === "word" && !cur) showAll(); if (mode === "root" && RF.q) showRoots(""); return; }
    if (mode === "root") { sugList = []; renderSug(); return showRoots(v); }
    if (mode === "syn") { sugList = []; renderSug(); return showSyn(v); }
    if (mode === "loaz") { sugList = []; renderSug(); return showLoaz(); }
    if (ST.inDefs && (mode === "word" || mode === "all")) { sugList = []; renderSug(); cur = null; return showAll(); } /* 4.15.0 */
    sugList = moreSug(v, D.suggest(v, 12)); sugIdx = -1; renderSug(); if (mode === "word" && !cur && !$("#welc")) showAll();
  }, 60);

  let PVR = null; /* 4.31.0 (#234): המילה שמוצגת בחלונית הצד (קריאה בספר, תצוגה מקדימה) — שם אין ערך פתוח (cur ריק), והכפתורים שבאריח קרסו */
  document.addEventListener("click", e => {
    if (!e.target.closest(".search")) { sugList = []; renderSug(); }
    const t = e.target.closest("[data-go],[data-rconc],[data-root],[data-i],[data-mhg],[data-rep],[data-copy],[data-like],[data-open],[data-unfav],[data-comb],[data-lib],[data-book],[data-delbook],[data-delgram],[data-libopen],[data-libw],[data-syn],[data-gram],[data-ext],[data-ext2],[data-url],[data-m2],[data-srch],[data-lib2],[data-rdk],[data-addw],[data-rel],[data-even],[data-lt],[data-cf],[data-gsec],[data-psk],[data-mhs],#genrep,#oconc,#ofirst,#libchk,#oeven,#favexp,#osearch,#orel,#ftog,[data-letter],#more,#back,#clrh,#modes button,#clr,#indefs,#allback"); if (!t) return;
    if (PVR && t.closest("#rdSide,#wlprev") && ["rep", "copy", "like", "lib"].some(k => t.dataset[k] !== undefined)) { const keep = cur; cur = PVR; queueMicrotask(() => { if (cur === PVR) cur = keep; }); }
    else if (!cur && ["rep", "copy", "like", "lib"].some(k => t.dataset[k] !== undefined)) return;
    if (t.dataset.mhg) openMh(t.dataset.mhg, t.dataset.mhn);
    else if (t.dataset.rdk) openLibTerm("radak", KK.refinal(t.dataset.rdk));
    else if (t.dataset.addw !== undefined) addEntry(t.dataset.addw);
    else if (t.dataset.rep !== undefined) { const k = cur.n + "#" + t.dataset.rep; const _sb = t.closest(".sense") && t.closest(".sense").querySelector(".sbody"); if (_sb) { ST.fbTxt = ST.fbTxt || {}; ST.fbTxt[k] = _sb.textContent.trim().slice(0, 140); } /* 4.24.0 (#209): טקסט הפירוש לסיכום, גם לפירוש שאינו מהמילון */ if (!(ST.dislikes || []).includes(k)) { ST.dislikes = [...(ST.dislikes || []), k]; save(); } report(cur, +t.dataset.rep); }
    else if (t.dataset.copy !== undefined) { const s = cur.s[+t.dataset.copy]; copyText(`${cur.title}: ${s[1]}`); }
    else if (t.dataset.like !== undefined) { const k = cur.n + "#" + t.dataset.like; const _sb = t.closest(".sense") && t.closest(".sense").querySelector(".sbody"); if (_sb) { ST.fbTxt = ST.fbTxt || {}; ST.fbTxt[k] = _sb.textContent.trim().slice(0, 140); } /* 4.24.0 (#209): טקסט הפירוש לסיכום, גם לפירוש שאינו מהמילון */ ST.likes = ST.likes.includes(k) ? ST.likes.filter(x => x !== k) : [...ST.likes, k]; save(); t.classList.toggle("on"); }
    else if (t.dataset.unfav) { ST.likes = ST.likes.filter(x => x !== t.dataset.unfav); save(); showFav(); }
    else if (t.dataset.open) { e.preventDefault(); const o = JSON.parse(t.dataset.open); call("reader.openBook", { id: o.id, bookId: o.bookId, type: o.type, index: o.index, searchQuery: o.q }); }
    else if (t.id === "osearch") call("reader.openSearchTab", { query: cur.title.replace(/[^\u05D0-\u05EA ]/g, ""), autoSearch: true });
    else if (t.id === "orel") related(cur);
    else if (t.id === "oconc") showConc(cur);
    else if (t.id === "ofirst") firstSource(cur);
    else if (t.id === "oeven") openEven();
    else if (t.dataset.ext) openExt(t.dataset.ext);
    else if (t.dataset.url) { const u = t.dataset.url; Promise.resolve(call("app.openUrl", { url: u })).then(r => { if (!r || r.success === false) { copyText(u); call("ui.showMessage", { message: "לא ניתן לפתוח עכשיו — הכתובת הועתקה: " + u }); } }); }
    else if (t.dataset.m2 === "rules") { mode = "rules"; readBook(1); }
    else if (t.dataset.m2 === "taam") showTaam("");
    else if (t.dataset.m2 === "terms") showTerms();
    else if (t.dataset.m2 === "audio") { mode = "audio"; tabs(); window.KKAudio && KKAudio.show($("#out")); }
    else if (t.dataset.ext2) call("app.openUrl", { url: EXT[t.dataset.ext2](t.dataset.w) });
    else if (t.dataset.srch) { e.preventDefault(); call("reader.openSearchTab", { query: t.dataset.srch, autoSearch: true }); }
    else if (t.dataset.lib2) openLibTerm(t.dataset.lib2, D.analyze(t.dataset.w).root ? KK.refinal(D.analyze(t.dataset.w).root) : t.dataset.w);
    else if (t.dataset.even) { copyText(t.dataset.even); call("app.openUrl", { url: "https://milog.co.il/" + encodeURIComponent(t.dataset.even) }); call("ui.showMessage", { message: "נפתח מילוג" }); }
    else if (t.dataset.delgram) { e.preventDefault(); ST.extraGram = (ST.extraGram || []).filter(x => x !== t.dataset.delgram); libGramBooks = null; save(); showBooks(); }
    else if (t.dataset.lt) { e.preventDefault(); openTitle(t.dataset.lt, t.dataset.lq || ""); }
    else if (t.dataset.cf !== undefined) {}
    else if (t.dataset.gsec) readBook(1, t.dataset.gsec);
    else if (t.dataset.psk) { e.preventDefault(); openVerse(t.dataset.psk); }
    else if (t.dataset.mhs) call("plugin.openOther", { pluginId: KK.MH_ID, param: { section: t.dataset.mhs, term: t.dataset.w } }).then(r => { if (!r || !r.success) call("ui.showMessage", { message: "לא ניתן לפתוח את עינים למקרא. ודאו שהתוסף מותקן ומופעל." }); });
    else if (t.id === "genrep") genReport();
    else if (t.dataset.lib) { if (cur) openLib(t.dataset.lib); }
    else if (t.dataset.book) readBook(t.dataset.book);
    else if (t.dataset.gram) readBook(1, t.dataset.gram);
    else if (t.dataset.libopen) openLibTerm(t.dataset.libopen, ""); else if (t.dataset.libw) openLibTerm(t.dataset.libw, t.dataset.w);
    else if (t.dataset.delbook) { const id = +t.dataset.delbook; ST.books = (ST.books || []).filter(b => b.id !== id); call("storage.set", { key: "book:" + id, value: null }); save(); syncLibrary(); showBooks(); }
    else if (t.id === "ftog") { fOpen = !fOpen; showAll(null, true); }
    else if (t.dataset.letter) { showAll(t.dataset.letter); }
    else if (t.id === "more") { allShown += PAGE; showAll(null, true); }
    else if (t.dataset.go) { if (!t.closest(".selrow")) clearSel(); $("#sug").classList.add("hid"); lookup(t.dataset.go); }
    else if (t.dataset.rconc) { const rt = KK.unfinal(KK.norm(t.dataset.rconc)); showConc({ n: rt, title: KK.refinal(rt), form: { root: rt }, s: [], l: [] }, true); }
    else if (t.dataset.root) showRoot(t.dataset.root);
    else if (t.dataset.i) { clearSel(); const r = sugList[+t.dataset.i]; if (!r) return; /* 2.7.2: #50 */ picked = Date.now(); $("#q").value = r.title; sugList = []; renderSug(); open(r); }
    else if (t.id === "allback") { $("#q").value = ""; showAll(); }
    else if (t.id === "back") { const n = stack.pop(); if (n) open(D.get(n), false); }
    else if (t.id === "favexp") exportFav();
    else if (t.dataset.comb) showCombined(selWords, selCtx.raw);
    else if (t.id === "clrh") { ST.hist = []; save(); showHist(); }
    else if (t.id === "indefs") { ST.inDefs = !ST.inDefs; save(); t.setAttribute("aria-pressed", ST.inDefs ? "true" : "false"); if (KK.norm($("#q").value || "")) { cur = null; showAll(); } $("#q").focus(); }
    else if (t.id === "clr") { if (mode === "root") showRoots(""); $("#q").value = ""; sugList = []; renderSug(); $("#clr").classList.add("hid"); $("#q").focus(); }
    else if (t.dataset.syn) { $("#q").value = t.dataset.syn; showSyn(t.dataset.syn); } else if (t.closest("#modes")) { mode = t.dataset.m; tabs(); if (mode === "word" || mode === "all") { mode = "word"; showAll(); } else if (mode === "read") { if (window.KLIReader) KLIReader.show(); } else if (mode === "nth") showAnalyze(""); else if (mode === "about") showAbout(); else if (mode === "hist") showHist(); else if (mode === "fav") showFav(); else if (mode === "set") showSet(); else if (mode === "books") showBooks(); else if (mode === "rules") readBook(1); else if (mode === "pr") showPractice(); else if (mode === "loaz") showLoaz(); else if (mode === "syn") showSyn(cur ? cur.title : $("#q").value); else if (mode === "root") showRoots(KK.norm($("#q").value)); }
  });
  $("#q").addEventListener("input", onType);
  $("#q").addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sugIdx = (sugIdx + (e.key === "ArrowDown" ? 1 : -1) + sugList.length) % (sugList.length || 1); renderSug(); }
    else if (e.key === "Enter") { picked = Date.now(); clearSel(); const r = sugList[sugIdx] || null; sugList = []; renderSug(); if (r) { $("#q").value = r.title; open(r); } else if (mode === "root") { const q = KK.unfinal(KK.norm($("#q").value)); (RIX && RIX.has(q)) || !RMETA ? showRoot(q) : showRoots(q); } else if (mode === "nth") showAnalyze($("#q").value); else lookup($("#q").value); }
    else if (e.key === "Escape") { sugList = []; renderSug(); }
  });

  function applyFs() { document.documentElement.style.fontSize = (ST.fs || 100) + "%"; document.body.classList.toggle("compact", !!ST.compact); document.body.classList.toggle("listview", !!ST.listView); hdr(); }
  /* גובה הכותרת הצמודה — כדי שתוכן העניינים וסרגל הספר ייצמדו מתחתיה */
  function hdr() { const h = document.querySelector("header"); if (h) document.documentElement.style.setProperty("--hdr", h.offsetHeight + "px"); }
  window.addEventListener("resize", hdr);
  const LINKS = { gh: "https://github.com/Hadabadra/KLI-MULON/releases/latest", store: "https://otzaria.org/plugins/6ade7923afc55cf35f057cf1" };
  function exportFav() {
    const items = ST.likes.map(k => { const [n, i] = k.split("#"), r = D.get(n); return r && r.s[+i] ? `<h3>${esc(r.title)}</h3><p>${esc(r.s[+i][1])}</p>` : ""; }).join("");
    const html = `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="UTF-8"><title>מועדפים — מילון כליקודש</title></head><body style="font-family:David,serif;max-width:50em;margin:2em auto"><h1>מועדפים — מילון כליקודש</h1>${items}<hr><p>הורדת התוסף: <a href="${LINKS.gh}">GitHub</a> · <a href="${LINKS.store}">חנות התוספים של אוצריא</a></p></body></html>`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + html], { type: "text/html;charset=utf-8" })); a.download = "milon-favorites.html"; document.body.appendChild(a); a.click(); a.remove();
    copyText(`${LINKS.gh}\n${LINKS.store}`);
  }
  /* 2.0: [[פסוק|בראשית א ג]] או [[פסוק|בראשית א ג|מילה]] — פתיחת הפסוק באוצריא. עם מילה: חיפוש המילה בספר ובחירת המופע שההפניה שלו היא הפסוק; בלי מילה — נפתח הספר וההפניה מועתקת */
  const refNorm = t => plain(t).replace(/[׳״'"]/g, "").replace(/^ספר /, "").replace(/[,:.()\-–]/g, " ").replace(/(^| )(פרק|פסוק)(?= )/g, " ").replace(/\s+/g, " ").trim();
  async function verseQuote(el) {
    try { const [ref, word] = el.dataset.vq.split("|"), r0 = refNorm(ref);
      const bk = [...TNK].sort((a, b) => b.length - a.length).find(t => r0 === t || r0.startsWith(t + " ")); if (!bk) return;
      const b = await findLibBook(bk) || (bk === "תהלים" ? await findLibBook("תהילים") : null); if (!b) return; const cv = r0.slice(bk.length).trim();
      let hits = await runSearch(word, { books: [{ bookId: b.bookId, type: b.type }], limit: 5000, order: "catalogue" }); if (!hits || !hits.length) hits = await runSearch(word, { limit: 5000, order: "catalogue" }) || [];
      const tail = z => z.split(" ").slice(-2).join(" "), h = hits.find(x => { const z = refNorm(x.reference || ""); return z === r0 || z.endsWith(" " + cv) || (z.includes(bk) && tail(z) === tail(r0)); }); if (!h || !el.isConnected) return;
      const ws = String(h.text || "").replace(/<[^>]+>/g, "").split(/\s+/), i = ws.findIndex(x => KK.norm(x).replace(/[^א-ת]/g, "").endsWith(KK.refinal(word))), a = Math.max(0, i - 6), z = i < 0 ? 14 : i + 7;
      el.innerHTML = `«${a ? "… " : ""}${hlForm(ws.slice(a, z).join(" "), word)}${z < ws.length ? " …" : ""}» (${esc(ref)})`; } catch (e) {}
  }
  async function openVerse(spec) {
    const [ref, word] = String(spec || "").split("|").map(x => x.trim()), r0 = refNorm(ref);
    const bk = [...TNK].sort((a, b) => b.length - a.length).find(t => r0 === t || r0.startsWith(t + " ")) || (r0.startsWith("ישעיה ") ? "ישעיהו" : r0.startsWith("ירמיה ") ? "ירמיהו" : "");
    const b = bk && (await findLibBook(bk) || (bk === "תהלים" ? await findLibBook("תהילים") : null));
    if (!b) return call("ui.showMessage", { message: `הספר של "${ref}" לא נמצא בספרייה` });
    const cv = r0.slice(bk.length).trim();
    /* #160 — גם בצורה עם אותיות השימוש (״המפשעה״ למילה ״מפשעה״), ואם לא נמצא — פתיחה בפרק עצמו */
    if (word) for (const w of [word, ...["ה", "ו", "וה", "ב", "ל", "מ", "כ", "ש", "וב", "ול"].map(p => p + word)]) {
      const hits = await runSearch(w, { books: [{ bookId: b.bookId, type: b.type }], limit: 5000, order: "catalogue" });
      const h = hits.find(x => { const z = refNorm(x.reference || ""); return z === r0 || z.endsWith(" " + cv) && z.includes(bk); });
      if (h) return call("reader.openBook", { id: h.id, bookId: h.bookId, type: h.type, index: h.index, searchQuery: w }); }
    const ch = cv.split(/[\s,:]+/)[0];
    if (ch) { const r2 = await call("reader.openBookAtRef", { bookId: b.bookId, ref: "פרק " + ch, index: 0 }); if (r2 && r2.success !== false) { copyText(ref); return call("ui.showMessage", { message: `נפתח ${bk} פרק ${ch}; ההפניה "${ref}" הועתקה` }); } }
    copyText(ref); await call("reader.openBook", { bookId: b.bookId, type: b.type, ref, reference: ref });
    call("ui.showMessage", { message: `נפתח ספר ${bk}; ההפניה "${ref}" הועתקה` });
  }
  /* 2.0: מפתח מונחים — מכותרות הסעיפים ומההדגשות שבספר הדקדוק, בסדר אלפביתי; כל מונח מקשר לסעיף */
  function termIndex() {
    const m = new Map(), put = (t, sec) => { t = t.replace(/[.,;:]+$/, "").trim(); if (t.length < 2 || t.split(" ").length > 5 || /\d|^(הרחבה|דוגמה|מקור|בקצרה|הערה)$/.test(t)) return; const a = m.get(t) || m.set(t, []).get(t); if (!a.includes(sec)) a.push(sec); };
    for (const x of gsecs()) { if (x.lv < 2) continue; put(x.title.replace(/^כלל( [א-ת]['׳]?)?:\s*/, "").replace(/\s*\([^)]*\)\s*$/, ""), x.title);
      for (const l of x.lines) for (const b of l.matchAll(/\*\*([^*]+)\*\*/g)) put(b[1], x.title); }
    return [...m].sort((a, b) => a[0].replace(/[^א-ת ]/g, "").localeCompare(b[0].replace(/[^א-ת ]/g, ""), "he"));
  }
  function showTerms() {
    mode = "rules"; tabs(); $("#out").classList.add("wide"); const ti = termIndex(), g = {};
    for (const [t, secs] of ti) { const k = (t.replace(/[^א-ת]/g, "")[0] || "#"); (g[k] = g[k] || []).push([t, secs]); }
    $("#out").innerHTML = `<div class="chead"><h2>מפתח מונחים</h2><button class="chip" data-m2="rules">← לספר</button><button class="chip" id="tidl">⬇ טקסט</button></div><p class="note">${ti.length} מונחים מכותרות הסעיפים ומן ההדגשות בספר "${esc(BUILTIN.title)}". לחיצה פותחת את הסעיף.</p><input id="tiq" type="search" placeholder="סינון מונחים…">` +
      Object.entries(g).map(([k, l]) => `<div class="row ti"><b>${esc(k)}</b><div class="chips">${l.map(([t, secs]) => `<span class="tie"><button class="chip" data-gsec="${esc(secs[0])}" title="${esc(secs.join(" · "))}">${esc(t)}</button>${secs.slice(1, 4).map((x, i) => `<a href="#" class="blink" data-gsec="${esc(x)}" title="${esc(x)}">${i + 2}</a>`).join("")}</span>`).join("")}</div></div>`).join("");
    $("#tiq").oninput = e => { const v = e.target.value.trim(); document.querySelectorAll(".tie").forEach(x => x.classList.toggle("hid", !!v && !x.textContent.includes(v))); };
    $("#tidl").onclick = () => { const txt = [`מפתח מונחים — ${BUILTIN.title}`, "", ...ti.map(([t, secs]) => `${t} — ${secs.join("; ")}`), "", "———", `מתוך התוסף "לשון הקודש" לאוצריא. הורדת התוסף: GitHub ${LINKS.gh} · חנות התוספים של אוצריא ${LINKS.store}`].join("\n");
      const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob(["\ufeff" + txt], { type: "text/plain;charset=utf-8" })); el.download = "מפתח מונחים.txt"; document.body.appendChild(el); el.click(); el.remove(); call("ui.showMessage", { message: "מפתח המונחים הורד כקובץ טקסט" }); };
  }
  /* 2.0: תרגול (רשות, כבוי כברירת מחדל) — זיהוי שורש ובניין. רק פעלים שלמים בעבר נסתר, שהניקוד שלהם (מהמילון) תואם בדיוק את תבנית הבניין — והשורש נלקח מהתבנית עצמה */
  const PR_BIN = ["קל", "נפעל", "פיעל", "הפעיל", "הופעל", "התפעל"], PL = "([א-ת])", PD = "\u05BC?";
  const PR_PAT = [["קל", "^" + PL + PD + "\u05B8" + PL + "\u05B7" + PL + "$"], ["נפעל", "^נ\u05B4" + PL + "\u05B0" + PL + "\u05B8" + PL + "$"], ["פיעל", "^" + PL + PD + "\u05B4" + PL + "\u05BC\u05B5" + PL + "$"],
    ["הפעיל", "^ה\u05B4" + PL + "\u05B0" + PL + "\u05B4י" + PL + "$"], ["הופעל", "^ה\u05BB" + PL + "\u05B0" + PL + "\u05B7" + PL + "$"], ["התפעל", "^ה\u05B4ת\u05B0" + PL + PD + "\u05B7" + PL + "\u05BC\u05B5" + PL + "$"]].map(([b, re]) => [b, new RegExp(re)]);
  const prRand = a => a[Math.floor(Math.random() * a.length)], prShuf = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  function prItem() {
    for (let k = 0; k < 3000; k++) { const r = D.get(prRand(D.keys)); if (!r || /[^א-ת]/.test(r.n) || r.n.length < 3) continue;
      for (const sn of r.s) { if (sn[2] !== "מילון עברי") continue; const v = String(sn[0] || "").normalize("NFC").replace(/[\u0591-\u05AF\u05BD\u05C1\u05C2]/g, "");
        for (const [bin, re] of PR_PAT) { const m = re.exec(v); if (m && !/[אהחעריו]/.test(m[1] + m[2] + m[3]) && m[2] !== m[3]) return { r, root: KK.refinal(m[1] + m[2] + m[3]), bin }; } } }
    return null;
  }
  function prTab() { let b = document.querySelector('#modes [data-m="pr"]'); if (!b) { b = document.createElement("button"); b.dataset.m = "pr"; b.textContent = "תרגול"; $("#modes").insertBefore(b, document.querySelector('#modes [data-m="hist"]')); } b.classList.add("hid"); /* 4.27.0 (#222): התרגול עבר ללשונית ״כלים״ כתת־לשונית */ }
  function showPractice() {
    mode = "pr"; tabs(); if (window.KKB && KKB.pr()) return; /* 2.0: כרטיסיות שינון / תרגול ניקוד — js/ideas-b.js */ const it = prItem(), sc = ST.prScore || { ok: 0, n: 0 };
    if (!it) { $("#out").innerHTML = '<p class="hint">לא נמצאה מילה לתרגול. נסו שוב.</p>'; return; }
    const isRoot = Math.random() < 0.6 && KK.norm(it.r.title) !== it.root, right = isRoot ? it.root : it.bin;
    const pool = isRoot ? [...new Set(Array.from({ length: 12 }, () => (prItem() || {}).root).filter(x => x && x !== right))].slice(0, 3) : prShuf(PR_BIN.filter(x => x !== right)).slice(0, 3);
    const opts = prShuf([right, ...pool]);
    $("#out").innerHTML = `<h2>תרגול</h2>${window.KKB ? KKB.prBar("root") : ""}<p class="note">רשות. המילים — פעלים שלמים בעבר, שהניקוד שלהם במילון תואם את תבנית הבניין; השורש נלקח מהתבנית.</p>
      <section class="card pr"><p class="prw">${esc(it.r.title)}</p><p>${isRoot ? "מהו השורש?" : "באיזה בניין?"}</p><div class="chips" id="pra">${opts.map(o => `<button class="chip" data-pa="${esc(o)}">${esc(o)}</button>`).join("")}</div><div id="prr"></div></section>
      <p class="note" id="prs">ציון: ${sc.ok} מתוך ${sc.n} <a href="#" id="prz">איפוס</a></p>`;
    $("#pra").onclick = e => { const b = e.target.closest("[data-pa]"); if (!b || $("#pra").dataset.done) return; $("#pra").dataset.done = 1; const ok = b.dataset.pa === right;
      ST.prScore = { ok: sc.ok + (ok ? 1 : 0), n: sc.n + 1 }; save();
      $("#pra").querySelectorAll("button").forEach(x => { x.disabled = true; x.classList.toggle("pri", x.dataset.pa === right); x.classList.toggle("bad", x === b && !ok); });
      $("#prr").innerHTML = `<p>${ok ? "✓ נכון" : "✗ התשובה: " + esc(right)} · שורש ${esc(it.root)} · ${esc(it.bin)}</p><div class="chips"><button class="chip pri" id="prn">שאלה הבאה ←</button><button class="chip" data-go="${esc(it.r.title)}">פתיחת הערך</button></div>`;
      $("#prs").firstChild.textContent = `ציון: ${ST.prScore.ok} מתוך ${ST.prScore.n} `; $("#prn").onclick = showPractice; };
    $("#prz").onclick = e => { e.preventDefault(); ST.prScore = { ok: 0, n: 0 }; save(); showPractice(); };
  }
  /* 2.0: סעיפי ספר הדקדוק לפי מילות מפתח בכותרת (הספר משתנה — לכן חיפוש לפי מילים ולא לפי מספר סעיף) */
  let GSECS = null; const gsecs = () => GSECS || (GSECS = parseBook(BUILTIN.text));
  const secFor = keys => { for (const k of keys || []) { const x = gsecs().find(y => y.title.includes(k)); if (x) return x.title; } return ""; };
  const tagHtml = tags => tags.map(g => { const st = secFor(g.sec), lb = esc(g.t) + (g.q && !/\?/.test(g.t) ? "?" : ""); return st ? `<button class="chip tg${g.q ? " q" : ""}" data-gsec="${esc(st)}" title="${esc(st)}">${lb}</button>` : `<span class="chip tg${g.q ? " q" : ""}">${lb}</span>`; }).join("");
  const hasTaam = t => /[\u0591-\u05AE]/.test(t || ""), hasNikud = t => /[\u05B0-\u05BC\u05C7]/.test(t || "");
  /* 2.0: מפת פסוק לפי הטעמים + ניתוח הניקוד לכל מילה */
  function showTaam(text) {
    mode = "word"; tabs(); cur = null; $("#out").classList.add("wide");
    const t = String(text || "").trim(), r = t ? KK.taamMap(t) : { error: "empty" };
    /* חלק שנחתם באותו מפסיק כמו האב הוא "המשך" — בלי שם טעם חוזר */
    const node = (n, pe) => { const words = r.units.slice(n.from, n.to + 1).map(u => esc(u.text)).join(" ");
      return `<div class="tnode lv${Math.min(n.end.lv, 4)}"><div class="thead"><span class="tw">${words}</span>${n.end === pe ? "" : `<small>${esc(n.end.name || "")}</small>`}</div>${n.kids ? `<div class="tkids">${n.kids.map(k => node(k, n.end)).join("")}</div>` : ""}</div>`; };
    const msg = { notaam: "בטקסט אין טעמי מקרא. בחרו פסוק מוטעם מספר התנ\"ך.", emet: "זהו פסוק בטעמי אמ\"ת (תהלים, משלי, איוב) — המפה תומכת כרגע רק בטעמי כ\"א ספרים.", empty: "הדביקו פסוק מנוקד ומוטעם." }[r.error];
    const ws = t.replace(/[\u05C3:]\s*$/, "").split(/\s+/).filter(w => w && !/^[|\u05C0]$/.test(w));
    $("#out").innerHTML = `<h2>מפת הפסוק לפי הטעמים</h2><p class="note">חלוקה דיכוטומית לפי דרגות המפסיקים: סילוק ואתנחתא, ואחריהם סגולתא, זקף וטפחא, רביע, זרקא, פשטא ותביר, ולבסוף גרש, פזר, קרני פרה ותלישא גדולה. בכל חלק — המפסיק שחותם אותו. טעמי כ"א ספרים בלבד.</p>` +
      (msg ? `<p class="hint">${msg}</p>` : `<div class="tmap">${node(r.tree, null)}</div>`) + IA("qk", t) +
      (hasNikud(t) ? `<h3>ניתוח הניקוד והטעמים</h3><p class="note">נגזר מהסימנים עצמם. "?" — מקרה מסופק או שנחלקו בו. לחיצה על תגית פותחת את הכלל בספר הדקדוק.</p><div class="senses">${ws.map((w, i) => { const tg = KK.nikudAnalyze(w, i === ws.length - 1); return `<div class="sense"><b class="nw">${esc(w)}</b><div class="chips">${tagHtml(tg) || '<small class="note">—</small>'}</div></div>`; }).join("")}</div>` : "") +
      `<div class="row"><textarea id="tmq" rows="2" placeholder="הדביקו פסוק מנוקד ומוטעם…">${esc(t)}</textarea><button class="chip pri" id="tmgo"><i class=oi data-i=music></i> הצג מפה</button></div>`;
    $("#tmgo").onclick = () => showTaam($("#tmq").value);
  }
  /* 2.0: "הכלל במשפט" — לכל מילה בדף המשולב, סעיפי הספר לפי הניתוח (בניין, גזרה, אותיות השימוש) */
  const BIN = ["התפעל", "הופעל", "הפעיל", "נפעל", "פיעל", "פועל"], GZ = { 'ל"ה': 'נחי ל"ה', 'פ"נ': 'חסרי פ"נ', 'ע"ו': 'נחי ע"ו', 'ע"ע': "כפולים", 'פ"י': 'פ"י ופ"ו' };
  const PARTICLES = new Set("את אשר על אל כי לא כל מן עם גם אך רק הנה אם או כן עד בין אין יש זה זאת אלה הוא היא הם הן אני אתה".split(" "));
  function ruleTags(word, an, t) {
    const out = [], b = String((an && an.binyan) || ""), w = String(word || "").normalize("NFC"), M = "[\\u0591-\\u05C7]*";
    const hey = new RegExp("^(ו" + M + ")?ה\\u05B7" + M + "[א-ת][\\u0591-\\u05BB\\u05BD\\u05C1\\u05C2\\u05C7]*\\u05BC").test(w);
    if (new RegExp("^ו\\u05B7" + M + "[יתנ][\\u0591-\\u05BB\\u05BD\\u05C1\\u05C2\\u05C7]*\\u05BC|^ו\\u05B8" + M + "א").test(w)) out.push({ t: "ו' ההיפוך", sec: ["ו' ההיפוך"] });
    else if (/^ו/.test(w) && t && t.length > 2 && D.find(t.slice(1))) out.push({ t: "ו' החיבור", sec: ["ו' החיבור"] });
    if (hey) out.push({ t: "ה' הידיעה", sec: ["ה' הידיעה"] });
    /* בניין וגזרה — מהזיהוי האוטומטי (משוער, מסומן ?); לא למילות יחס ולא לשם עם ה' הידיעה */
    const base = t && /^ו/.test(t) && D.find(t.slice(1)) ? t.slice(1) : t;
    if (an && an.ok && an.src === "rd" && !hey && base && base.length > 2 && !PARTICLES.has(base) && D.find(t)) {
      const nm = BIN.find(x => b.includes(x)) || (/^קל/.test(b) ? "קל" : "");
      if (nm && !b.includes(" / ") && !b.includes(" או ")) out.push({ t: "בניין " + nm, sec: nm === "קל" ? ["טבלת נטייה מלאה: בניין קל", "הבניינים"] : ["הבניינים"], q: true });
      const g = (/\(([^)]+)\)/.exec(b) || [])[1]; if (GZ[g]) out.push({ t: "גזרת " + g, sec: [GZ[g], "הגזרות"], q: true });
    }
    return out;
  }
  /* דף משולב: כשבבחירה כמה מילים — הסבר קצר לכל מילה בדף אחד (דיווח משתמש 26.10.2026) */
  function rabbis(raw) { /* 2.7.0: "ר' יהודה" — זיהוי שם לפי ההקשר (משוער) */
    const t = KK.norm(String(raw).replace(/[\u05BE]/g, " ")), out = [], re = /(?:^| )ו?(ר'|ר"?|רבי|רב|רבן) ([א-ת]{2,})(?: (בן|בר|ב"ר) ([א-ת]{2,}))?/g; let m;
    while ((m = re.exec(t))) { const nm = m[2], full = m[3] ? `${nm} ${m[3]} ${m[4]}` : nm; for (const p of ["רבי", "רב", "רבן"]) { const c = `${p} ${full}`, c2 = `${p} ${nm}`; if (isName(c) || D.map.has(c)) { out.push(c); break; } if (isName(c2) || D.map.has(c2)) { out.push(c2); break; } } }
    return [...new Set(out)]; }
  function showCombined(words, raw) {
    mode = "word"; tabs(); cur = null; const ctx = { raw: raw || "", words };
    const rw = String(raw || "").replace(/[\u05C3:]\s*$/, "").split(/\s+/).filter(Boolean), rawOf = t => rw.find(x => KK.norm(x).split(" ").includes(t)) || ""; /* 2.0: המילה המנוקדת מתוך הבחירה */
    const rules = t => { const x = rawOf(t), tg = [...ruleTags(x, D.analyze(t), t), ...(hasNikud(x) ? KK.nikudAnalyze(x, x === rw[rw.length - 1]) : [])]; return tg.length ? `<div class="chips rules">${tagHtml(tg)}</div>` : ""; };
    const rows = words.map(t => { const r = D.find(t); if (!r) return `<div class="sense"><b>${esc(t)}</b><div class="sbody note"><i class=oi data-i=warn></i> לא זוהתה — אין ערך במילון (בדקו כתיב או ניקוד)</div>${rules(t)}</div>`;
      const rk = KK.rank(r, ctx), pick = (rk.confident ? rk.best : rk.items.filter(x => x.kind !== "acr")).slice(0, 2);
      return `<div class="sense${r.n.includes(" ") ? " best" : ""}"><button class="chip pri" data-go="${esc(r.title)}">${r.n.includes(" ") ? "ביטוי: " : ""}${esc(r.title)}</button><div class="sbody">${(() => { const a = D.analyze(r.n); return a && a.root ? `<small class="note">שורש ${esc(KK.refinal(a.root))}${a.binyan ? " · " + esc(String(a.binyan).split(" (")[0]) : ""}${a.ok ? "" : " (משוער)"}</small><br>` : ""; })()}${pick.map(x => esc(r.s[x.i][1])).join("<br>")}</div>${rules(t)}</div>`; }).join("");
    const phr = words.map(t => D.find(t)).filter(r => r && r.n.includes(" ")), nmz = rabbis(raw || words.join(" "));
    const top = phr.length || nmz.length ? `<section class="card best"><h3>ערך מדויק לבחירה</h3><div class="chips">${phr.map(r => `<button class="chip pri" data-go="${esc(r.title)}">${esc(r.title)}</button>`).join("")}${nmz.map(n => `<button class="chip pri" data-go="${esc(n)}" title="זיהוי לפי ההקשר — משוער">${esc(n)} <small>(שם, משוער)</small></button>`).join("")}</div></section>` : "";
    $("#out").innerHTML = top + `<h2>${esc(KK.norm(raw || words.join(" ")))}</h2><p class="note">ניתוח המשפט: לכל מילה — שורש ובניין (זיהוי אוטומטי, משוער) ופירוש; מילה שלא זוהתה מסומנת <i class=oi data-i=warn></i>. לחיצה על מילה פותחת את הערך המלא. התגיות — הכלל במשפט: לחיצה פותחת את הסעיף בספר הדקדוק.</p>${IA("qk", raw)}${hasTaam(raw) ? `<p><button class="chip pri" id="taambtn"><i class=oi data-i=music></i> מפת הפסוק לפי הטעמים</button></p>` : ""}<div class="senses">${rows}</div>${window.KKB ? KKB.aram(words, raw) : ""}`;
    if ($("#taambtn")) $("#taambtn").onclick = () => showTaam(raw);
  }

  /* 2.2.0: לשונית "ניתוח" — לכל מילה: ניקוד (מהטקסט, מהנקדן, או מהתנ"ך/המילון כשחסר), שורש, בניין, פירוש קצר, כללי הדקדוק, כללי הניקוד והטעם; ובפסוק מוטעם — מפת הטעמים. ייצוא לקובץ טקסט */
  const NIK = /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/, TAM = /[\u0591-\u05AF]/g;
  const taamOf = w => [...new Set((String(w).match(TAM) || []).map(c => (KK.TA[c] || [])[1] || KK.TA_CONJ[c]).filter(Boolean))];
  let NTH = null;
  async function showAnalyze(text) {
    text = String(text || "").trim(); mode = "nth"; tabs(); cur = null; $("#out").classList.add("wide");
    const box = `<section class="card nth"><textarea id="nthq" rows="3" placeholder="כתבו או הדביקו משפט, פסוק או קטע. בלי ניקוד — הניקוד יושלם מהנקדן או מהתנ\"ך והמילון…">${esc(text)}</textarea><div class="chips"><button class="chip pri" id="nthgo"><i class=oi data-i=search></i> נתח</button><button class="chip" id="nthnik" title="ניקוד מהיר בלי ניתוח — אפשר לתקן במקום ולהעתיק">ניקוד בלבד</button>${text ? `<details class="expm"><summary class="chip">⬇ ייצוא הניתוח</summary><div class="expl"><button class="chip" data-nx="doc">Word (.doc)</button><button class="chip" data-nx="html">דף אינטרנט (.html)</button><button class="chip" data-nx="pdf">PDF / הדפסה</button><button class="chip" data-nx="txt">טקסט (.txt)</button></div></details><button class="chip" id="nthclr">ניקוי</button>` : ""}</div></section>`;
    const wire = () => { $("#nthgo").onclick = () => showAnalyze($("#nthq").value); $("#nthnik").onclick = () => nikudOnly($("#nthq").value); if ($("#nthclr")) $("#nthclr").onclick = () => showAnalyze(""); document.querySelectorAll("[data-nx]").forEach(b => b.onclick = () => exportAnalyze(b.dataset.nx)); document.querySelectorAll("[data-nfb]").forEach(b => b.onclick = () => nthFb(b));
      $("#nthq").onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) showAnalyze($("#nthq").value); }; };
    if (!text) { NTH = null; $("#out").innerHTML = `<h2>ניתוח משפט</h2><p class="note">לכל מילה: הניקוד, השורש והבניין (זיהוי אוטומטי, משוער), פירוש קצר, וכללי הדקדוק, הניקוד והטעמים שבה. כשאין ניקוד בטקסט — הוא מושלם מהנקדן המקומי, ואם אינו מותקן — מצורת המילה בתנ"ך או מהמילון. טעמים אי אפשר להשלים: הם מנותחים כשהם בטקסט (העתקה מספר תנ"ך מוטעם באוצריא). Ctrl+Enter — ניתוח.</p>` + box + nthHistHtml(); nthHistWire(); return wire(); }
    ST.nthHist = [text, ...(ST.nthHist || []).filter(x => x !== text)].slice(0, 40); saveNow(); /* 2.4.1: היסטוריית ניתוחים */
    $("#out").innerHTML = `<h2>ניתוח משפט</h2>` + box + `<p class="note"><span class="spin"></span>מנתח…</p>`; wire();
    let voc = text, vsrc = "טקסט", vref = "";
    if (!/[\u0591-\u05AF]/.test(text)) { const vl = await verseFromLib(text); if (vl) { voc = vl.text; vsrc = "התנ\"ך שבספרייה"; vref = vl.ref; } } if (!NIK.test(voc)) { const v = await KKNakdan.voc(text, ST.nakdan !== false); if (v !== text && NIK.test(v)) { voc = v; vsrc = "נקדן"; } }
    const raws = voc.replace(/[\u05C3:]\s*$/, "").split(/\s+/).filter(w => w && !/^[|\u05C0]$/.test(w)).slice(0, 60);
    const rows = raws.map((raw, k) => { const n = KK.norm(raw), parts = n.split(" ").filter(Boolean), t = parts[parts.length - 1] || n;
      const r = D.find(t), an = D.analyze(t); let nk = NIK.test(raw) ? raw.replace(TAM, "") : "", ns = nk ? vsrc : "";
      if (!nk) { const tf = D.lex && D.lex.tnkGet(t); if (tf && tf.v) { nk = tf.v; ns = "צורת המילה בתנ\"ך"; } else if (r && r.n === t && r.s[0] && r.s[0][0]) { nk = r.s[0][0]; ns = "המילון"; } }
      const rk = r ? KK.rank(r, { raw: text, words: raws.map(KK.norm) }) : null, pool = rk ? (rk.confident ? rk.best : rk.items.filter(x => x.kind !== "acr")) : [], best = pool.find(x => !/התוסף|המכלול|ויקי/.test(r.s[x.i][2] || "")) || pool.find(x => !/התוסף/.test(r.s[x.i][2] || "")) || pool[0];
      const tags = [...ruleTags(NIK.test(raw) ? raw : (nk || raw), an, t), ...(nk ? KK.nikudAnalyze(nk, k === raws.length - 1) : [])];
      let def = best && r ? r.s[best.i][1] : ""; if ((!best || /התוסף|המכלול|ויקי/.test(r.s[best.i][2] || "")) && an.root) { const rr = D.get(an.root) || D.find(KK.refinal(an.root)); const sn = rr && rr.s.find(x => !/התוסף|המכלול|ויקי/.test(x[2] || "")); if (sn) def = `מן ${rr.title}: ${sn[1]}`; }
      return { raw, n: t, r, an, nk, ns, def, tags, taam: taamOf(raw) }; });
    NTH = { text, voc, vsrc, rows, vref };
    const sum = {}; for (const x of rows) for (const g of x.tags) sum[g.t] = (sum[g.t] || 0) + 1;
    const tm = /[\u0591-\u05AF]/.test(voc) ? KK.taamMap(voc) : null;
    const tnode = (nd, pe, r) => `<div class="tnode lv${Math.min(nd.end.lv, 4)}"><div class="thead"><span class="tw">${r.units.slice(nd.from, nd.to + 1).map(u => esc(u.text)).join(" ")}</span>${nd.end === pe ? "" : `<small>${esc(nd.end.name || "")}</small>`}</div>${nd.kids ? `<div class="tkids">${nd.kids.map(c => tnode(c, nd.end, r)).join("")}</div>` : ""}</div>`;
    const nakOn = await KKNakdan.scan(false).catch(() => null);
    $("#out").innerHTML = `<h2>ניתוח משפט</h2>` + box + `<p class="note">${ST.nakdan === false ? "⚪ הנקדן כבוי בהגדרות" : nakOn ? "🟢 הנקדן פעיל" : "⚪ הנקדן לא מחובר"}</p>` + (voc !== text ? `<section class="card"><h3>הטקסט המנוקד (${esc(vref ? "מהתנ\"ך" : vsrc)})</h3><p class="vtext">${esc(voc)}</p></section>` : "") +
      `<section class="card"><h3>הכללים בטקסט</h3>${Object.keys(sum).length ? `<div class="chips">${tagHtml(Object.keys(sum).map(t => ({ ...rows.flatMap(x => x.tags).find(g => g.t === t), t: t + (sum[t] > 1 ? " ×" + sum[t] : "") })))}</div>` : `<p class="note">לא זוהו כללים.</p>`}
       <p class="note">${vref ? `הפסוק נמצא בתנ"ך שבספרייה (${esc(vref)}) — הניקוד והטעמים ממנו · ` : ""}ניקוד: ${vref ? "מהפסוק" : vsrc === "טקסט" && NIK.test(text) ? "מהטקסט" : vsrc === "נקדן" ? "הושלם בנקדן המקומי" : "חסר בטקסט — הושלם לכל מילה מצורתה בתנ\"ך או מהמילון, ללא התאמה להקשר"} · טעמים: ${tm ? (tm.error ? "יש, אך " + (tm.error === "emet" ? "בטעמי אמ\"ת (תהלים, משלי, איוב) — המפה תומכת בטעמי כ\"א ספרים" : "לא ניתן לבנות מפה") : "יש — מפת הפסוק למטה") : "אין בטקסט"}</p></section>
       <div class="senses">${rows.map(x => `<div class="sense nthw"><div class="nthh"><span class="nfb">${[[1, "👍"], [-1, "👎"]].map(([v, e]) => `<button class="ib${(ST.nthFb || {})[x.n + "|" + (x.an.root || "")] === v ? " on" : ""}" data-nfb="${esc(x.n + "|" + (x.an.root || ""))}" data-v="${v}" title="${v > 0 ? "ניתוח נכון" : "ניתוח שגוי"}">${e}</button>`).join("")}</span>${x.r ? `<button class="chip pri" data-go="${esc(x.r.title)}">${esc(x.nk || x.raw)}</button>` : `<b class="nw">${esc(x.nk || x.raw)}</b>`}${x.ns && x.ns !== "טקסט" ? `<small class="note"> ניקוד: ${esc(x.ns)}</small>` : ""}</div>
         <div class="sbody">${x.an.root ? `<small class="note">שורש <a href="#" data-root="${esc(x.an.root)}">${esc(KK.refinal(x.an.root))}</a> · ${esc(String(x.an.binyan || "").split(" (")[0])}${x.an.ok ? "" : " (משוער)"}${x.taam.length ? " · טעם: " + esc(x.taam.join(", ")) : ""}</small><br>` : ""}${x.def ? esc(x.def) : x.r ? "" : '<span class="note"><i class=oi data-i=warn></i> לא זוהתה במילון</span>'}</div>
         ${x.tags.length ? `<div class="chips rules">${tagHtml(x.tags)}</div>` : ""}</div>`).join("")}</div>` +
      (tm && !tm.error ? `<h3>מפת הפסוק לפי הטעמים</h3><div class="tmap">${tnode(tm.tree, null, tm)}</div>` : "");
    wire();
  }
  const nthHistHtml = () => (ST.nthHist || []).length ? `<section class="card"><div class="chead"><h3>ניתוחים קודמים</h3><button class="chip" id="nthhclr">ניקוי ההיסטוריה</button></div><div class="nthh-list">${ST.nthHist.map((x, i) => `<button class="res" data-nh="${i}"><span>${esc(x.length > 140 ? x.slice(0, 140) + "…" : x)}</span></button>`).join("")}</div></section>` : "";
  function nthHistWire() {
    document.querySelectorAll("[data-nh]").forEach(b => b.onclick = () => showAnalyze(ST.nthHist[+b.dataset.nh]));
    if ($("#nthhclr")) $("#nthhclr").onclick = () => { ST.nthHist = []; saveNow(); showAnalyze(""); };
  }
  function exportAnalyze(fmt) {
    if (!NTH) return; const nm = "ניתוח - " + KK.norm(NTH.text).split(/\s+/).slice(0, 6).join(" ").replace(/[\\/:*?"<>|]/g, "");
    if (fmt === "txt" || !fmt) { const L = [`ניתוח: ${NTH.text}`, NTH.voc !== NTH.text ? `מנוקד: ${NTH.voc}` : "", ""];
      for (const x of NTH.rows) L.push(`• ${x.nk || x.raw}${x.ns && x.ns !== "טקסט" ? " (ניקוד: " + x.ns + ")" : ""}`, x.an.root ? `  שורש ${KK.refinal(x.an.root)} · ${String(x.an.binyan || "").split(" (")[0]}${x.an.ok ? "" : " (משוער)"}` : "", x.def ? `  פירוש: ${x.def}` : "", x.taam.length ? `  טעם: ${x.taam.join(", ")}` : "", x.tags.length ? `  כללים: ${x.tags.map(g => g.t).join("; ")}` : "");
      return dlText(L.filter(s => s !== "").join("\n"), nm + ".txt", "הניתוח הורד כקובץ טקסט"); }
    const body = `<h1>ניתוח: ${esc(NTH.text)}</h1>${NTH.voc !== NTH.text ? `<p><b>מנוקד:</b> ${esc(NTH.voc)}</p>` : ""}${NTH.rows.map(x => `<h3>${esc(x.nk || x.raw)}</h3><p>${x.an.root ? `שורש ${esc(KK.refinal(x.an.root))} · ${esc(String(x.an.binyan || "").split(" (")[0])}${x.an.ok ? "" : " (משוער)"}<br>` : ""}${x.def ? "פירוש: " + esc(x.def) + "<br>" : ""}${x.taam.length ? "טעם: " + esc(x.taam.join(", ")) + "<br>" : ""}${x.tags.length ? "כללים: " + esc(x.tags.map(g => g.t).join("; ")) : ""}</p>`).join("")}<hr><p>מתוך התוסף "לשון הקודש" לאוצריא. הורדת התוסף: <a href="${LINKS.gh}">GitHub</a> · <a href="${LINKS.store}">חנות התוספים של אוצריא</a></p>`;
    const html = `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="UTF-8"><title>${esc(nm)}</title></head><body style="font-family:David,serif;max-width:50em;margin:2em auto;line-height:1.7;direction:rtl">${body}</body></html>`;
    if (fmt === "pdf") { const w = window.open("", "_blank"); if (w) { w.document.write(html); w.document.close(); w.print(); } return; }
    const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob(["\ufeff" + html], { type: fmt === "doc" ? "application/msword" : "text/html" })); el.download = nm + (fmt === "doc" ? ".doc" : ".html"); document.body.appendChild(el); el.click(); el.remove(); call("ui.showMessage", { message: "הניתוח הורד" });
  }
  /* 2.4.5: לייק/דיסלייק לתוצאת ניתוח — נשמר; דיסלייק פותח דיווח על המילה */
  function nthFb(b) { const k = b.dataset.nfb, v = +b.dataset.v; ST.nthFb = ST.nthFb || {}; ST.nthFb[k] = ST.nthFb[k] === v ? 0 : v; save();
    b.parentNode.querySelectorAll("[data-nfb]").forEach(x => x.classList.toggle("on", ST.nthFb[k] === +x.dataset.v));
    if (ST.nthFb[k] === -1 && !window.KK_NOREP) call("ui.showMessage", { message: "תודה. לתיקון — פתחו את המילה ושלחו דיווח מהערך" }); }
  /* 2.4.5: עמוד כניסה — מה יש בתוסף, בריבועים מתחלפים (לפי בקשת משתמש); נסגר ונזכר */
  const WSL = [["קונקורדנציה", "קונקורדנציה היא רשימת כל המקומות שבהם מופיעה מילה. כאן — לכל מילה ולכל שורש: היכן הם מופיעים בתנ\"ך, בכל הצורות."],
    ["פירוש לכל מילה", "בחרו מילה בספר — וההסבר מופיע מיד: פירוש, שורש, בניין, ומקומה הראשון בתנ\"ך."],
    ["שורשים", "כל המילים מסודרות לפי שורשיהן, עם סינון לפי אורך, גזרה ומקור."],
    ["ניתוח משפט", "הדביקו פסוק או משפט: לכל מילה — ניקוד, שורש, פירוש, וכללי הדקדוק והטעמים שבה."],
    ["כללי הדקדוק", "ספר דקדוק מורחב ללשון הקודש — מן האותיות והניקוד ועד הטעמים — עם דוגמה מן התנ\"ך לכל כלל."]];
  /* 2.5.0: מספרים — משותף לאודות ולעמוד הכניסה */
  const stats = () => { const n = x => Number(x || 0).toLocaleString("he"); return [[n(D.keys.length), "ערכים עם פירוש"], [n(allWords().length), "מילים בסך הכל"], [n(D.lex && D.lex._hs().size), "צורות בכל הנטיות"], [n(D.lex && D.lex._tnk().size), "צורות בתנ\"ך"]].concat(RMETA ? [[n(RMETA.size), "שורשים"]] : []); };
  function welcome() {
    if (ST.noWelcome || $("#welc") || document.documentElement.classList.contains("kli-host-eyes") || window.KLI_EMBED || HOST) return; /* 4.29.0: לא מתוך עינים למקרא */ const box = document.createElement("section"); box.className = "welc wpage"; box.id = "welc"; /* 2.4.6: עמוד כניסה נפרד (לא מעל התוצאות) */
    box.innerHTML = `<div class="chead"><h2>ברוכים הבאים ל"לשון הקודש"</h2></div><div class="wsl"></div><div class="wdots">${WSL.map((_, i) => `<button class="wdot" data-ws="${i}" aria-label="${esc(WSL[i][0])}"></button>`).join("")}</div><div class="wstat">${stats().map(([a, b]) => `<span><b>${a}</b>${esc(b)}</span>`).join("")}</div><div class="wfeat">${FEAT.map(([a, b]) => `<div><b>${esc(a)}</b><p>${esc(b)}</p></div>`).join("")}</div><p class="note wtip">טיפ: סמנו מילה בכל ספר באוצריא — הפירוש קופץ מעצמו. אפשר גם Ctrl+Alt+M או הכפתור בסרגל הקורא.</p><div class="wgo"><button class="chip pri" id="welgo">כניסה ←</button><label class="note"><input type="checkbox" id="welno"> לא להציג שוב</label></div>`;
    document.body.appendChild(box); let k = 0;
    const show = i => { k = (i + WSL.length) % WSL.length; const el = box.querySelector(".wsl"); el.classList.remove("in"); void el.offsetWidth; el.innerHTML = `<b>${esc(WSL[k][0])}</b><p>${esc(WSL[k][1])}</p>`; el.classList.add("in"); box.querySelectorAll(".wdot").forEach((d, j) => d.classList.toggle("on", j === k)); };
    show(0); let shown = 1; const t = setInterval(() => { if (!document.body.contains(box)) return clearInterval(t); if (shown >= WSL.length) { clearInterval(t); box.classList.add("out"); setTimeout(() => { box.remove(); $("#q").focus(); }, 400); return; } show(k + 1); shown++; }, 4500); /* 2.7.0: בסוף התצוגה — נסגר ונכנסים לתוסף */
    box.querySelectorAll("[data-ws]").forEach(d => d.onclick = () => show(+d.dataset.ws));
    $("#welgo").onclick = () => { if ($("#welno").checked) { ST.noWelcome = true; save(); } box.remove(); $("#q").focus(); };
    $("#welno").onchange = e => { ST.noWelcome = e.target.checked; save(); }; /* 3.0.0 (#64): נשמר מיד, גם בלי ללחוץ "כניסה" */
  }
  /* ייצוא קובץ טקסט — תמיד עם קישורי הורדה של התוסף */
  function dlText(body, name, msg) {
    const txt = body + `\n\n———\nמתוך התוסף "לשון הקודש" לאוצריא. הורדת התוסף: GitHub ${LINKS.gh} · חנות התוספים של אוצריא ${LINKS.store}`;
    const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob(["\ufeff" + txt], { type: "text/plain;charset=utf-8" })); el.download = name; document.body.appendChild(el); el.click(); el.remove(); call("ui.showMessage", { message: msg });
  }
  /* 3.0.0 (#73): ניקוד בלבד — מהתנ"ך שבספרייה או מהנקדן, בלי ניתוח המילים; התוצאה ניתנת לעריכה ולהעתקה */
  async function nikudOnly(text) {
    text = String(text || "").trim(); if (!text) return; const st = $("#nthnk") || (() => { const d = document.createElement("section"); d.className = "card"; d.id = "nthnk"; $("#out").querySelector(".nth").after(d); return d; })();
    st.innerHTML = `<p class="note"><span class="spin"></span>מנקד…</p>`; let voc = text, src = "";
    if (!/[\u0591-\u05AF]/.test(text)) { const vl = await verseFromLib(text).catch(() => null); if (vl) { voc = vl.text; src = "התנ\"ך שבספרייה" + (vl.ref ? " · " + vl.ref : ""); } }
    if (!NIK.test(voc)) { const v = await KKNakdan.voc(text, ST.nakdan !== false).catch(() => text); if (v !== text && NIK.test(v)) { voc = v; src = "הנקדן"; } }
    if (!st.isConnected) return; /* 4.34.0 (#245): עברו לשונית בזמן הניקוד — הכפתורים כבר אינם בעמוד */
    if (!NIK.test(voc)) { st.innerHTML = `<p class="note">לא נמצא ניקוד: הטקסט אינו פסוק מהתנ"ך, והנקדן ${ST.nakdan === false ? "כבוי בהגדרות" : "אינו מחובר"}.</p>`; return; }
    st.innerHTML = `<b>הטקסט המנוקד</b> <small class="note">(${esc(src)} · אפשר לתקן כאן ישירות)</small><textarea id="nknik" rows="4" dir="rtl">${esc(voc)}</textarea><div class="chips"><button class="chip pri" id="nkcopy"><i class=oi data-i=clip></i> העתקה</button><button class="chip" id="nkan">ניתוח מלא ←</button></div>`;
    $("#nkcopy").onclick = () => { copyText($("#nknik").value); call("ui.showMessage", { message: "הועתק" }); }; $("#nkan").onclick = () => showAnalyze($("#nknik").value);
  }
  /* זיהוי אוטומטי: בחירה, תפריט הקשר, לחיצה על הודעה, פתיחה עם פרמטר */
  async function applySel(text) {
    if (Date.now() - EXPLT < 3000) { const w = $("#welc"); if (w) w.remove(); } /* 2.5.0: כניסה מבחירת מילה — בלי עמוד הכניסה */
    text = await KKNakdan.voc(text, ST.nakdan);
    const rs = D.resolve(text, ST.maxWords), list = rs.phrase ? [rs.phrase] : [...rs.phrases, ...rs.words.filter(w => !rs.phrases.some(p => p.n.split(" ").includes(w.n)))];
    if (!list.length) { const hh = MH.find(KK.norm(text).split(" "), D); if (hh.length) { $("#q").value = KK.norm(text); showMhOnly(text, hh); } return; }
    selCtx = { raw: text, words: KK.norm(text).split(" ") }; selWords = rs.phrase ? [] : list.map(x => x.title); $("#q").value = list[0].title; if ((rs.phrases.length || rabbis(text).length) && list.length > 1) return showCombined(selWords, text); open(list[0]);
  }
  const fromSel = deb(async d => {
    let t = d && (d.text || d.selectedText || d.sourceSelectedText || d.renderedSelectedText || (d.selection && (d.selection.text || d.selection.selectedText))); const g = await call("reader.getSelection"); let raw = t; if (g.success && g.data) { t = g.data.text || g.data.renderedSelectedText || g.data.sourceSelectedText || t; raw = g.data.sourceSelectedText || g.data.renderedSelectedText || t; }
    const n = KK.norm(t); if (n && n.split(" ").length <= ST.maxWords) { const r = D.find(n); if (!(cur && r && cur.n === r.n)) applySel(raw); }
  }, 300);
  function go(word, words, raw) { if (!word) return; EXPLT = Date.now(); { const w = $("#welc"); if (w) w.remove(); } if (Array.isArray(words) && words.length > 1) { selWords = words; selCtx = { raw: raw || "", words }; $("#q").value = word; return showCombined(words, raw); } selWords = Array.isArray(words) ? words : []; selCtx = { raw: raw || "", words: selWords.length ? selWords : [word] }; $("#q").value = word; lookup(word); }
  if (O && window.KLI_EMBED) O.on("theme.changed", theme); /* 4.26.0: בהטמעה — בלי מאזינים לקורא (עינים למקרא מטפל בהם) */
  else if (O && !HOST) {
    O.on("plugin.boot", p => { if (p && p.theme) theme(p.theme); else call("app.getTheme").then(r => r && r.success && theme(r.data)); const prm = p && (p.param || p.params); if (prm && prm.word) go(prm.word, prm.words, prm.raw); else { const rs = p && p.restore && p.restore.state; if (rs && (rs.word || rs.mode)) { RESTORE = rs; if (LOADED) setTimeout(applyRestore, 50); } } });
    O.on("theme.changed", theme);
    O.on("reader.selection_changed", fromSel);
    O.on("reader.context_menu_item_clicked", d => { EXPLT = Date.now(); const t = (d && (d.selectedText || (d.selection && d.selection.text))) || ""; if (t) applySel(t); });
    O.on("reader.toolbar_item_clicked", async () => { EXPLT = Date.now(); const g = await call("reader.getSelection"); const t = g.success && g.data && (g.data.sourceSelectedText || g.data.text); if (t) applySel(t); else $("#q").focus(); });
    O.on("app.command", async d => { EXPLT = Date.now(); if (d && d.command === "lookup") { const g = await call("reader.getSelection"); const t = g.success && g.data && (g.data.sourceSelectedText || g.data.text); if (t) applySel(t); } });
    /* 1.8.0: תיבת סימון בחלון החיפוש של אוצריא (כמו בעינים למקרא) — חיפוש במילון ובספר הדקדוק */
    O.on("search.requested", d => { const q = String((d && d.request && d.request.query) || (d && d.query) || "").trim(); if (q) searchAll(q); });
    O.on("library.providerBook.openRequested", d => { const id = d && (d.id || (d.book && d.book.id)); if (id) readBook(id); });
    O.on("ui.messageClicked", d => d && d.payload && go(d.payload.word, d.payload.words, d.payload.raw));
    O.on("plugin.page_opened", p => { const prm = p && (p.param || p.params); if (prm && prm.word) go(prm.word, prm.words, prm.raw); else onOpen(); });
  }
  /* 2.5.3: התוסף נשאר טעון (keepAlive) — סגירה ופתיחה מחדש של הלשונית אינן טוענות את הדף, ולכן עמוד הכניסה מוצג גם בכל פתיחה חוזרת
     (אירוע plugin.page_opened בלי פרמטר, או חזרת הדף לתצוגה), אלא אם באותו רגע הייתה כניסה מפורשת למילה */
  let WELC1 = 0; /* 3.0.0 (#64): עמוד הכניסה פעם אחת בהפעלה, לא בכל חזרה לתוסף */
  function onOpen() { const t = Date.now(); if (!LOADED || t - OPENT < 1500) return; OPENT = t; setTimeout(() => { if (EXPLT < t - 1500 && !$("#welc") && !WELC1) { WELC1 = 1; welcome(); } }, 700); }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") onOpen(); });
  /* 2.9.0: בראש כל לשונית — קישור להסבר בספר "כללי הדקדוק" שלנו (נוסף אוטומטית אחרי כל ציור של הלשונית) */
  const GHELP = { word: ["השורש בן שלוש אותיות", "מילים ושורשים"], root: ["השורש בן שלוש אותיות", "השורש ואותיות השימוש"], syn: ["מילים נרדפות", "מילים נרדפות"], loaz: ["כלל: מילים שאולות", "מילים שאולות"], conc: ["שורשים קרובים וחילופי אותיות", "השורש וצורותיו"], nth: ["התחביר — יסודות", "ניתוח המשפט"] };
  new MutationObserver(() => { const o = $("#out"), g = GHELP[mode]; if (!o || !g || o.querySelector(".ghelp") || (mode === "word" && cur) || !o.firstElementChild) return;
    o.insertAdjacentHTML("afterbegin", `<p class="ghelp"><button class="chip" data-gsec="${esc(g[0])}"><i class=oi data-i=book></i> הסבר בכללי הדקדוק: ${esc(g[1])}</button></p>`);
    /* 4.27.0 (#222): כפתורי התצוגה והסינון — בשורה אחת עם ההסבר בכללי הדקדוק, למעלה */
    const gh = o.querySelector(".ghelp"), hb = o.querySelectorAll(".allhead > button"); if (gh && hb.length) { gh.classList.add("ghbar"); hb.forEach(x => gh.appendChild(x)); } }).observe($("#out"), { childList: true });
  /* 4.27.0 (#222): ״כלים״ = ניתוח + תרגול; ״מועדפים והיסטוריה״ = מועדפים + היסטוריה — תת־לשוניות בראש העמוד */
  const SUBT = { nth: [["nth", "ניתוח משפט"], ["pr", "תרגול"]], pr: [["nth", "ניתוח משפט"], ["pr", "תרגול"]], fav: [["fav", "מועדפים"], ["hist", "היסטוריה"]], hist: [["fav", "מועדפים"], ["hist", "היסטוריה"]] };
  new MutationObserver(() => { const o = $("#out"), t = SUBT[mode]; if (!o || !t || o.querySelector(":scope > .subtabs")) return; prTab();
    o.insertAdjacentHTML("afterbegin", `<div class="subtabs">${t.map(([m, l]) => `<button type="button" class="${m === mode ? "on" : ""}" data-subm="${m}">${l}</button>`).join("")}</div>`); }).observe($("#out"), { childList: true });
  $("#out").addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-subm]"); if (!b) return; ev.preventDefault(); const nb = document.querySelector(`#modes [data-m="${b.dataset.subm}"]`); if (nb) nb.click(); else if (b.dataset.subm === "pr") showPractice(); });
  /* 2.9.0 (אוצריא 0.9.98.3): מילוני העזר של אוצריא — ראשי תיבות וארבעת מילוני הארמית — משלימים ערך שאין לו פירוש אצלנו או מילה ארמית */
  const OTZ_DICTS = ["מילון פשיטא", "מילון שיח ישראל", "מפירוש אונקלוס על התורה", "מושגים ואישים"];
  async function otzDict(w, el) { if (!el) return; const r = await call("tools.dictionary", { term: w, dictionaries: OTZ_DICTS }); const d = r && r.success !== false ? (r.data || r) : null; if (!d || !el.isConnected) return;
    const ac = (d.acronyms || []).filter(x => KK.norm(x.acronym) === KK.norm(w)).slice(0, 3), ar = (d.aramaic || []).filter(x => KK.norm(String(x.aramaic || x.term || x.word || x.key || "")) === KK.norm(w)).slice(0, 6); /* 2.9.1: השדה הוא aramaic (otzaria_plugin.d.ts) */
    if (!ac.length && !ar.length) return;
    el.innerHTML = `<div class="mindef"><h4 class="gh">במילוני העזר של אוצריא</h4><div class="senses">${ac.map(x => `<div class="sense"><div class="sbody">${esc((x.meanings || []).join(" · "))}<span class="src">מקור: ראשי תיבות (אוצריא)</span></div></div>`).join("")}${ar.map(x => `<div class="sense"><div class="sbody">${esc(plain(String(x.hebrew || x.meaning || "")))}<span class="src">מקור: ${esc(x.dictionary || "מילון ארמית")} (אוצריא)</span></div></div>`).join("")}</div></div>`; } /* 4.18.0 (#133): תצוגה אחידה */
  /* 2.9.0 (0.9.98.3): לשם של אדם — ערך קצר מ"תולדות גדולי ישראל" שבאוצריא, עם הקרדיט והמקורות כנדרש */
  /* 2.9.0 (0.9.98.3): לשם של אדם — "תולדות גדולי ישראל" שבאוצריא, עם הקרדיט והמקורות כנדרש.
     2.9.2: ביוגרפיה מלאה בלחיצה (שנים, מקום, תפקידים, חיבורים), רבותיו/תלמידיו/משפחתו כקישורים לביוגרפיה שלהם, מקורות (כשמחוברים),
     וכפתור למסך הכלים של אוצריא (שם מסך "ביוגרפיות"). אין ב-SDK פתיחה ישירה של מסך הביוגרפיות על אדם מסוים. */
  const BIOC = new Map();
  async function bioGet(q) { const k = JSON.stringify(q); if (BIOC.has(k)) return BIOC.get(k); const r = await call("tools.biographies", { ...q, formatVersion: 2, limit: 3 }); const d = r && r.success !== false ? (r.data || r) : null; const res = (d && d.results) || []; BIOC.set(k, res); return res; }
  function bioHtml(x, full) {
    const rel = (t, a) => a && a.length ? `<div class="mrow"><span class="mlab">${t}</span><span class="chips">${a.slice(0, 14).map(y => y.ref ? `<button class="chip" data-bio="${esc(y.ref)}">${esc(y.name)}${y.relation ? ` <small>(${esc(y.relation)})</small>` : ""}</button>` : `<span class="chip zero">${esc(y.name)}</span>`).join("")}</span></div>` : "";
    const line = (t, v) => v ? `<div class="mrow"><span class="mlab">${t}</span><span>${esc(Array.isArray(v) ? v.join(" · ") : v)}</span></div>` : "";
    return `<div class="sense bio"><div class="sbody"><b>${esc(x.name || "")}${x.honorific ? " " + esc(x.honorific) : ""}</b>${x.eraLabel ? ` · ${esc(x.eraLabel)}` : ""}${(x.appelations || []).length ? `<br><small>${esc(x.appelations.join(" · "))}</small>` : ""}<br>${esc(plain(x.summary || ""))}` +
      (full ? line("נולד", x.birth) + line("נפטר", x.death) + line("מקום קבורה", x.buried) + line("ארצות", x.countries) + line("תפקידים", x.roles) + rel("רבותיו", x.teachers) + rel("תלמידיו", x.students) + rel("משפחה", x.family) +
        ((x.works || []).length ? `<div class="mrow"><span class="mlab">חיבורים</span><span class="chips">${x.works.slice(0, 16).map(w => `<button class="chip" data-srch="${esc(w.title)}" title="${esc(plain(w.description || ""))} — חיפוש באוצריא">${esc(w.title)}</button>`).join("")}</span></div>` : "") +
        (x.remember ? `<p>${esc(plain(x.remember))}</p>` : "") : "") +
      `</div><p class="chips">${full ? "" : `<button class="chip pri" data-biofull="${esc(x.id)}">ביוגרפיה מלאה</button>`}<button class="chip" data-srch="${esc(x.name || "")}">חפש באוצריא</button><button class="chip" data-biotools="1" title="מסך הכלים של אוצריא — שם נמצא מסך הביוגרפיות">ביוגרפיות באוצריא ↗</button>${online ? (x.sources || []).filter(y => y.url).map(y => `<button class="chip" data-url="${esc(y.url)}">${esc(y.title || y.credit)} ↗</button>`).join("") : ""}</p>` +
      `<small class="note">${esc(x.attribution || "")}${(x.sources || []).length ? " · מקורות: " + esc(x.sources.map(y => y.title || y.credit).join(", ")) : ""}</small></div>`; }
  async function otzBio(w, el, strict) { if (!el) return; const nn = t => KK.norm(String(t || "")).replace(/[^\u05D0-\u05EA]/g, ""), res = await bioGet({ query: w }), x = strict ? res.find(y => [y.name, ...(y.appelations || [])].some(a => nn(a) === nn(w) || nn(a) === "ה" + nn(w))) : res[0]; if (!x || !el.isConnected) return;
    el.innerHTML = `<div class="row"><b>תולדות גדולי ישראל</b><div class="biobox">${bioHtml(x, false)}</div></div>`; }
  document.addEventListener("click", async e => { const b = e.target.closest("[data-biofull],[data-bio],[data-biotools]"); if (!b) return; e.preventDefault();
    if (b.dataset.biotools) return void call("navigation.goTo", { target: "more" });
    const x = (await bioGet({ id: b.dataset.biofull || b.dataset.bio }))[0], box = b.closest(".biobox"); if (!x) return void call("ui.showMessage", { message: "לא נמצאה ביוגרפיה" });
    if (box) { box.innerHTML = bioHtml(x, true); box.scrollIntoView({ behavior: "smooth", block: "nearest" }); } });
  window.KKA = Object.assign(window.KKA || {}, { D, call, esc, plain, TNK, bookOf, copyText, LINKS, PARTICLES, save, getST: () => ST }); /* 2.0: חיבור ל-js/ideas-a.js */
  window.KKAPP = Object.assign(window.KKAPP || {}, { st: () => ST, D, save, call, esc, chip, showPractice }); /* 2.0: ממשק לקבצי ההרחבה (js/ideas-*.js) */
  var RESTORE = null; /* 2.9.1 */
  function applyRestore() { if (!RESTORE || EXPLT) return; const rs = RESTORE; RESTORE = null; EXPLT = Date.now(); { const w = $("#welc"); if (w) w.remove(); }
    if (rs.word) go(rs.word); else { const b = document.querySelector(`#modes [data-m="${rs.mode}"]`); if (b && rs.mode !== "word") b.click(); } }
  /* 3.0.0: שמות הקודש בטקסטים של התוסף עצמו (ספר הדקדוק, דוגמאות, פירושים) — לפי בחירת המשתמש באוצריא (app.getDivineNamesDisplay) */
  (async () => { const g = await call("app.getDivineNamesDisplay", {}).catch(() => null), smp = g && g.success && g.data && g.data.filtered ? g.data.holyNameSample : ""; if (!smp || smp === "יהוה") return;
    const RE = /י[\u0591-\u05C7]*ה[\u0591-\u05C7]*ו[\u0591-\u05C7]*ה(?![\u05D0-\u05EA])/g, fix = root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (RE.test(n.nodeValue)) { RE.lastIndex = 0; n.nodeValue = n.nodeValue.replace(RE, smp); } };
    new MutationObserver(ms => { for (const m of ms) for (const x of m.addedNodes) if (x.nodeType === 1 && !x.closest("textarea,input")) fix(x); }).observe(document.body, { childList: true, subtree: true }); fix(document.body); })();
  if (!ENG || HOST) checkOnline(); { const an0 = D.analyze.bind(D); D.analyze = w => { const f = ST.rootFix && ST.rootFix[KK.norm(w)]; return f && f.r ? { root: f.r, binyan: f.b || "—", ok: true, src: "user", alts: [] } : an0(w); }; } /* 2.2.1: תיקוני שורש של המשתמש (מחלון הדיווח) חלים אצלו מיד */
  if (!ENG) fetch("manifest.json").then(r => r.json()).then(m => { if (m && m.version) window.KK_VERSION = m.version; }).catch(() => {}); /* 2.2.0: הגרסה תמיד מהמניפסט */
  if (!HOST && window.AchatPromo) AchatPromo.init({ call, plugin: "לשון הקודש", links: LINKS, isOnline: async () => { await checkOnline(); return online; } }); /* 2.5.0: המלצה על "אחת שאלתי" */
  /* 2.7.0: דיווח קריסה דרך מערכת הדיווחים של אוצריא (feedback.report, reportType "crash") — פעם אחת בהפעלה, תמיד באישור המשתמש בדיאלוג של אוצריא */
  let CRASHED = !!window.KK_NOREP; const onCrash = (msg, stk) => { if (CRASHED || ST.noCrashRep) return; CRASHED = true;
    setTimeout(() => call("feedback.report", { reportType: "crash", details: `שגיאה בתוסף לשון הקודש ${window.KK_VERSION || ""}\n${String(msg).slice(0, 400)}\n${String(stk || "").slice(0, 1500)}\nמצב: ${mode}` }), 1500); };
  if (!ENG) window.addEventListener("error", e => onCrash(e.message, e.error && e.error.stack));
  if (!ENG) window.addEventListener("unhandledrejection", e => onCrash(e.reason && (e.reason.message || e.reason), e.reason && e.reason.stack));
  /* 4.27.0 (#222): מנוע זיהוי משותף למצב הקריאה (כאן ובעינים למקרא) — המילה כמו שהיא, ואחרי הורדת אותיות שימוש (ו/ה/ב/ל/מ/כ/ש);
     ציון לכל פירוש: מילון רגיל עדיף, ניקוד תואם (כשהטקסט מנוקד) מכריע, ערך אנציקלופדי/שם פרשה/ר״ת — בסוף.
     exact=true (״זיהוי מדויק״): רק פירוש מילוני ודאי — לא גזירה (״נטייה של״), לא מושג אנציקלופדי, לא ר״ת. */
  /* 4.35.0 (madaei#1167–#1170, #1173, #1174): מילים שכיחות — הפירוש הפשוט מ-tools/common-words.txt קודם לכל המילונים, שבהם מילה כמו
     ״אבל״, ״מן״ או ״משום״ קיבלה פירוש של מילה אחרת באותו כתיב. מנוקד: השורה שניקודה מתאים, ואם אין — שורה בלי ניקוד; לא מנוקד: הראשונה.
     אותיות שימוש מורידים רק כשלמילה השלמה אין ערך משלה במילון. */
  const COMMON = new Map(); for (const x of window.KK_COMMON || []) { const k = KK.norm(x[0]); (COMMON.get(k) || COMMON.set(k, []).get(k)).push(x); }
  const nkKey = t => String(t || "").replace(/[^\u05B0-\u05BB\u05C7]/g, "").replace(/[\u05B7\u05B2\u05C7]/g, "\u05B8").replace(/\u05B1/g, "\u05B6").replace(/\u05BA/g, "\u05B9");
  const PRE_RE = /^(?:[ושד]?(?:כש|[הבלמכ])|וש|[ושד])$/;
  const NOT_PRE = /^(?:ו[\u05B0-\u05C2]*)?(?:מ\u05BC?[\u05B0\u05B7\u05BB]|ש[\u05C1\u05C2\u05BC]*[\u05B0\u05B4\u05B5\u05BB]|ש\u05C2)/; /* מְמַלֵּא, מַאֲכָל — המ״ם מן המילה עצמה (מ״ם השימוש בחיריק או בצירי) */
  function commonGloss(n, raw, aram) {
    const vq = nkKey(raw), voc = vq.length >= (n.length <= 2 ? 1 : 2); /* 4.35.1: במילה בת שתי אותיות די בתנועה אחת — שֵׁם / שָׁם, רֹב / רַב */
    const pick = (w, pre) => { let L = (COMMON.get(w) || []).filter(x => aram || x[3] !== "a"); if (!L.length) return null;
      if (voc) { const hit = L.filter(x => x[1] && (pre ? vq.endsWith(nkKey(x[1])) : vq === nkKey(x[1]))); L = hit.length ? hit : L.filter(x => !x[1]); if (!L.length) return null; }
      return { title: /["']/.test(w) ? w : KK.refinal(w), d: L[0][2], more: L.slice(1, 6).map(x => x[2]), src: "תוספת התוסף", pre, sure: !/^(שם (אדם|חכם)|רב[יאה]?,? |רבן גמ|רבינא|אביי|(שמאי|הלל) הזקן)/.test(L[0][2]) /* שם אדם — לא גובר על הזיהוי של עינים למקרא */ }; };
    const whole = pick(n, ""); if (whole) return whole;
    if (COMMON.has(n)) return null;
    const own = D.map.get(n); if (own && (own.s || []).some(x => x[1] && KK.kindOf(x[2] || "") === "lex" && !/^צורת המילה/.test(x[2] || "") && !/^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת|ערך באנצ׳|אין לה ערך|פועל|שם עצם|שם תואר)/.test(x[1]))) return null;
    const notPre = voc && NOT_PRE.test(String(raw).replace(/[\u0591-\u05AF\u05BD]/g, ""));
    for (const k of [1, 2, 3]) { const p = n.slice(0, k); if (notPre && !/^ו$/.test(p)) continue; const w = n.slice(k); if (w.length < (/[ושד]$/.test(p) ? 2 : 3)) break; if (!PRE_RE.test(p) || p.includes("ד") && !aram) continue; const g = pick(w, p); if (g) return g; }
    return null;
  }
  const GLS = new Map();
  let aramCtx = false; /* ספר בארמית (תלמוד, תרגום, זוהר) — הפירוש הארמי מועדף */
  function glossSmart(word, raw, exact, aram) { if (aram != null) aramCtx = !!aram;
    const n = KK.norm(String(word || "")); if (!n || n.length < 2 && !COMMON.has(n)) return null;
    const vs = String(raw || "").replace(/[^\u05B0-\u05BC\u05C1\u05C2\u05C7]/g, ""), key = n + "|" + vs + "|" + (exact ? 1 : 0) + (aramCtx ? "a" : "");
    if (GLS.has(key)) return GLS.get(key);
    { const c = commonGloss(n, raw, aramCtx); if (c) { GLS.set(key, c); return c; } }
    const cands = []; const add = (w, pre) => { if (w.length < 2) return; let r = null; try { r = D.get(w); } catch (e) { } if (r && !cands.some(c => c.r === r)) cands.push({ r, pre }); };
    add(n, ""); if (n.includes(" ")) add(n.replace(/ ה(?=[א-ת]{2})/g, " "), ""); /* 4.34.0 (madaei#1154): ״ברית המילה״ ← ״ברית מילה״ */
    for (const k of [1, 2]) { const p = n.slice(0, k); if (n.length - k < 3 || !(k === 1 ? /^[והבלמכש]$/.test(p) || aramCtx && p === "ד" : /^[וש][הבלמכ]$/.test(p) || aramCtx && /^(וד|ד[בלמכ])$/.test(p))) continue; add(n.slice(k), p); }
    /* 4.31.0 (#236): ״ביאת״ = נסמך של ״ביאה״, לא ב׳ + ״יאת״. רק כשלמילה עצמה אין פירוש, ולמילה בה״א יש */
    if (n.length >= 4 && /ת$/.test(n) && !(D.map.has(n) && firstSense(D.map.get(n)))) { const b = D.map.get(n.slice(0, -1) + "ה"); if (b && firstSense(b)) { for (let i = cands.length - 1; i >= 0; i--) if (cands[i].pre === "" || cands[i].r.n.length < n.length) cands.splice(i, 1); cands.push({ r: D.get(b.n) || b, pre: "" }); } }
    const acr = /["']/.test(n); /* 4.36.0: מילה עם גרשיים היא ראשי תיבות — פתרון ראשי התיבות הוא הפירוש שלה, ולא ״אולי״ */
    const wholeHas = cands.length && cands[0].pre === "" && (cands[0].r.s || []).some(x => x[1] && !/^(ניתוחים אפשריים|מילה שאינה)/.test(x[1]));
    let best = null;
    /* 4.34.0 (madaei#1155): התאמה לפי ניקוד — קמץ ופתח נחשבים שווים (צורת הפסק וסמיכות), וכשיש פירוש שניקודו מתאים הוא גובר על השאר */
    const vk = t => String(t || "").replace(/[^\u05B0-\u05BB\u05C7]/g, "").replace(/[\u05B7\u05B2\u05C7]/g, "\u05B8").replace(/\u05B1/g, "\u05B6").replace(/\u05BA/g, "\u05B9"), vq = vk(raw && KK.norm(raw) === n ? raw : vs);
    for (const { r, pre } of cands) (r.s || []).forEach(([nk, d, src], i) => {
      if (!d || d.length > 220 || /^בתנ"ך \d+ פעמ/.test(d) || /^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת|ערך באנצ׳|אין לה ערך)/.test(d)) return;
      { const bm = /בערך (\S+)/.exec(src || ""); if (bm && /^(\S+' \+ )?(פועל|שם עצם|שם תואר|נטייה של)/.test(d)) { const br = D.get(bm[1]), bs = br && firstSense(br); if (bs && bs[1]) { d = bs[1]; src = String(bs[2] || "") + " · בערך " + br.title; } } } /* צורה ← פירוש הבסיס */
      const kind = KK.kindOf(src || ""), derived = /^(\S+' \+ )?(פועל|שם עצם|שם תואר|שם פרטי|מילת|תואר|כינוי|נטייה של)/.test(d);
      if (exact && (kind !== "lex" && !(acr && kind === "acr" && !pre) || derived || /לא אומת/.test(src || ""))) return;
      const S = String(src || ""), ar = /ארמי/.test(S), hops = r.virtual ? (S.match(/· בערך /g) || []).length : 0; if (exact && hops > 1) return; /* 4.35.0: ״במשכן״ ← משך ← משה — פירוש של פירוש אינו ודאי */
      let sc = { lex: 2, laaz: 0.6, enc: -0.6, acr: acr ? 2.2 : -1.5 }[kind] - (pre ? (acr ? 1.5 : 0.35) * pre.length : 0) - (derived ? 1.2 : 0) - (/^(פרשת |הספר ה)/.test(d) ? 2.5 : 0) - (pre && wholeHas ? 0.9 : 0) - (/לא אומת/.test(S) ? 0.4 : 0) - i * 0.03
        + (/^מילון עברי/.test(S) ? 0.7 : 0) + (/^תוספת התוסף/.test(S) ? 0.8 : 0) + (ar ? (aramCtx ? 0.8 : -0.9) : 0) - (/ספר השרשים/.test(S) ? 0.8 : 0) - (/^צורת המילה/.test(S) ? 0.5 : 0) - (hops > 1 ? 1.6 : 0);
      if (vs.length >= 2 && nk) { const nv = nk.replace(/[^\u05B0-\u05BC\u05C1\u05C2\u05C7]/g, ""); const nq = vk(nk);
        if (nq.length >= 2 && (vq === nq || pre && vq.endsWith(nq))) sc += /^תוספת התוסף/.test(S) ? 4 : 2.5; else if (nv && nq.length >= 2 && vq.endsWith(nq.slice(-3))) sc += 1; else sc -= /^תוספת התוסף/.test(S) ? 2.5 : 0.6; }
      if (!best || sc > best.sc) best = { sc, r, i, d, src, pre };
    });
    if (!exact) for (const { r, pre } of cands) { try { const m = minDef(r); if (m && m.d && !/^ניתוחים אפשריים/.test(m.d)) { const sc = 0.3 - (pre ? 0.35 * pre.length : 0); if (!best || sc > best.sc) best = { sc, r, i: -1, d: m.d, src: m.src || "", pre }; } } catch (e) { } }
    let out = null;
    if (best) { const r = best.r, more = (r.s || []).filter((x, j) => j !== best.i && x[1] && x[1].length < 200 && !/^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת)/.test(x[1])).slice(0, 2).map(x => String(x[1]));
      out = { title: r.title || r.n, d: String(best.d), more, src: String(best.src || "").split(" · ")[0], pre: best.pre, sure: best.sc >= 1.5 }; }
    else if (!exact) { try { let r = null, m = null; for (const w of [n, ...cands.map(c => c.r.n)]) { r = D.get(w) || D.virtual(w); m = r && minDef(r); if (m && m.d && !/^(ניתוחים אפשריים)/.test(m.d)) break; m = null; } if (m && m.d) out = { title: r.title || n, d: String(m.d), more: [], src: String(m.src || "").split(" · ")[0], sure: false }; } catch (e) { } }
    /* 4.34.0 (madaei#1155): נטייה של מילה שיש לה פירוש — מוצג הפירוש של מילת הבסיס, ולא רק הניתוח */
    { const bm = out && /^(?:פועל|שם עצם|שם תואר|תואר|מקור)[^]*?נטייה של ["״«]([^"״»]+)["״»]/.exec(out.d); if (bm && !exact) { const br = D.get(KK.norm(bm[1])), bs = br && (br.s || []).find(x => x[1] && x[1].length < 200 && !/^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת|ערך באנצ׳|אין לה ערך|פועל|שם עצם|שם תואר|תואר|בתנ"ך)/.test(x[1])), m2 = bs ? null : br && minDef(br);
      if (bs || m2 && m2.d) out = { ...out, d: String(bs ? bs[1] : m2.d), more: [out.d, ...out.more].slice(0, 2), src: String((bs ? bs[2] : m2.src) || "").split(" · ")[0] + " · בערך " + br.title }; } }
    /* 4.35.1: צורת הרבים בלשון חכמים — ״מקיפין״ = ״מקיפים״; ואם אין, הפירוש של היחיד */
    if (!out && !exact && n.length > 4 && /ינ$/.test(n)) for (const w of [n.slice(0, -1) + "מ", n.slice(0, -2)]) { const g = glossSmart(w, "", false, aram); if (g) { out = { ...g, sure: false }; break; } }
    /* 4.36.0: מספר באותיות (תשפ״ז, קנ״ו) שאינו ברשימת ראשי התיבות */
    if (acr) { const v = (!out || !out.sure || /^[יכלמנסעצ]/.test(n) && !/^[^,]*(עשר|שלוש|ארבע|חמיש|שיש|שבע|שמונ|תשע|אחד|אחת|שני)/.test(out.d)) && numOf(n); /* נ״א = 51, לא ״נגד אדם״ */ if (v) out = { title: word, d: "המספר " + v + ", באותיות", more: out ? [out.d] : [], src: "תוספת התוסף", pre: "", sure: true }; }
    GLS.set(key, out); return out;
  }
  /* 4.37.0 (madaei#1186, #1187): כל הפירושים האפשריים של מילה, בלי הכרעה — לבחירת הקורא. הסדר: הפירוש שמוצג כברירת מחדל,
     המילה כמו שהיא (מילים שכיחות ואחריהן המילון), ואחר כך אחרי הורדת אותיות שימוש. כל אפשרות: { w, nk, d, src, pre } */
  function choices(word, raw, aram) { const n = KK.norm(String(word || "")); if (!n) return [];
    const out = [], seen = new Set(), key = d => KK.norm(String(d).replace(/\([^)]*\)/g, "").split(/[;.]/)[0]).replace(/[^\u05D0-\u05EA]/g, "");
    const add = (w, nk, d, src, pre) => { d = String(d || "").trim(); const k = key(d); if (!k || d.length > 220 || seen.has(k) || /^בתנ["״]ך \d+ פעמ/.test(d) || /^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת|ערך באנצ׳|אין לה ערך)/.test(d) || /^(\S+' \+ )?(פועל|שם עצם|שם תואר|שם פרטי|תואר|נטייה של|מקור של)/.test(d)) return;
      seen.add(k); out.push({ w, nk: nk || "", d, src: String(src || "").split(" · ")[0], pre: pre || "" }); };
    const g = glossSmart(word, raw || word, false, aram); if (g && !/^צורת המילה/.test(g.src || "")) { const c = (COMMON.get(KK.norm(g.title)) || []).find(x => x[2] === g.d); add(g.title, c && c[1], g.d, g.src, g.pre); }
    const from = (w, pre) => { for (const x of COMMON.get(w) || []) if (aram || x[3] !== "a") add(/["']/.test(w) ? w : KK.refinal(w), x[1], x[2], "תוספת התוסף", pre);
      const r = D.map.get(w); if (r) for (const [nk, d, src] of r.s || []) if (/^(lex|acr)$/.test(KK.kindOf(src || "")) && !/^צורת המילה/.test(src || "") && (aram || !/ארמי/.test(src || ""))) add(r.title, nk && nk !== r.title ? nk : "", d, src, pre); };
    from(n, "");
    if (!COMMON.has(n)) for (const k of [1, 2, 3]) { const p = n.slice(0, k), w = n.slice(k); if (w.length < 2 || !PRE_RE.test(p) || p.includes("ד") && !aram) continue; from(w, p); }
    const good = out.filter(x => !/ספר השרשים/.test(x.src)); return (good.length ? good : out).slice(0, 12); }
  /* ערך מספרי רק לצורה תקנית: אותיות מן הגדולה לקטנה, בלי כפל (חוץ מת׳), וט״ו / ט״ז */
  function numOf(n) { const t = n.replace(/["']/g, ""), V = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ל: 30, מ: 40, נ: 50, ס: 60, ע: 70, פ: 80, צ: 90, ק: 100, ר: 200, ש: 300, ת: 400 };
    if (!/^ת{0,2}[קרש]?(?:[יכלמנסעפצ]?[א-ט]?|ט[וז])$/.test(t) || t.length < 2 || /י[הו]$/.test(t)) return 0;
    return [...t].reduce((a, c) => a + V[c], 0); }
  /* 4.26.0 (#216): ממשק לעינים למקרא — בדיקה אם למילה יש פירוש, ופתיחת הערך */
  const GL = new Map();
  /* 4.30.0 (madaei#1123): כרטיס מילה כנתונים (בלי HTML) — התוסף המארח מציג אותו בעיצוב שלו */
  function cardData(word, raw) {
    const w0 = KK.norm(String(word || "")); if (!w0) return null;
    const r = D.get(w0) || D.find(w0) || (w0.includes(" ") ? null : D.lookup(w0));
    const best = glossSmart(word, raw || word, false), plene = pleneAlts(r ? r.title : w0).map(x => ({ w: x.title, d: String((firstSense(x) || [])[1] || "") }));
    if (!r) return { word: w0, title: w0, found: false, best, senses: [], plene, similar: D.similar(w0, 10).map(k => (D.get(k) || {}).title).filter(Boolean) };
    const ctx = { raw: String(raw || ""), words: KK.norm(raw || "").split(" ").filter(Boolean) }, rk = KK.rank(r, ctx), top = new Set(rk.confident ? rk.best.map(x => x.i) : []);
    const senses = rk.items.map(x => { const [nk, d, src] = r.s[x.i]; return { i: x.i, nk: nk || "", d: String(d || ""), src: String(src || ""), kind: x.kind, best: top.has(x.i) }; }).filter(x => x.d && !/^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת|ערך באנצ׳|אין לה ערך)/.test(x.d));
    const isAcr = /["'״׳]/.test(r.title), an = D.analyze(r.n), lz = lzOf(r), aram = (r.s || []).some(x => /ארמ/.test(x[2] || "")), name = isName(r.n), f = r.form || {}, t = f.t || D.firstRef(r.n);
    const root = isAcr || lz || name || aram || r.n.includes(" ") || (r.virtual && !f.t && !an.ok) ? null : { root: KK.refinal(an.root), binyan: an.binyan, sure: !!an.ok, alts: (an.alts || []).map(x => KK.refinal(x)) };
    const links = {}; for (const [k, v] of r.l || []) if (!(k === "נרדף" && (ACR.test(v) || ACR.test(r.title)))) (links[String(k).replace("_", " ")] = links[String(k).replace("_", " ")] || []).push(v);
    const cons = []; if (!isAcr) for (const [lab, v] of constructCands(KK.refinal(r.n))) { const e = D.map.get(v), x = firstSense(e), g = x ? x[1] : WDF(v); if (g && v !== r.title && cons.length < 2) cons.push({ lab, w: e ? e.title : v, d: String(g) }); }
    const m = minDef(r);
    return { word: w0, title: r.title, found: true, best, senses, min: m ? { d: String(m.d), src: String(m.src || "") } : null, lang: lz || (aram ? "ארמית" : ""), name, root,
      same: root ? rootWords(an.root).filter(x => x !== r.n).slice(0, 24).map(x => KK.refinal(x)) : [], tnk: t ? { ref: t.ref, count: t.c, v: t.v || "" } : null, morph: (f.morph || []).map(String),
      bases: [...new Set((f.bases || []).filter(b => b.how !== "~").map(b => b.r.title))].filter(x => x !== r.title), splits: D.splits(r.n).map(x => ({ p: x.p, w: KK.refinal(x.rest) })), construct: cons, plene, links,
      similar: D.similar(r.n, 12).map(k => (D.get(k) || {}).title).filter(Boolean) };
  }
  function suggest(q, n) { const v = KK.norm(q); return v.length < 2 ? [] : D.keys.filter(k => k.startsWith(v)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).slice(0, n || 12).map(k => (D.get(k) || {}).title).filter(Boolean); }
  /* 4.34.0 (madaei#1149): ההגדרות, האודות והעמודות המקבילות כנתונים — המארח מציג אותם בעיצוב שלו */
  const PREFS = () => [
    { k: "loazRoot", t: "שורש למילים לועזיות", s: "למילה לועזית אין שורש לפי כללי העברית", v: !!ST.loazRoot },
    { k: "aramRoot", t: "שורש למילים ארמיות", s: "הזיהוי האוטומטי בנוי לעברית", v: !!ST.aramRoot },
    { k: "nameRoot", t: "שורש לשמות בני אדם", s: "שורש משוער", v: !!ST.nameRoot },
    { k: "plene", t: "הצעת כתיב מלא / חסר", s: "גם צורות בכתיב אחר שבמילון (משל / מושל)", v: ST.plene !== false },
    { k: "concAll", t: "קונקורדנציה בכל הספרייה", s: "כבוי: מופעים מהתנ״ך בלבד", v: !!ST.concAll },
    { k: "gramRoot", t: "חיפוש בספרי הדקדוק לפי שורש", s: "גם צורות אחרות של השורש (איטי יותר)", v: !!ST.gramRoot },
    { k: "listView", t: "הפירושים בשורות", s: "כבוי: אריחים זה ליד זה", v: !!ST.listView },
    { k: "compact", t: "מצב קומפקטי", s: "למסכים קטנים", v: !!ST.compact },
    { k: "practice", t: "לשונית תרגול", s: "זיהוי שורש ובניין", v: !!ST.practice },
    { k: "nakdan", t: "ניקוד הבחירה בעזרת הנקדן", s: "כשהתוסף ״הנקדן״ פועל, הפירוש נבחר לפי הניקוד שבמשפט", v: !!ST.nakdan },
    { k: "fbAuto", t: "סיכום סימוני ✓ / ✗ למפתחים", s: "פעם בשבוע לכל היותר, ובאישורכם בכל פעם", v: !!ST.fbAuto },
    { k: "fs", t: "גודל הגופן", v: ST.fs || 100, o: [[90, "קטן"], [100, "רגיל"], [115, "גדול"], [130, "גדול מאוד"]] }];
  let BRD = null;
  function board(q, letter, max) {
    const n = KK.norm(q || ""), pre = n || letter || "א", ok = w => w.startsWith(pre), nn = max || 150, cut = a => ({ n: a.length, a: a.slice(0, nn) });
    const sh = d => String(d || "").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, a, b) => a === "פסוק" ? "(" + b.split("|")[0] + ")" : (b || a).split("|")[0]).replace(/^[-•]\s+/, ""), he = (a, b) => a.localeCompare(b, "he");
    if (!BRD) { synOf(""); BRD = { words: D.keys.filter(k => { const e = D.map.get(k); return e && !/[-־]/.test(e.title) && !ACR.test(e.title) && (e.s || []).some(x => x[1] && !/^(ניתוחים אפשריים|מילה שאינה|מונח מרשימת|ערך באנצ׳|אין לה ערך)/.test(x[1])); }).sort(he),
        loaz: Object.keys(window.KK_LOAZ || {}).sort(he), syn: [...SYNR.keys()].filter(x => D.map.get(x)).sort(he), rules: parseBook(BUILTIN.text).filter(x => x.lv > 1).map(x => { const s = x.lines.find(l => /^:קצר:/.test(l)) || x.lines.find(l => l.trim() && !/^[:!|]/.test(l.trim())) || ""; return { t: x.title.replace(/^כלל:\s*/, ""), full: x.title, d: sh(s.replace(/^:קצר:\s*/, "").replace(/\*\*/g, "")).slice(0, 170), x: x.title + " " + x.lines.join(" ") }; }) }; }
    const w = cut(BRD.words.filter(ok)), l = cut(BRD.loaz.filter(x => KK.norm(x).startsWith(pre))), y = cut(BRD.syn.filter(ok));
    if (n) { const k = synOf(n); if (k.length && !y.a.includes(n)) { y.a.unshift(n); y.n++; } }
    return { words: { n: w.n, a: w.a.map(k => { const e = D.map.get(k); return { w: e.title, d: sh((firstSense(e) || [])[1]).slice(0, 170) }; }) },
      loaz: { n: l.n, a: l.a.map(x => ({ w: x, lang: String(KK_LOAZ[x]).replace(/,/g, " / "), d: sh((window.KK_LOAZDEF || {})[x] || (firstSense(D.map.get(KK.norm(x))) || [])[1]).slice(0, 170) })) },
      syn: { n: y.n, a: y.a.map(k => ({ w: (D.map.get(k) || {}).title || k, a: synOf(k).slice(0, 8) })) },
      rules: cut(n ? BRD.rules.filter(x => KK.norm(x.x).includes(n)) : BRD.rules) };
  }
  window.KLI_API = {
    board, prefs: PREFS, stats: () => ({ words: D.keys.length, forms: D.lex ? D.lex._hs().size : 0 }), rule: t => readBook(1, t), refresh() { if (mode === "word" && cur) open(cur, false); else showAll(null, true); },
    setPref(k, v) { const p = PREFS().find(x => x.k === k); if (!p) return; ST[k] = p.o ? +v : !!v; save(); if (k === "fs" || k === "compact" || k === "listView") applyFs(); if (k === "practice") prTab(); },
    features: () => FEAT.map(x => x.slice()),
    ready: () => !!LOADED,
    version: () => window.KK_VERSION || "", card: cardData, suggest,
    gloss(word, raw, exact, aram) { return glossSmart(word, raw, exact, aram); },
    choices(word, raw, aram) { return choices(word, raw, aram); },
    go(word, raw) { go(word, null, raw || ""); },
    page(m) { const b = document.querySelector(`#modes [data-m="${m}"]`); if (b) b.click(); },
    full(on) { document.documentElement.classList.toggle("kli-full", !!on); }
  };
  /* 4.27.0 (#222): בהטמעה בתוך עינים למקרא — הודעות postMessage (גישה ישירה בין מסגרות חסומה באוצריא) */
  if (!ENG) window.addEventListener("message", ev => { const m = ev.data; if (!m || !m.__kli || m.t === "ready" || m.re) return; const reply = o => { try { (ev.source || parent).postMessage(Object.assign({ __kli: 1, re: 1, id: m.id, t: m.t }, o), "*"); } catch (e) { } };
    try {
      if (m.t === "gloss") reply({ res: (m.words || []).map(x => typeof x === "string" ? glossSmart(x, x, m.exact, m.aram) : glossSmart(x.w, x.r, m.exact, m.aram)) });
      else if (m.t === "go") { window.KLI_API.go(m.word, m.raw); reply({}); }
      else if (m.t === "page") { window.KLI_API.page(m.m); reply({}); }
      else if (m.t === "full") { window.KLI_API.full(m.on); reply({}); }
      else if (m.t === "theme" && m.theme) { theme(m.theme); reply({}); }
      else if (m.t === "ping") reply({ ready: !!LOADED });
    } catch (e) { reply({ err: String(e && e.message || e) }); } });
  /* 4.32.0: במארח — הנתונים נטענים מיד (הפירוש הקצר צריך אותם), והתצוגה מצוירת רק בפתיחה הראשונה של העמוד */
  let STARTED = false;
  if (HOST) window.KLI_API.start = () => { if (STARTED || !LOADED) return; STARTED = true; fOpen = !!ST.fOpen; applyFs(); prTab(); if (!cur && mode === "word" && !$("#q").value) showAll(); setTimeout(() => rootIndex(), 1500); };
  if (ENG) load(); else load().then(() => { setTimeout(() => rootIndex(), 4000); applyRestore(); if (!cur && mode === "word" && !$("#q").value) { showAll(); setTimeout(() => { if (!EXPLT) welcome(); }, 700); if (window.AchatPromo) setTimeout(() => { if (!cur && !selWords.length) AchatPromo.maybeShow(); }, 4000); } syncLibrary(); fOpen = !!ST.fOpen; applyFs(); prTab(); $("#q").focus(); });
})();
