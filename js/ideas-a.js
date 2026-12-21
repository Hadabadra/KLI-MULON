/* 2.0 — רעיונות (א): התפלגות שורש בתנ"ך, קרי וכתיב, טבלת נטייה אוטומטית, הכנה לפרק. נקודות החיבור ב-app.js: KKA / IA(...) */
(function () {
  const document = window.KLI_ENGINE && window.KLI_ENGINE.full ? window.KLI_ENGINE.doc : window.document; /* 4.32.0 — js/host.js */
  const A = window.KKA; if (!A) return;
  const $ = s => document.querySelector(s), esc = A.esc;
  document.head.insertAdjacentHTML("beforeend", `<style>
    #prept{width:100%;box-sizing:border-box;font:inherit;font-family:var(--font-main);margin:.4em 0}.qk ul{margin:.3em 0}
    .cchart{margin:.4em 0 .8em}.cchart svg{width:100%;height:auto;max-height:200px;display:block;overflow:visible;direction:ltr}
    .cchart .bar{fill:var(--color-primary);opacity:.85;cursor:pointer}.cchart .bar:hover{opacity:1}.cchart .bar.dim{opacity:.3}
    .cchart .hit{fill:transparent;cursor:pointer}.cchart text{fill:var(--color-on-surface-variant);font:10px var(--font-ui)}
    .cchart .ax{stroke:var(--color-outline-variant);stroke-width:1}.cchart .sep{stroke:var(--color-outline-variant);stroke-dasharray:2 3}
  </style>`);

  /* ===== 1. התפלגות השורש לפי ספרי התנ"ך (מתוך המופעים שכבר נאספו בקונקורדנציה) ===== */
  const TNK = A.TNK.filter(t => t !== "תהילים"), BYLEN = [...A.TNK].sort((a, b) => b.length - a.length);
  const sec = b => { const i = TNK.indexOf(b); return i < 5 ? 0 : i < TNK.indexOf("תהלים") ? 1 : 2; }; /* תורה / נביאים / כתובים — קו מפריד ביניהם */
  const ABBR = { "שמואל א": "ש\"א", "שמואל ב": "ש\"ב", "מלכים א": "מ\"א", "מלכים ב": "מ\"ב", "דברי הימים א": "דה\"א", "דברי הימים ב": "דה\"ב", "שיר השירים": "שה\"ש" };
  const bookName = x => { let b = A.bookOf(x); if (!A.TNK.includes(b)) { const ref = A.plain(x.reference || x.bookId || "").replace(/^ספר /, "").trim(); b = BYLEN.find(t => ref === t || ref.startsWith(t + " ")) || ""; } return b === "תהילים" ? "תהלים" : b; };
  let cc = { src: null, book: "" };
  A.concChart = (shown, redraw) => {
    const el = $("#cchart"); if (!el) return null;
    if (cc.src !== el) cc = { src: el, book: "" }; /* קונקורדנציה חדשה — מאפסים את הסינון */
    const n = {}; for (const x of shown) for (const y of x.res) { const b = bookName(y); if (b) n[b] = (n[b] || 0) + 1; }
    const bks = TNK.filter(b => n[b]); if (!bks.length) { el.innerHTML = ""; return null; }
    const W = 26, H = 110, top = 14, max = Math.max(...bks.map(b => n[b])), w = bks.length * W;
    /* מימין לשמאל: הספר הראשון בצד ימין */
    const bars = bks.map((b, i) => { const x = w - (i + 1) * W, h = Math.max(2, Math.round(n[b] / max * (H - top))), y = H - h, sel = cc.book === b;
      return `${i && sec(b) !== sec(bks[i - 1]) ? `<line class="sep" x1="${x + W}" x2="${x + W}" y1="0" y2="${H + 60}"/>` : ""}<g data-cbk="${esc(b)}"><title>${esc(b)}: ${n[b]} מופעים</title><rect class="hit" x="${x}" y="0" width="${W}" height="${H + 60}"/>` +
        `<path class="bar${cc.book && !sel ? " dim" : ""}" d="M${x + 3},${H} V${y + 4} q0,-4 4,-4 H${x + W - 7} q4,0 4,4 V${H} Z"/>` +
        `<text x="${x + W / 2}" y="${y - 3}" text-anchor="middle">${n[b]}</text><text transform="translate(${x + W / 2 + 3},${H + 5}) rotate(-90)" text-anchor="end">${esc(ABBR[b] || b)}</text></g>`; }).join("");
    el.className = "cchart";
    el.innerHTML = `<svg viewBox="0 -2 ${w} ${H + 62}" role="img" aria-label="מספר המופעים לפי ספרי התנ&quot;ך">${bars}<line class="ax" x1="0" x2="${w}" y1="${H}" y2="${H}"/></svg>` +
      `<p class="note">מופעים לפי ספר, בסדר ספרי התנ"ך (מתוך התוצאות שנאספו). לחיצה על עמודה מסננת לספר.${cc.book ? ` <button class="chip pri" data-cbk="">${esc(cc.book)} ✕ הצג הכל</button>` : ""}</p>`;
    el.onclick = e => { const g = e.target.closest("[data-cbk]"); if (!g) return; cc.book = cc.book === g.dataset.cbk ? "" : g.dataset.cbk; redraw(); };
    return cc.book ? (y => bookName(y) === cc.book) : null;
  };
  /* ===== 2. קרי וכתיב בפסוק. בנוסח המקרא שבאוצריא: (כתיב) [קרי]; [קרי] לבד — קרי ולא כתיב; (כתיב) לבד — כתיב ולא קרי.
     בדוק בקובצי המקרא: בראשית ח יז "(הוצא) [הַיְצֵ֣א]", בראשית ל יא "(בגד) [בָּ֣א] [גָ֑ד]", רות ג ה "[אֵלַ֖י]", רות ג יב "(אם)", רות ד ו "(לגאול־)[לִגְאָל־]" ===== */
  const NK = /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/;
  A.qkParse = raw => {
    const t = String(raw || ""), out = [];
    for (const m of t.matchAll(/\(([^()[\]]+)\)\s*((?:\[[^[\]]+\]\s*)*)|\[([^[\]]+)\]/g)) {
      if (m[1] !== undefined) out.push({ k: m[1].trim(), q: [...m[2].matchAll(/\[([^\]]+)\]/g)].map(x => x[1].trim()).join(" ") });
      else out.push({ k: "", q: m[3].trim() });
    }
    if (out.length || !NK.test(t)) return out;
    /* גיבוי לנוסח אחר: מילה בלי ניקוד (הכתיב) הצמודה למילה מנוקדת (הקרי) — משוער */
    const ws = t.replace(/[\u05C3:]\s*$/, "").split(/\s+/).filter(Boolean);
    for (let i = 0; i + 1 < ws.length; i++) { const w = ws[i].replace(/[־\u05BE]$/, ""), nx = ws[i + 1];
      if (/^[\u05D0-\u05EA]{2,}$/.test(w) && NK.test(nx) && /[\u05D0-\u05EA]/.test(nx)) out.push({ k: w, q: nx, guess: true }); }
    return out;
  };
  A.qk = raw => {
    const a = A.qkParse(raw); if (!a.length) return "";
    const row = x => !x.k ? `<li><b>קרי ולא כתיב:</b> ${esc(x.q)} <small class="note">— נקרא ואינו כתוב</small></li>` : !x.q ? `<li><b>כתיב ולא קרי:</b> ${esc(x.k)} <small class="note">— כתוב ואינו נקרא</small></li>`
      : `<li><b>כתיב:</b> ${esc(x.k)} / <b>קרי:</b> ${esc(x.q)}${x.guess ? ' <small class="note">(משוער)</small>' : ""}</li>`;
    return `<div class="row qk"><b>כתיב וקרי</b><ul>${a.map(row).join("")}</ul><span class="note">${a.some(x => x.guess) ? "זוהה לפי מילה בלי ניקוד הצמודה למילה מנוקדת — ייתכן שאינו קרי וכתיב. " : "בנוסח שבאוצריא הכתיב בסוגריים עגולים והקרי בסוגריים מרובעים. "}הכתיב — כפי שנכתב בספר התורה (בלי ניקוד); הקרי — כפי שקוראים, והניקוד שבפסוק שייך לו. <a href="#" class="blink" data-gsec="כתיב וקרי">כתיב וקרי — בספר הדקדוק</a></span></div>`;
  };
  /* ===== 3. טבלת נטייה אוטומטית — שלמים בלבד, 7 הבניינים. תבניות בכתב מקוצר:
     1 2 3 = אותיות השורש; a פתח, A קמץ, e סגול, E צירי, i חיריק, o חולם, u קובוץ, _ חטף פתח, ":" שווא נע, "0" שווא נח, "*" דגש חזק, "." דגש כתוב (וּ).
     דגש קל בבג"ד כפ"ת נקבע לבד: בראש מילה ואחרי שווא נח. נבדק מול טבלאות ספר הדקדוק (שמר, דבר, קדש) ===== */
  const VW = { a: "ַ", A: "ָ", e: "ֶ", E: "ֵ", i: "ִ", o: "ֹ", u: "ֻ", _: "ֲ", ":": "ְ", "0": "ְ", ".": "ּ" };
  const FIN = { כ: "ך", מ: "ם", נ: "ן", פ: "ף", צ: "ץ" };
  function conj(tpl, R) {
    const u = []; for (const c of tpl) { if (/[א-ת123]/.test(c)) u.push({ c, m: "" }); else if (u.length) u[u.length - 1].m += c; }
    return u.map((x, i) => { const r = /\d/.test(x.c) ? R[+x.c - 1] : { ch: x.c, dot: "" }, last = i === u.length - 1;
      const dag = /[*.]/.test(x.m) || ("בגדכפת".includes(r.ch) && (i === 0 || u[i - 1].m.includes("0")));
      return (last && FIN[r.ch] || r.ch) + r.dot + (dag ? "ּ" : "") + [...x.m].map(c => c === "." || c === "*" ? "" : VW[c] || "").join("") + (last && r.ch === "כ" && !x.m ? "ְ" : ""); }).join("").normalize("NFC");
  }
  const P = ["אני", "אתה", "את", "הוא", "היא", "אנחנו", "אתם", "אתן", "הם/הן"], PF = ["אני", "אתה", "את", "הוא", "היא", "אנחנו", "אתם", "אתן", "הם", "הן"];
  /* עבר: 9 גופים; עתיד: 10; ציווי: אתה, את, אתם, אתן; בינוני: זכר, נקבה, רבים, רבות; מקור: [שם, תבנית] */
  const pastOf = (h, s3, pl) => [h + "0תiי", h + "0תA", h + "0ת:", s3[0], s3[1], h + "0נו.", pl + "0תeם", pl + "0תeן", s3[2]];
  const futOf = (pre, f, fi, fu, fn) => [f, f, fi, f, f, f, fu, fn, fu, fn].map((x, i) => pre[i] + x);
  const pre = (p1, p) => [p1, "ת" + p, "ת" + p, "י" + p, "ת" + p, "נ" + p, "ת" + p, "ת" + p, "י" + p, "ת" + p];
  const CJ = {
    "קל": { past: pastOf("1A2a3", ["1A2a3", "1A2:3Aה", "1A2:3ו."], "1:2a3"), fut: futOf(pre("אe", "i"), "102o3", "102:3iי", "102:3ו.", "102o30נAה"),
      imp: ["1:2o3", "1i2:3iי", "1i2:3ו.", "1:2o30נAה"], ben: ["1וo2E3", "1וo2e3eת", "1וo2:3iים", "1וo2:3וoת"], ben2: ["בינוני פעול", "1A2ו.3"], mak: [["מקור", "1:2o3"], ["", "לi102o3"], ["מקור מוחלט", "1A2וo3"]],
      note: "בקל — נטיית פָּעַל / יִפְעֹל. פעלי מצב (גָּדַל ← יִגְדַּל, לָמַד ← יִלְמַד) נוטים בפתח בעתיד, והטבלה אינה מבחינה בהם." },
    "נפעל": { past: pastOf("נi102a3", ["נi102a3", "נi102:3Aה", "נi102:3ו."], "נi102a3"), fut: futOf(pre("אe", "i"), "1*A2E3", "1*A2:3iי", "1*A2:3ו.", "1*A2a30נAה"),
      imp: ["הi1*A2E3", "הi1*A2:3iי", "הi1*A2:3ו.", "הi1*A2a30נAה"], ben: ["נi102A3", "נi102e3eת", "נi102A3iים", "נi102A3וoת"], mak: [["מקור", "הi1*A2E3"], ["", "ל:הi1*A2E3"]] },
    "פיעל": { past: pastOf("1i2*a3", ["1i2*E3", "1i2*:3Aה", "1i2*:3ו."], "1i2*a3"), fut: futOf(pre("א_", ":"), "1a2*E3", "1a2*:3iי", "1a2*:3ו.", "1a2*E30נAה"),
      imp: ["1a2*E3", "1a2*:3iי", "1a2*:3ו.", "1a2*E30נAה"], ben: ["מ:1a2*E3", "מ:1a2*e3eת", "מ:1a2*:3iים", "מ:1a2*:3וoת"], mak: [["מקור", "1a2*E3"], ["", "ל:1a2*E3"]] },
    "פועל": { past: pastOf("1u2*a3", ["1u2*a3", "1u2*:3Aה", "1u2*:3ו."], "1u2*a3"), fut: futOf(pre("א_", ":"), "1u2*a3", "1u2*:3iי", "1u2*:3ו.", "1u2*a30נAה"),
      imp: null, ben: ["מ:1u2*A3", "מ:1u2*e3eת", "מ:1u2*A3iים", "מ:1u2*A3וoת"], mak: [] },
    "הפעיל": { past: pastOf("הi102a3", ["הi102iי3", "הi102iי3Aה", "הi102iי3ו."], "הi102a3"), fut: futOf(pre("אa", "a"), "102iי3", "102iי3iי", "102iי3ו.", "102E30נAה"),
      imp: ["הa102E3", "הa102iי3iי", "הa102iי3ו.", "הa102E30נAה"], ben: ["מa102iי3", "מa102e3eת", "מa102iי3iים", "מa102iי3וoת"], mak: [["מקור", "הa102iי3"], ["", "ל:הa102iי3"], ["מקור מוחלט", "הa102E3"]] },
    "הופעל": { past: pastOf("הu102a3", ["הu102a3", "הu102:3Aה", "הu102:3ו."], "הu102a3"), fut: futOf(pre("אu", "u"), "102a3", "102:3iי", "102:3ו.", "102a30נAה"),
      imp: null, ben: ["מu102A3", "מu102e3eת", "מu102A3iים", "מu102A3וoת"], mak: [] },
    "התפעל": { past: pastOf("הiת01a2*a3", ["הiת01a2*E3", "הiת01a2*:3Aה", "הiת01a2*:3ו."], "הiת01a2*a3"), fut: futOf(pre("אeת0", "iת0"), "1a2*E3", "1a2*:3iי", "1a2*:3ו.", "1a2*E30נAה"),
      imp: ["הiת01a2*E3", "הiת01a2*:3iי", "הiת01a2*:3ו.", "הiת01a2*E30נAה"], ben: ["מiת01a2*E3", "מiת01a2*e3eת", "מiת01a2*:3iים", "מiת01a2*:3וoת"], mak: [["מקור", "הiת01a2*E3"], ["", "ל:הiת01a2*E3"]] }
  };
  /* 2.8.0 (#39): גזרות בבניין קל — ל"ה (בנה), חסרי פ"נ (נפל), ע"ו / ע"י (קום, שים). נבדקו מול טבלאות הגזרות בספר הדקדוק, חלק ה */
  const GZ = {
    'ל"ה': { past: ["1A2iיתiי", "1A2iיתA", "1A2iית", "1A2Aה", "1A2:תAה", "1A2iינו.", "1:2iיתeם", "1:2iיתeן", "1A2ו."], fut: futOf(pre("אe", "i"), "102eה", "102iי", "102ו.", "102eינAה"),
      imp: ["1:2Eה", "1:2iי", "1:2ו.", "1:2eינAה"], ben: ["1וo2eה", "1וo2Aה", "1וo2iים", "1וo2וoת"], ben2: ["בינוני פעול", "1A2ו.י"], mak: [["מקור", "1:2וoת"], ["", "לi102וoת"], ["מקור מוחלט", "1A2oה"]],
      note: "גזרת ל\"ה: הה' שבסוף השורש נעלמת או מתחלפת בי' לפני סיומות." },
    'פ"נ': { past: pastOf("1A2a3", ["1A2a3", "1A2:3Aה", "1A2:3ו."], "1:2a3"), fut: futOf(pre("אe", "i"), "2*o3", "2*:3iי", "2*:3ו.", "2*o30נAה"),
      imp: ["1:2o3", "1i2:3iי", "1i2:3ו.", "1:2o30נAה"], ben: ["1וo2E3", "1וo2e3eת", "1וo2:3iים", "1וo2:3וoת"], ben2: ["בינוני פעול", "1A2ו.3"], mak: [["מקור", "1:2o3"], ["", "לi102o3"]],
      note: "חסרי פ\"נ: הנ' נטמעת בעתיד (דגש חזק באות שאחריה). יש פעלים שבאים בפתח בעתיד (יִסַּע, יִגַּע), ויש שהציווי בלי נ' (גַּשׁ, סַע) — הטבלה אינה מבחינה בהם." },
    'ע"ו': { past: ["1a30תiי", "1a30תA", "1a30ת:", "1A3", "1A3Aה", "1a30נו.", "1a30תeם", "1a30תeן", "1A3ו."], fut: futOf(pre("אA", "A"), "1ו.3", "1ו.3iי", "1ו.3ו.", "1o30נAה"),
      imp: ["1ו.3", "1ו.3iי", "1ו.3ו.", "1o30נAה"], ben: ["1A3", "1A3Aה", "1A3iים", "1A3וoת"], mak: [["מקור", "1ו.3"], ["", "לA1ו.3"]],
      note: "גזרת ע\"ו: הו' שבאמצע השורש אינה נשמעת בעבר ובבינוני." },
    'ע"י': { past: ["1a30תiי", "1a30תA", "1a30ת:", "1A3", "1A3Aה", "1a30נו.", "1a30תeם", "1a30תeן", "1A3ו."], fut: futOf(pre("אA", "A"), "1iי3", "1iי3iי", "1iי3ו.", "1E30נAה"),
      imp: ["1iי3", "1iי3iי", "1iי3ו.", "1E30נAה"], ben: ["1A3", "1A3Aה", "1A3iים", "1A3וoת"], mak: [["מקור", "1iי3"], ["", "לA1iי3"]],
      note: "גזרת ע\"י: הי' שבאמצע השורש נשמעת בעתיד, בציווי ובמקור בלבד." }
  };
  function gzOf(root) { /* מחזיר את הגזרה הנתמכת, או "" */
    const [a, b, c] = root, gut = x => /[אהחע]/.test(x), weak = x => "יו".includes(x);
    if (c === "ה" && !gut(a) && !gut(b) && !weak(a) && !weak(b) && a !== "נ") return 'ל"ה';
    if (a === "נ" && !gut(b) && !gut(c) && !weak(b) && !weak(c) && b !== c && b !== "ר" && !"נת".includes(c)) return 'פ"נ';
    if ((b === "ו" || b === "י") && !gut(a) && !gut(c) && !weak(a) && !weak(c) && a !== "נ") return b === "ו" ? 'ע"ו' : 'ע"י';
    return "";
  }
  A.gzTable = (gz, R) => { const T = GZ[gz], f = t => conj(t, R);
    return { past: T.past.map(f), fut: T.fut.map(f), imp: T.imp.map(f), ben: T.ben.map(f), ben2: T.ben2 ? [T.ben2[0], f(T.ben2[1])] : null, mak: T.mak.map(([l, t]) => [l, f(t)]), note: T.note }; };
  /* התפעל: ת' ההתפעל מתחלפת לפני שורקות (הִשְׁתַּמֵּר, הִצְטַדֵּק, הִזְדַּכֵּךְ) ונטמעת בדטת (הִטַּהֵר) — לפי ספר הדקדוק */
  const metath = (tpl, R) => { const c = R[0].ch; return "סש".includes(c) ? tpl.replace("ת01", "10ת") : c === "צ" ? tpl.replace("ת01", "10ט") : c === "ז" ? tpl.replace("ת01", "10ד") : "דטת".includes(c) ? tpl.replace("ת01", "1*") : tpl; };
  A.conjTable = (bin, R) => { const T = CJ[bin], f = t => conj(bin === "התפעל" ? metath(t, R) : t, R);
    const fut = T.fut.map(f), past = T.past.map(f), imp = T.imp ? T.imp.map(f) : null;
    return { past, fut, imp, ben: T.ben.map(f), ben2: T.ben2 ? [T.ben2[0], f(T.ben2[1])] : null, mak: T.mak.map(([l, t]) => [l, f(t)]), note: T.note || "" }; };
  /* אות ש' בשורש: שׁ או שׂ — לפי הניקוד במילון (לפחות שתי צורות מנוקדות, וכולן מסכימות); אחרת — לא ידוע */
  function shinDot(root) {
    const n = { "ׁ": 0, "ׂ": 0 };
    for (const x of [A.D.get(root), A.D.get(KK.refinal(root)), ...A.D.byRoot(root)].filter(Boolean)) for (const t of [x.title, ...x.s.map(s => s[0])])
      for (const m of String(t || "").normalize("NFC").matchAll(/ש[֑-׀׃-ׇ]*([ׁׂ])/g)) n[m[1]]++;
    return n["ׁ"] && n["ׂ"] ? null : n["ׁ"] >= 2 ? "ׁ" : n["ׂ"] >= 2 ? "ׂ" : null;
  }
  /* שלמים: בלי גרוניות, בלי אותיות חלשות, בלי ע"ע; ר' — לא בפ' ובע' (אינה מקבלת דגש); נ'/ת' בל' נטמעות לפני הסיומת */
  function strong(root) {
    const [a, b, c] = root;
    if (/[אהחע]/.test(root)) return "שורש עם אות גרונית";
    if ("יו".includes(a) || "יו".includes(b) || "יו".includes(c)) return "שורש עם אות חלשה (י' או ו')";
    if (a === "נ") return "חסרי פ\"נ";
    if (b === c) return "כפולים (ע\"ע)";
    if (a === "ר" || b === "ר") return "ר' בפ' או בע' הפועל (אינה מקבלת דגש)";
    if ("נת".includes(c)) return "נ' או ת' בל' הפועל (נטמעת לפני הסיומת)";
    return "";
  }
  const BINS = ["קל", "נפעל", "פיעל", "פועל", "הפעיל", "הופעל", "התפעל"];
  const binOf = b => /התפעל/.test(b) ? "התפעל" : /הופעל/.test(b) ? "הופעל" : /הפעיל/.test(b) ? "הפעיל" : /נפעל/.test(b) ? "נפעל" : /^פיעל/.test(b) ? "פיעל" : "קל";
  A.conjBtn = (r, an) => an && an.ok && an.root && an.root.length === 3 && !/^שם/.test(an.binyan || "") && !/[ '"]/.test(r.n) ? `<button class="chip" id="conjbtn" data-cjr="${esc(an.root)}" data-cjb="${esc(binOf(an.binyan || ""))}"><i class=oi data-i=clip></i> טבלת נטייה</button>` : "";
  function tblHtml(T) { return `<div class="tblw"><table><tr><th>גוף</th><th>עבר</th><th>עתיד</th>${T.imp ? "<th>ציווי</th>" : ""}</tr>${P.map((p, i) => `<tr><td>${p}</td><td>${esc(T.past[i])}</td><td>${esc(i === 8 ? T.fut[8] + " / " + T.fut[9] : T.fut[i])}</td>${T.imp ? `<td>${esc({ 1: T.imp[0], 2: T.imp[1], 6: T.imp[2], 7: T.imp[3] }[i] || "")}</td>` : ""}</tr>`).join("")}</table></div>` +
      `<p><b>בינוני:</b> ${esc(T.ben.join(", "))}${T.ben2 ? ` · <b>${T.ben2[0]}:</b> ${esc(T.ben2[1])}` : ""}${T.mak.length ? ` · <b>מקור:</b> ${T.mak.map(([l, f]) => (l && l !== "מקור" ? l + ": " : "") + esc(f)).join(", ")}` : (T.imp ? "" : " · בבניין סביל אין ציווי")}</p>`; }
  function conjHtml(root, bin) {
    const why = strong(root), head = `<h4 class="gh">טבלת נטייה: שורש ${esc(KK.refinal(root))}</h4>`;
    const gz = why ? gzOf(root) : "", gsec = `<a href="#" class="blink" data-gsec="טבלאות נטייה של הגזרות">טבלאות הגזרות בספר הדקדוק</a>`;
    if (why && !gz) return head + `<p class="hint">הטבלה האוטומטית תומכת בשלמים ובגזרות ל"ה, חסרי פ"נ, ע"ו וע"י (בבניין קל); לשורש הזה (${esc(why)}) — ${gsec}</p>`;
    const dot = root.includes("ש") ? shinDot(root) : "";
    if (dot === null) return head + `<p class="hint">לא ידוע מהמילון אם הש' בשורש היא שׁ ימנית או שׂ שמאלית, ולכן הטבלה אינה מוצגת.</p>`;
    const R = [...root].map(ch => ({ ch, dot: ch === "ש" ? dot : "" }));
    if (gz) { bin = "קל"; } const T = gz ? A.gzTable(gz, R) : A.conjTable(bin, R);
    if (gz) return head + `<p class="note"><b><i class=oi data-i=warn></i> נוצר אוטומטית — עלול לטעות.</b> גזרת ${esc(gz)}, בניין קל בלבד (שאר הבניינים — ${gsec}). ${esc(T.note)}</p>` + tblHtml(T) + `<p class="note">${gsec}</p>`;
    return head + `<div class="chips">${BINS.map(b => `<button class="chip${b === bin ? " pri" : ""}" data-cjr="${esc(root)}" data-cjb="${b}">${b}</button>`).join("")}</div>` +
      `<p class="note"><b><i class=oi data-i=warn></i> נוצר אוטומטית — עלול לטעות.</b> הבניין שזוהה הוא הערכה; ייתכן שהפועל אינו בא בבניין הזה כלל. ${esc(T.note)}</p>` +
      tblHtml(T) +
      `<p class="note"><a href="#" class="blink" data-gsec="${bin === "קל" ? "טבלת נטייה מלאה: בניין קל" : "טבלאות נטייה מלאות: שאר הבניינים"}">הטבלאות בספר הדקדוק</a></p>`;
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-cjr]"); if (!b) return;
    let box = $("#conjbox"); if (!box) { box = document.createElement("div"); box.id = "conjbox"; box.className = "card conj"; b.closest(".row").after(box); }
    else if (b.id === "conjbtn") { box.remove(); return; }
    box.innerHTML = conjHtml(b.dataset.cjr, b.dataset.cjb); });
  /* ===== 4. הכנה לפרק: מילים לא נפוצות מתוך קטע, עם שורש ופירוש קצר. "תדירות" = מספר הופעות המילה בגוף ההגדרות שבמילון (מדד גס, אין במאגר נתוני שכיחות) ===== */
  let FQ = null;
  const freqMap = () => { if (FQ) return FQ; FQ = new Map(); for (const k of A.D.keys) for (const x of A.D.get(k).s) for (const w of KK.norm(x[1]).split(" ")) if (w.length > 1) FQ.set(w, (FQ.get(w) || 0) + 1); return FQ; };
  const STOP = new Set("ויאמר אמר לאמר היה ויהי יהוה אלהים".split(" "));
  function prepList(text, thr) {
    const F = freqMap(), seen = new Set(), out = [];
    const toks = String(text || "").replace(/\([^()]*\)/g, " ").split(/[\s־־]+/); /* (כתיב) — מדלגים; הקרי נשאר */
    for (const tk of toks) {
      const w = KK.norm(tk).replace(/[^א-ת]/g, ""); if (w.length < 3 || seen.has(w)) continue; seen.add(w);
      const r = A.D.find(w), base = /^[והבלמכש]/.test(w) && !r ? w.slice(1) : w;
      if (A.PARTICLES.has(w) || A.PARTICLES.has(w.slice(1)) && /^[והבלמכש]/.test(w) || STOP.has(w)) continue;
      const an = A.D.analyze(r ? r.n : base), f = Math.max(F.get(w) || 0, r ? F.get(r.n) || 0 : 0, an.ok ? F.get(KK.refinal(an.root)) || 0 : 0);
      if (f >= thr) continue;
      const sn = r ? (r.s.find(x => !/ראשי תיבות|המכלול|ויקיפדיה/.test(x[2] || "")) || r.s[0]) : null;
      out.push({ w: tk.replace(/[^֑-ׇא-ת]/g, ""), t: r ? r.title : "", root: an.root ? KK.refinal(an.root) + (an.ok ? "" : "?") : "", d: sn ? String(sn[1]).slice(0, 110) : "", f });
    }
    return out;
  }
  const THR = [[5, "נדירות מאוד"], [15, "לא נפוצות"], [40, "כולל בינוניות"]];
  function showPrep(text) {
    const st = A.getST(), thr = st.prepThr || 15, el = $("#out"); el.classList.add("wide");
    el.innerHTML = `<div class="chead"><h2>הכנה לפרק</h2><button class="chip" id="prepback">→ ספרי דקדוק</button></div><p class="note">הדביקו פרק או קטע (או קחו את הבחירה בספר) — ותקבלו את המילים שאינן נפוצות, עם שורש ופירוש קצר מהמילון. "נפוצות" נקבע לפי מספר ההופעות של המילה בהגדרות המילון; מילים קצרות ומילות יחס (את, אשר, על) מושמטות. השורש והפירוש — זיהוי אוטומטי, משוער.</p>
      <textarea id="prept" rows="5" placeholder="הדביקו כאן פרק או קטע…">${esc(text || "")}</textarea>
      <div class="chips"><button class="chip pri" id="prepgo"><i class=oi data-i=note></i> הכן רשימה</button><button class="chip" id="prepsel">מהבחירה בספר</button>${THR.map(([v, l]) => `<button class="chip${v === thr ? " pri" : ""}" data-pthr="${v}">${l}</button>`).join("")}<button class="chip" id="prepdl">⬇ טקסט</button></div><div id="prepres"></div>`;
    let list = [];
    const run = () => { list = prepList($("#prept").value, A.getST().prepThr || 15);
      $("#prepres").innerHTML = !$("#prept").value.trim() ? "" : list.length ? `<p class="note">${list.length} מילים</p><div class="senses">${list.map(x => `<div class="sense"><button class="chip pri" data-go="${esc(x.t || KK.norm(x.w))}">${esc(x.w)}</button><div class="sbody">${x.root ? `<small class="note">שורש ${esc(x.root)}${x.t && KK.norm(x.t) !== KK.norm(x.w) ? " · ערך: " + esc(x.t) : ""}</small><br>` : ""}${x.d ? esc(x.d) : '<span class="note"><i class=oi data-i=warn></i> אין ערך במילון</span>'}</div></div>`).join("")}</div>` : '<p class="hint">לא נמצאו מילים לא נפוצות.</p>'; };
    $("#prepgo").onclick = run; $("#prepback").onclick = () => $('#modes [data-m="books"]').click();
    $("#prepsel").onclick = async () => { const g = await A.call("reader.getSelection"); const t = g.success && g.data && (g.data.sourceSelectedText || g.data.text); if (t) { $("#prept").value = t; run(); } else A.call("ui.showMessage", { message: "לא נבחר טקסט בספר" }); };
    el.querySelectorAll("[data-pthr]").forEach(b => b.onclick = () => { A.getST().prepThr = +b.dataset.pthr; A.save && A.save(); el.querySelectorAll("[data-pthr]").forEach(x => x.classList.toggle("pri", x === b)); run(); });
    $("#prepdl").onclick = () => { if (!list.length) run(); const L = A.LINKS;
      const txt = ["הכנה לפרק — מילים לא נפוצות", "", ...list.map(x => `${x.w}${x.root ? " (שורש " + x.root + ")" : ""} — ${x.d || "אין ערך במילון"}`), "", "השורש והפירוש — זיהוי אוטומטי, משוער.", "———", `מתוך התוסף "לשון הקודש" לאוצריא. הורדת התוסף: GitHub ${L.gh} · חנות התוספים של אוצריא ${L.store}`].join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + txt], { type: "text/plain;charset=utf-8" })); a.download = "הכנה לפרק.txt"; document.body.appendChild(a); a.click(); a.remove(); A.call("ui.showMessage", { message: "הרשימה הורדה כקובץ טקסט" }); };
    if (text) run();
  }
  A.showPrep = showPrep;
  document.addEventListener("click", e => { if (e.target.closest('[data-ia="prep"]')) showPrep(""); });
})();
