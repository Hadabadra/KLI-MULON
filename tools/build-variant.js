/* בונה גרסאות של התוסף מאותו בסיס, עם מאגר שונה. הקוד הראשי אינו משתנה; כל ההתאמות כאן.
     node tools/build-variant.js <nekia|otzar|ivrit|concordance> <תיקיית פלט>
   nekia       — ״לשון נקיה״: המאגר המלא אחרי tools/clean-unsuitable.py
   otzar       — ״אוצר הלשון״: רק מילים שמופיעות בספריית אוצריא (tools/library-words.txt.gz). זו הגרסה שעינים למקרא אורז
   ivrit       — ״לשון עברית״: בלי שום סינון (tools/unfiltered.json.gz). גיטהאב בלבד
   concordance — ״קונקורדנציה״: רק מילים מן התנ״ך; פירושים רק מספר השרשים לרד״ק ומטבלת המילים השכיחות; ובמקום לועזיות — ארמית (data/aram.js)
   שם תוסף מוגבל באוצריא ל-14 תווים — שם ארוך יותר אינו ניתן להתקנה, ולכן הבנייה נעצרת עליו. */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), vm = require("vm");
const [, , V, OUT] = process.argv, ROOT = path.join(__dirname, ".."), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const INFO = { nekia: ["לשון נקיה", "hadabadra-leshon-nekia", "1.0.3", "leshon-nekia"], otzar: ["אוצר הלשון", "hadabadra-otzar-halashon", "1.0.3", "otzar-halashon"], ivrit: ["לשון עברית", "hadabadra-leshon-ivrit", "1.1.3", "leshon-ivrit"], concordance: ["קונקורדנציה", "hadabadra-concordance", "1.2.0", "concordance"] };
const NOREP = "הוסרו כפתורי הדיווח והשליחה למפתח: מגרסה שאינה בחנות הדיווחים אינם מגיעים. פירוש שמוסיפים נשמר כרגיל אצל המשתמש.";
const FIX3 = ["נוספו פירושים קצרים לעשרות מילים שלא הוצג להן פירוש במצב הקריאה, כגון ציפור, זאב, עמלק ופולחן."];
const FIX = ["הוסרו פירושים שאינם ראויים שנכנסו למילים כשרות: שירים, להקות, סרטים, אמונות זרות ולשון שאינה צנועה.", "מושגי קודש, כגון מזבח, שכינה וארץ ישראל, מוסברים בלשון תורנית במקום בלשון חילונית.", "מילים מלשון הקודש ומלשון חכמים, כגון טנא, לולב ודל, אינן מסומנות עוד כמילים לועזיות.", "תוקנו פירושים שגויים שדווחו: גטו, אדריכל, פנסיה, סליה, לימפה, סילון, אבנט ועוד."];
const LOG = {   /* יומן השינויים של כל גרסה, מן החדש לישן */
  nekia: [["1.0.3 — 31.12.2026", FIX3], ["1.0.2 — 31.12.2026", FIX], ["1.0.1 — 27.12.2026", [NOREP]], ["1.0.0 — 26.12.2026", ["השם החדש של הגרסה המסוננת של ״לשון הקודש״: המאגר המלא, אחרי מחיקת מילים ופירושים שאינם ראויים."]]],
  otzar: [["1.0.3 — 31.12.2026", FIX3], ["1.0.2 — 31.12.2026", FIX], ["1.0.1 — 27.12.2026", ["תוקנה שגיאת ההתקנה ״libraryBooks.provider חייב להיות שם ספק״.", NOREP]], ["1.0.0 — 26.12.2026", ["השם החדש של גרסת ״מילות הספרייה״ של ״לשון הקודש״: רק מילים שמופיעות בספריית אוצריא, אחרי סינון."]]],
  ivrit: [["1.1.3 — 31.12.2026", FIX3], ["1.1.2 — 31.12.2026", FIX.slice(2)], ["1.1.1 — 27.12.2026", [NOREP]], ["1.1.0 — 27.12.2026", ["הוחזרו גם המילים שסוננו בגרסאות הקודמות ולא היה להן פירוש, ול־22 מהן נוסף פירוש מוויקימילון. לשאר עדיין אין פירוש.", "הוסרו שאר הסינונים שבקוד."]], ["1.0.0 — 26.12.2026", ["גרסה חדשה: כל המאגר, בלי סינון."]]],
  concordance: [["1.2.0 — 31.12.2026", ["חדש: ממשק באנגלית. שפת הממשק נקבעת לפי שפת אוצריא, ואפשר לבחור בעצמכם בהגדרות ← ״שפת ממשק״: לפי אוצריא, עברית או English. הפירושים והמקורות נשארים בעברית."]], ["1.1.0 — 26.12.2026", ["לשונית חדשה, ״ארמית״: כל המילים שבתלמוד הבבלי ובתלמוד הירושלמי, עם מספר המופעים והמקום הראשון, והמילונים הארמיים־עבריים שבאוצריא. אפשר לחפש מארמית לעברית ומעברית לארמית.", "מילה מן הגמרא שמסמנים בספר נפתחת בפירוש הארמי שלה, ובכל ערך מן התנ״ך מופיע גם מה שיש עליו בתלמוד.", "באודות: קישורים לגרסאות של ״לשון הקודש״."]], ["1.0.0 — 23.12.2026", ["תוסף חדש: קונקורדנציה לתנ״ך. רק מילים שמופיעות בתנ״ך, מסודרות לפי מילה ולפי שורש, עם מספר המופעים והמקום הראשון."]]] };
if (!INFO[V] || !OUT) { console.error("שימוש: node tools/build-variant.js <" + Object.keys(INFO).join("|") + "> <תיקייה>"); process.exit(1); }
/* אוצריא פוסלת ספק שהמזהה שלו מכיל שם של ספק מובנה (ExternalCatalogMapper.catalogFromLinkOrId) */
const PROV = V === "otzar" ? "hadabadra-milon-sifria-dikduk" : INFO[V][1] + "-dikduk";
if (!/^[a-z][a-z0-9\-]{1,63}$/.test(PROV) || /otzar|hebrewbooks|hb:|hebrew:/.test(PROV)) throw new Error("שם ספק שאוצריא פוסלת: " + PROV);
const D = V === "concordance", [NAME, ID, VER, TAG] = INFO[V], REPO = "https://github.com/Hadabadra/KLI-MULON", GH = REPO + "/releases/tag/" + TAG;
if (NAME.length > 14) throw new Error("שם התוסף ארוך מ-14 תווים: " + NAME);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
for (const f of ["manifest.json", "index.html", "background.html", "css", "js", "data", "icon", "shared"]) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
const o = f => path.join(OUT, f), w = (f, s) => fs.writeFileSync(o(f), s);
if (!D) for (const f of ["js/aram.js", "data/aram.js"]) fs.rmSync(o(f));   /* הארמית — בקונקורדנציה בלבד */
/* החלפה בקוד: חייבת להימצא, אחרת הבנייה נעצרת (כדי ששינוי בקוד לא ישבור גרסה בשקט) */
const sub = (f, list) => { let t = fs.readFileSync(o(f), "utf8"); for (const [a, b] of list) { if (!(a instanceof RegExp ? a.test(t) : t.includes(a))) throw new Error(f + ": לא נמצא — " + a); if (a instanceof RegExp) a.lastIndex = 0; t = a instanceof RegExp ? t.replace(a, b) : t.split(a).join(b); } fs.writeFileSync(o(f), t); };
/* ---- נתונים */
const box = { window: {} }; vm.createContext(box);
const load = f => vm.runInContext(rd("data/" + f + ".js").replace(/window\.KK_HS\.p/g, "window.KK_HS.p"), box);
["dict", "common", "mindef", "nirdafim", "forms", "milog", "wikt", "academy", "wikdef", "loaz", "loazdef", "laaz", "hspell", "hspell-1", "hspell-2", "hspell-3", "hspell-4", "hspell-5", "hspell-6", "mh-index", "changelog"].forEach(load);
const W = box.window;
global.window = global.window || {}; require(path.join(ROOT, "js/core.js")); const norm = (global.KK || global.window.KK).norm;
const put = (f, k, v) => w("data/" + f + ".js", "window." + k + "=" + JSON.stringify(v) + ";\n");
const obj = (x, f) => Object.fromEntries(Object.entries(x).filter(([k, v]) => f(k, v)));
const list = (s, f) => String(s).split("|").filter(f).join("|");
function hspell(keep, lemma) {
  let n = 0;
  for (let i = 1; i <= 6; i++) {
    const src = rd(`data/hspell-${i}.js`), a = src.indexOf("["), arr = JSON.parse(src.slice(a, src.lastIndexOf("]") + 1).replace(/,\s*\]$/, "]"));
    const rows = arr.join("|").split("|").filter(l => keep(l.split("\t")[0])).map(l => { n++; return lemma ? lemma(l) : l; });
    const parts = []; for (let j = 0; j < rows.length; j += 4000) parts.push(rows.slice(j, j + 4000).join("|"));
    w(`data/hspell-${i}.js`, "window.KK_HS.p.push(" + JSON.stringify(parts).slice(1, -1) + ");\n");
  }
  return n;
}
const noWikt = () => { put("wikt", "KK_WIKT", ""); put("wikdef", "KK_WIKDEF", {}); put("loaz", "KK_LOAZ", {}); put("loazdef", "KK_LOAZDEF", {}); put("mindef", "KK_MINDEF", obj(W.KK_MINDEF, (k, v) => !/ויקימילון/.test(v[2] || ""))); };
const summary = {};
if (V === "ivrit") {   /* מחזיר את מה שנמחק בסינון, ומסיר את הסינונים שבקוד */
  const X = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, "tools/unfiltered.json.gz"))).toString("utf8")), hid = x => /סונן על ידי/.test(x[0] || "");
  for (const [f, k] of [["academy", "KK_ACADEMY"], ["loaz", "KK_LOAZ"], ["loazdef", "KK_LOAZDEF"], ["wikdef", "KK_WIKDEF"]]) put(f, k, { ...W[k], ...X[f] });
  const all = { ...W.KK_MINDEF, ...X.mindef }, DF = JSON.parse(rd("tools/unfiltered-defs.json"));   /* פירושים למילים שסוננו: tools/fetch_unfiltered_defs.py */
  const md = obj(all, (k, v) => !hid(v)); for (const [k, d] of Object.entries(DF)) if (!md[k]) md[k] = [d, "", "ויקימילון"];
  put("mindef", "KK_MINDEF", md); X.milog = X.milog.concat(Object.keys(all).filter(k => hid(all[k]))); summary.defs = Object.keys(DF).length;
  for (const [f, k] of [["milog", "KK_MILOG"], ["wikt", "KK_WIKT"]]) put(f, k, [...new Set(W[k].split("|").concat(X[f]))].join("|"));
  const back = new Set(X.hspell.map(l => l.split("\t")[0])); summary.hspell = hspell(k => !back.has(k)) + X.hspell.length;
  const h6 = fs.readFileSync(o("data/hspell-6.js"), "utf8"); w("data/hspell-6.js", h6 + "window.KK_HS.p.push(" + JSON.stringify(X.hspell.join("|")) + ");\n");
  sub("js/core.js", [[/\n\s*\["[^"]+", "", "סונן על ידי מערכת[^\n]*?"\](?=,|\];)/g, "\n    [\"\", \"\", \"\", \"\"]"], ["for (const [t, nk, d, src] of ADD_DEF.concat(COM)) {", "for (const [t, nk, d, src] of ADD_DEF.concat(COM)) { if (!t) continue;"], [/const BLOCK_DEF = \[\[.*?\]\];/, "const BLOCK_DEF = [];"], [/const BLOCK_ENC = \/.*?\/;/, "const BLOCK_ENC = /(?!)/;"]]);
  sub("js/app.js", [[/const LZ_BLOCK = new Set\(.*?\);/, "const LZ_BLOCK = new Set();"], [/const BLOCKW = \[.*?\];/, "const BLOCKW = [];"]]);
}
if (V === "otzar") {
  const L = new Set(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, "tools/library-words.txt.gz"))).toString("utf8").split("\n"));
  const direct = new Set(L);   /* ערך הבסיס של צורה שמופיעה בספרייה נשאר גם הוא */
  for (const l of W.KK_HS.p.join("|").split("|")) { const [f, a] = l.split("\t"); if (a && direct.has(norm(f))) for (const x of a.split(",")) { const b = x.slice(0, x.lastIndexOf(":")); if (b !== "=") L.add(norm(b)); } }
  const inL = k => L.has(norm(k));
  for (const [f, k] of [["dict", "KK_DICT"], ["mindef", "KK_MINDEF"], ["academy", "KK_ACADEMY"], ["wikdef", "KK_WIKDEF"], ["loaz", "KK_LOAZ"], ["loazdef", "KK_LOAZDEF"]]) { const r = obj(W[k], inL); summary[f] = Object.keys(W[k]).length + "→" + Object.keys(r).length; put(f, k, r); }
  for (const [f, k] of [["milog", "KK_MILOG"], ["wikt", "KK_WIKT"]]) { const r = list(W[k], inL); summary[f] = W[k].split("|").length + "→" + r.split("|").length; put(f, k, r); }
  summary.hspell = hspell(k => direct.has(norm(k)));
}
if (D) {
  noWikt(); const T = new Set(W.KK_FORMS.split("|").map(l => l.split("~")[0])), inT = k => T.has(norm(k)), roots = new Set(W.KK_FORMS.split("|").map(l => l.split("~")[4]).filter(Boolean)), uf = s => norm(s).replace(/[ךםןףץ]/g, c => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" }[c]));
  const dict = {}; for (const [k, v] of Object.entries(W.KK_DICT)) { if (!inT(k) && !roots.has(uf(k))) continue; const s = v.s.filter(x => x[2] === 'ספר השרשים לרד"ק'); if (s.length) dict[k] = { s, l: [] }; }
  put("dict", "KK_DICT", dict); put("common", "KK_COMMON", W.KK_COMMON.filter(x => inT(x[0])));
  const nir = JSON.parse(JSON.stringify(W.KK_NIR)); for (const k of Object.keys(nir)) nir[k] = nir[k].map(g => [g[0].filter(inT), ...g.slice(1)]).filter(g => g[0].length > 1); put("nirdafim", "KK_NIR", nir);
  put("mindef", "KK_MINDEF", {}); put("milog", "KK_MILOG", ""); put("academy", "KK_ACADEMY", {}); put("laaz", "KK_LAAZ", []); put("seder-hadorot", "KK_SD", {});
  w("data/hamichlol-titles.js", "window.HAMICHLOL_VERSION=\"\";window.HAMICHLOL_TITLES={};window.HAMICHLOL_WORDS=[];\n");
  const mh = {}; for (const [k, a] of Object.entries(W.MH_INDEX)) mh[k] = ["people", "places", "animal", "flora", "domem", "beithamikdash"].includes(k) ? a.filter(ns => (Array.isArray(ns) ? ns : [ns]).some(x => inT(String(x).replace(/\s*\(.*\)\s*/g, "")))) : []; put("mh-index", "MH_INDEX", mh);
  summary.dict = Object.keys(dict).length; summary.tanakh = T.size;
  summary.hspell = hspell(inT, l => { const [f, a] = l.split("\t"); return f + "\t" + a.split(",").map(x => { const i = x.lastIndexOf(":"), b = x.slice(0, i); return (b === "=" || inT(b) ? b : "=") + x.slice(i); }).join(","); });
  w("data/roadmap.js", "window.KK_ROADMAP=" + JSON.stringify("<p>אין כרגע תכנון פתוח. בקשות אפשר לשלוח מכפתור הדיווח.</p>") + ";\n");
}
/* יומן השינויים: של הגרסה עצמה, ובשלוש הלשונות — אחריו היומן של ״לשון הקודש״ */
w("data/changelog.js", "window.KK_CHANGELOG=" + JSON.stringify(LOG[V].map(([v, a]) => `<h4>${v}</h4><ul class="rm">${a.map(x => `<li>${x}</li>`).join("")}</ul>`).join("") + (D ? "" : "<h3>יומן השינויים של ״לשון הקודש״, שממנו נבנתה הגרסה</h3>" + W.KK_CHANGELOG)) + ";\n");
/* ---- קוד וממשק */
const NOLOAZ = [["<button data-m=\"loaz\">", "<button data-m=\"loaz\" style=\"display:none\">"]];
const noWk = [["{ \"אבולוציה\": \"לטינית\", \"אקסיומה\": \"יוונית\" }", "{}"], ["<button class=\"chip\" data-ext=\"wiktionary\">${wkHas(cur.title.replace(/[^\\u05D0-\\u05EA ]/g, \"\")) ? \"ויקימילון — הערך ↗\" : \"ויקימילון (חיפוש) ↗\"}</button>", ""], [/const EXT = \{ wiktionary: .*?, wikisource:/, "const EXT = { wikisource:"], ["[\"ויקימילון\", \"ערכים ונטיות\", \"https://he.wiktionary.org/\"], ", ""], ["[\"w\", \"ויקימילון\"], ", ""], ["מילוג, ויקימילון והאקדמיה ללשון (המילים בלבד)", "מילוג והאקדמיה ללשון (המילים בלבד)"], ["Hspell, מילוג, ויקימילון, האקדמיה)", "Hspell, מילוג, האקדמיה)"]];
/* אודות: במקום ״לשון הקודש״, וקישורים קבועים לגרסה האחרונה של כל אחת משלוש הלשונות */
const VERS = [["nekia", "המאגר המלא, אחרי סינון"], ["otzar", "רק מילים שבספריית אוצריא, אחרי סינון; היא גם בתוך ״עינים למקרא״"], ["ivrit", "כל המאגר, בלי שום סינון. יש בה מילים ופירושים שאינם ראויים"]];
const ABOUT = `<section class="card" id="kkinstead"><h3>במקום התוסף ״לשון הקודש״</h3><p>${V === "ivrit" ? "<b>שימו לב: גרסה זו אינה מסוננת.</b> " : ""}״${NAME}״ ${V === "otzar" ? "יוצא" : "יוצאת"} במקום התוסף ״לשון הקודש״. ״לשון הקודש״ לא היה מסונן, ועל כן המשתמשים מתבקשים להסיר אותו.</p><p>הגרסאות האחרונות בגיטהאב:</p><dl class="feat">${VERS.filter(([k]) => k !== "ivrit" || V === "ivrit").map(([k, d]) => `<dt><button class="chip${k === V ? " pri" : ""}" data-url="${REPO}/releases/tag/${INFO[k][3]}">${INFO[k][0]} ↗</button></dt><dd>${d}${k === V ? " (הגרסה הזאת)" : ""}</dd>`).join("")}</dl></section>`;
sub("js/app.js", [["else if (window.PluginDB) PluginDB.render(document.getElementById(\"kkbook\"));", "else $(\"#kkbook\").remove();"], ["<h2>לשון הקודש</h2>", "<h2>" + NAME + "</h2>"], ["     <section class=\"card\"><h3>מה התוסף עושה</h3>", "     ${HOST ? \"\" : " + JSON.stringify(ABOUT) + "}<section class=\"card\"><h3>מה התוסף עושה</h3>"]]);
sub("index.html", [["<title>לשון הקודש</title>", "<title>" + NAME + "</title>"]]);
const m = JSON.parse(fs.readFileSync(o("manifest.json"), "utf8")); m.id = ID; m.name = NAME; m.version = VER; m.contributes.toolTab.title = NAME;
if (D) {
  const ST = "https://otzaria.org/plugins/6b2c0f5cf912a85d8a80f1b9";
  m.description = "קונקורדנציה לתנ\"ך לפי מילה ושורש, עם מספר המופעים והמקומות; ומילון ארמי־עברי וכל מילות הבבלי והירושלמי. פועל ללא אינטרנט";
  m.contributes.toolTab.order = 312; m.contributes.toolTab.defaultPinned = false;
  const S = m.contributes.startup; S.contextMenuItems[0].label = S.toolbarItems[0].title = S.shortcuts[0].label = "חיפוש בקונקורדנציה"; S.shortcuts[0].key = "ctrl+alt+k";
  S.libraryBooks[0].provider = "hadabadra-concordance-dikduk"; S.searchDialogItems[0].title = "חפש גם בקונקורדנציה"; S.searchDialogItems[0].resultsAction = "פתיחה בקונקורדנציה";
  S.searchFieldActions[0].title = "המילה בקונקורדנציה"; S.searchFieldActions[1].title = "ספר הדקדוק של הקונקורדנציה / ספרי הספרייה";
  sub("index.html", [["<button data-m=\"loaz\">לועזיות</button>", "<button data-m=\"loaz\">ארמית</button>"], ["<script src=\"js/reader.js\"></script>", "<script src=\"js/aram.js\"></script><script src=\"js/reader.js\"></script>"]].concat([["<button data-m=\"read\"", "<button data-m=\"read\" style=\"display:none\""], ["<button data-m=\"books\">", "<button data-m=\"books\" style=\"display:none\">"], ["name:\"לשון הקודש\",store:\"https://otzaria.org/plugins/6ade7923afc55cf35f057cf1\",github:\"https://github.com/Hadabadra/KLI-MULON\"", `name:"${NAME}",store:"${ST}",github:"${GH}"`]]));
  sub("background.html", [["לשון הקודש — רקע", NAME + " — רקע"]]);
  sub("js/core.js", [
    [/for \(const \[t, nk, d, src\] of ADD_DEF\.concat\(COM\)\)/, "for (const [t, nk, d, src] of COM)"],
    ["  const CORE = {};", "  const TNK = new Set(String((typeof window !== 'undefined' && window.KK_FORMS) || '').split('|').map(l => l.split('~')[0])); /* קונקורדנציה: רק מילים מן התנ״ך */\n  const CORE = new Proxy({}, { set(o, k, v) { if (!TNK.size || TNK.has(norm(k))) o[k] = v; return true; } });"]]);
  sub("js/app.js", [   /* הארמית (js/aram.js) במקום הלועזיות */
    ["function showLoaz(more) {", "function showLoaz(more) { if (window.KKAram) return void KKAram.show(more);"],
    ["window.KKA = Object.assign(window.KKA || {}, { D,", "window.KKA = Object.assign(window.KKA || {}, { setMode: m => { mode = m; tabs(); cur = null; }, D,"],
    ["function lookup(text, push = true) {", "function lookup(text, push = true, noAr) { if (window.KKAram && !noAr && !KKAram.inTnk(KK.norm(text)) && !D.find(text)) return KKAram.tryOpen(text, () => lookup(text, push, true)), true;"],
    ["if (isAcr || isAram || !(r.s || []).length) otzDict(", "if (window.KKAram) KKAram.fill(nw, $(\"#otzd\")); if (isAcr || isAram || !(r.s || []).length) otzDict("],
    ["if (!ac.length && !ar.length) return;", "ar.length = 0; if (!ac.length) return;"],
    ["if (!r) return `<div class=\"sense\"><b>", "if (!r) return `<div class=\"sense\" data-arw=\"${esc(t)}\"><b>"],
    ["loaz: [\"כלל: מילים שאולות\", \"מילים שאולות\"]", "loaz: [\"הארמית שבמקרא ובגמרא\", \"הארמית שבמקרא ובגמרא\"]"],
    ["[\"שורשים\", \"כל השורשים,", "[\"ארמית\", \"כל המילים שבתלמוד הבבלי ובתלמוד הירושלמי, עם מספר המופעים והמקום הראשון, והמילונים הארמיים־עבריים שבאוצריא; חיפוש מארמית לעברית ומעברית לארמית\"],\n      [\"שורשים\", \"כל השורשים,"]]);
  sub("js/app.js", noWk.concat([
    ["${online ? `<button class=\"chip\" id=\"omilog\"", "${false ? `<button class=\"chip\" id=\"omilog\""], ["${online ? `<span class=\"note\">קישורים חיצוניים בלבד", "${false ? `<span class=\"note\">קישורים חיצוניים בלבד"], ["${online ? `<button class=\"chip\" data-even=", "${false ? `<button class=\"chip\" data-even="],
    [/const WEBGRAM = \[\[.*?\]\];/, "const WEBGRAM = [];"], [/<button class="chip tg\$\{ST\.wlLz \? " pri" : ""\}" data-wlcol="wlLz"[^>]*>\+ לועזית<\/button>/, ""], ["src: new Set([\"d\", \"a\", \"w\"])", "src: new Set([\"d\", \"t\"])"], ["[\"a\", \"האקדמיה ללשון\"], [\"g\", \"מילוג\"], ", ""], ["[\"d\", \"המילון (עם פירוש)\"]", "[\"d\", \"עם פירוש (רד\\\"ק)\"]"], ["[\"h\", \"כל הנטיות (כ-470 אלף צורות)\"]", ""],
    [/<p>ההגדרות, הנרדפים וראשי התיבות — [\s\S]*?<\/p>/, "<p>המילים, מספר המופעים והמקומות — מנוסח התנ\"ך. הפירושים הקצרים — מספר השרשים לרד\"ק ומטבלת מילים שכיחות של התוסף. הנרדפות — מ״יאיר אור״ ומ״הכרמל״ למלבי\"ם. ניתוח הצורות — Hspell. הארמית — מילות התלמודים שבספריית אוצריא, והמילונים שבאוצריא: פשיטא, שיח ישראל ופירוש אונקלוס על התורה.</p>"],
    [/<b>שימו לב:<\/b> המאגר עדיין בסינון, וייתכנו בו ערכים לא מילוניים, הגדרות כפולות או חסרות\. /, "<b>שימו לב:</b> "],
    ["פירוש וניתוח לשון הקודש · גרסה", "כל מילות התנ\"ך, לפי מילה ולפי שורש · גרסה"], ["gh: \"https://github.com/Hadabadra/KLI-MULON/releases/latest\", store: \"https://otzaria.org/plugins/6ade7923afc55cf35f057cf1\"", `gh: "${GH}", store: "${ST}"`],
    ["https://github.com/Hadabadra/KLI-MULON/releases\"", GH + "\""], ["provider: \"klikodesh-dikduk\"", "provider: \"hadabadra-concordance-dikduk\""],
    ["    [\"פירוש לכל מילה\", \"בחרו מילה בספר — וההסבר מופיע מיד: פירוש, שורש, בניין, ומקומה הראשון בתנ\\\"ך.\"],".trim(), "[\"כל מילה בתנ\\\"ך\", \"בחרו מילה בספר, ותראו כמה פעמים היא מופיעה בתנ\\\"ך, היכן לראשונה, ומה השורש.\"],"],
    ["תוסף: לשון הקודש", "תוסף: " + NAME], ["ברוכים הבאים ל\"לשון הקודש\"", "ברוכים הבאים ל\"" + NAME + "\""], ["התוסף \"לשון הקודש\"", "התוסף \"" + NAME + "\""], ["— לשון הקודש, תוסף", "— " + NAME + ", תוסף"], ["— לשון הקודש</title>", "— " + NAME + "</title>"], ["source: \"לשון הקודש\"", "source: \"" + NAME + "\""], ["plugin: \"לשון הקודש\"", "plugin: \"" + NAME + "\""], ["בתוסף לשון הקודש", "בתוסף " + NAME]]));
}
else {   /* שלוש הלשונות: השם, הקישורים והמזהים של כל גרסה — כדי שדיווחים וייצוא יישאו את השם הנכון */
  const ST = "https://otzaria.org/plugins", ren = s => s.replace(/פירוש וניתוח לשון הקודש/g, "פירוש וניתוח — " + NAME).replace(/https:\/\/otzaria\.org\/plugins\/6ade7923afc55cf35f057cf1/g, ST).replace(/(?<!ל)לשון הקודש/g, NAME);
  m.description = { nekia: "מילון, שורשים, נרדפות ולועזיות; ניתוח משפט וניקוד; כללי הדקדוק וקונקורדנציה לתנ\"ך. המאגר המלא, אחרי סינון. פועל ללא אינטרנט", otzar: "מילון של מילות ספריית אוצריא: פירושים, שורשים, נרדפות, ניתוח משפט, כללי הדקדוק וקונקורדנציה לתנ\"ך. פועל ללא אינטרנט", ivrit: "מילון, שורשים, נרדפות ולועזיות; ניתוח משפט וניקוד; כללי הדקדוק וקונקורדנציה לתנ\"ך. גרסה שאינה מסוננת. פועל ללא אינטרנט" }[V];
  m.contributes.startup = JSON.parse(ren(JSON.stringify(m.contributes.startup))); m.contributes.startup.libraryBooks[0].provider = PROV;
  for (const f of ["index.html", "background.html", "js/reader.js", "js/ideas-a.js"]) w(f, ren(fs.readFileSync(o(f), "utf8")));
  w("js/app.js", fs.readFileSync(o("js/app.js"), "utf8").split(JSON.stringify(ABOUT)).map(ren).join(JSON.stringify(ABOUT)));
  sub("js/app.js", [["https://github.com/Hadabadra/KLI-MULON/releases/latest", GH], ["https://github.com/Hadabadra/KLI-MULON/releases\"", GH + "\""], ["klikodesh-dikduk", PROV]]);
  /* בלי דיווחים: רק כשהגרסה רצה כתוסף בפני עצמו. בתוך ״עינים למקרא״ index.html אינו נטען, והדיווחים עוברים דרך עינים */
  sub("index.html", [["<title>", "<style>[data-rep],#bkrep,#genrep{display:none!important}</style><script>window.KK_NOREP=true;</script><title>"]]);
}
{ const f = "js/hb-final-data.js", t = fs.readFileSync(o(f), "utf8"), i = t.indexOf("{"), H = JSON.parse(t.slice(i, t.lastIndexOf("}") + 1)), S = m.contributes.startup;
  H.name = NAME; H.version = VER; H.links.store = D ? "https://otzaria.org/plugins/6b2c0f5cf912a85d8a80f1b9" : "https://otzaria.org/plugins";
  for (const x of H.items) { const y = [...S.toolbarItems, ...S.contextMenuItems, ...S.searchDialogItems].find(z => z.id === x.id); if (y) x.title = y.title || y.label; }
  H.changelog = LOG[V].map(([v, items]) => ({ v: v.split(" ")[0], d: v.split("— ")[1], items })); w(f, "window.HB_FINAL_DATA = " + JSON.stringify(H) + ";\n"); }
if (m.description.length > 150) throw new Error("תיאור ארוך מ-150 תווים: " + m.description.length);
w("manifest.json", JSON.stringify(m, null, 2) + "\n");
console.log(NAME, m.version, JSON.stringify(summary));
