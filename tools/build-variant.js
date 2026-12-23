/* בונה גרסאות של התוסף מאותו בסיס, עם מאגר שונה. הקוד הראשי אינו משתנה; כל ההתאמות כאן.
     node tools/build-variant.js <filter|nowikt|library|concordance> <תיקיית פלט>
   filter      — המאגר המלא אחרי tools/clean-unsuitable.py
   nowikt      — בלי שום נתון מוויקימילון
   library     — רק מילים שמופיעות בספריית אוצריא (tools/library-words.txt.gz)
   concordance — תוסף ״קונקורדנציה״: רק מילים מן התנ״ך; פירושים רק מספר השרשים לרד״ק ומטבלת המילים השכיחות */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), vm = require("vm");
const [, , V, OUT] = process.argv, ROOT = path.join(__dirname, ".."), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const INFO = { filter: ["לשון הקודש א — מסונן", "milon-klei-kodesh-a"], nowikt: ["לשון הקודש ב — בלי ויקימילון", "milon-klei-kodesh-b"], library: ["לשון הקודש ג — מילות הספרייה", "milon-klei-kodesh-c"], concordance: ["קונקורדנציה", "hadabadra-concordance"] };
if (!INFO[V] || !OUT) { console.error("שימוש: node tools/build-variant.js <" + Object.keys(INFO).join("|") + "> <תיקייה>"); process.exit(1); }
const D = V === "concordance", [NAME, ID] = INFO[V];
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
for (const f of ["manifest.json", "index.html", "background.html", "css", "js", "data", "icon", "shared"]) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
const o = f => path.join(OUT, f), w = (f, s) => fs.writeFileSync(o(f), s);
/* החלפה בקוד: חייבת להימצא, אחרת הבנייה נעצרת (כדי ששינוי בקוד לא ישבור גרסה בשקט) */
const sub = (f, list) => { let t = fs.readFileSync(o(f), "utf8"); for (const [a, b] of list) { if (!(a instanceof RegExp ? a.test(t) : t.includes(a))) throw new Error(f + ": לא נמצא — " + a); if (a instanceof RegExp) a.lastIndex = 0; t = a instanceof RegExp ? t.replace(a, b) : t.split(a).join(b); } fs.writeFileSync(o(f), t); };
/* ---- נתונים */
const box = { window: {} }; vm.createContext(box);
const load = f => vm.runInContext(rd("data/" + f + ".js").replace(/window\.KK_HS\.p/g, "window.KK_HS.p"), box);
["dict", "common", "mindef", "nirdafim", "forms", "milog", "wikt", "academy", "wikdef", "loaz", "loazdef", "laaz", "hspell", "hspell-1", "hspell-2", "hspell-3", "hspell-4", "hspell-5", "hspell-6", "mh-index"].forEach(load);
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
if (V === "nowikt") noWikt();
if (V === "library") {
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
  w("data/changelog.js", "window.KK_CHANGELOG=" + JSON.stringify("<h4>1.0.0 — 23.12.2026</h4><ul class=\"rm\"><li>תוסף חדש: קונקורדנציה לתנ״ך. רק מילים שמופיעות בתנ״ך, מסודרות לפי מילה ולפי שורש, עם מספר המופעים והמקום הראשון.</li></ul>") + ";\n");
  w("data/roadmap.js", "window.KK_ROADMAP=" + JSON.stringify("<p>אין כרגע תכנון פתוח. בקשות אפשר לשלוח מכפתור הדיווח.</p>") + ";\n");
}
/* ---- קוד וממשק */
const NOLOAZ = [["<button data-m=\"loaz\">", "<button data-m=\"loaz\" style=\"display:none\">"]];
const noWk = [["{ \"אבולוציה\": \"לטינית\", \"אקסיומה\": \"יוונית\" }", "{}"], ["<button class=\"chip\" data-ext=\"wiktionary\">${wkHas(cur.title.replace(/[^\\u05D0-\\u05EA ]/g, \"\")) ? \"ויקימילון — הערך ↗\" : \"ויקימילון (חיפוש) ↗\"}</button>", ""], [/const EXT = \{ wiktionary: .*?, wikisource:/, "const EXT = { wikisource:"], ["[\"ויקימילון\", \"ערכים ונטיות\", \"https://he.wiktionary.org/\"], ", ""], ["[\"w\", \"ויקימילון\"], ", ""], ["מילוג, ויקימילון והאקדמיה ללשון (המילים בלבד)", "מילוג והאקדמיה ללשון (המילים בלבד)"], ["Hspell, מילוג, ויקימילון, האקדמיה)", "Hspell, מילוג, האקדמיה)"]];
if (V === "nowikt") { sub("index.html", NOLOAZ); sub("js/app.js", noWk); }
sub("js/app.js", [["else if (window.PluginDB) PluginDB.render(document.getElementById(\"kkbook\"));", "else $(\"#kkbook\").remove();"], ["<h2>לשון הקודש</h2>", "<h2>" + NAME + "</h2>"]]);
sub("index.html", [["<title>לשון הקודש</title>", "<title>" + NAME + "</title>"]]);
const m = JSON.parse(fs.readFileSync(o("manifest.json"), "utf8")); m.id = ID; m.name = NAME; m.contributes.toolTab.title = NAME;
if (D) {
  const GH = "https://github.com/Hadabadra/KLI-MULON/releases/tag/concordance", ST = "https://otzaria.org/plugins";
  m.version = "1.0.0"; m.description = "קונקורדנציה לתנ\"ך: כל מילה וכל שורש, מספר המופעים והמקומות, וכללי הדקדוק. רק מילים מן התנ\"ך. פועל ללא אינטרנט";
  m.contributes.toolTab.order = 312; m.contributes.toolTab.defaultPinned = false;
  const S = m.contributes.startup; S.contextMenuItems[0].label = S.toolbarItems[0].title = S.shortcuts[0].label = "חיפוש בקונקורדנציה"; S.shortcuts[0].key = "ctrl+alt+k";
  S.libraryBooks[0].provider = "hadabadra-concordance-dikduk"; S.searchDialogItems[0].title = "חפש גם בקונקורדנציה"; S.searchDialogItems[0].resultsAction = "פתיחה בקונקורדנציה";
  S.searchFieldActions[0].title = "המילה בקונקורדנציה"; S.searchFieldActions[1].title = "ספר הדקדוק של הקונקורדנציה / ספרי הספרייה";
  sub("index.html", NOLOAZ.concat([["<button data-m=\"read\"", "<button data-m=\"read\" style=\"display:none\""], ["<button data-m=\"books\">", "<button data-m=\"books\" style=\"display:none\">"], ["name:\"לשון הקודש\",store:\"https://otzaria.org/plugins/6ade7923afc55cf35f057cf1\",github:\"https://github.com/Hadabadra/KLI-MULON\"", `name:"${NAME}",store:"${ST}",github:"${GH}"`]]));
  sub("background.html", [["לשון הקודש — רקע", NAME + " — רקע"]]);
  sub("js/core.js", [
    [/for \(const \[t, nk, d, src\] of ADD_DEF\.concat\(COM\)\)/, "for (const [t, nk, d, src] of COM)"],
    ["  const CORE = {};", "  const TNK = new Set(String((typeof window !== 'undefined' && window.KK_FORMS) || '').split('|').map(l => l.split('~')[0])); /* קונקורדנציה: רק מילים מן התנ״ך */\n  const CORE = new Proxy({}, { set(o, k, v) { if (!TNK.size || TNK.has(norm(k))) o[k] = v; return true; } });"]]);
  sub("js/app.js", noWk.concat([
    ["${online ? `<button class=\"chip\" id=\"omilog\"", "${false ? `<button class=\"chip\" id=\"omilog\""], ["${online ? `<span class=\"note\">קישורים חיצוניים בלבד", "${false ? `<span class=\"note\">קישורים חיצוניים בלבד"], ["${online ? `<button class=\"chip\" data-even=", "${false ? `<button class=\"chip\" data-even="],
    [/const WEBGRAM = \[\[.*?\]\];/, "const WEBGRAM = [];"], [/<button class="chip tg\$\{ST\.wlLz \? " pri" : ""\}" data-wlcol="wlLz"[^>]*>\+ לועזית<\/button>/, ""], ["src: new Set([\"d\", \"a\", \"w\"])", "src: new Set([\"d\", \"t\"])"], ["[\"a\", \"האקדמיה ללשון\"], [\"g\", \"מילוג\"], ", ""], ["[\"d\", \"המילון (עם פירוש)\"]", "[\"d\", \"עם פירוש (רד\\\"ק)\"]"], ["[\"h\", \"כל הנטיות (כ-470 אלף צורות)\"]", ""],
    [/<p>ההגדרות, הנרדפים וראשי התיבות — [\s\S]*?<\/p>/, "<p>המילים, מספר המופעים והמקומות — מנוסח התנ\"ך. הפירושים הקצרים — מספר השרשים לרד\"ק ומטבלת מילים שכיחות של התוסף. הנרדפות — מ״יאיר אור״ ומ״הכרמל״ למלבי\"ם. ניתוח הצורות — Hspell.</p>"],
    [/<b>שימו לב:<\/b> המאגר עדיין בסינון, וייתכנו בו ערכים לא מילוניים, הגדרות כפולות או חסרות\. /, "<b>שימו לב:</b> "],
    ["פירוש וניתוח לשון הקודש · גרסה", "כל מילות התנ\"ך, לפי מילה ולפי שורש · גרסה"], ["gh: \"https://github.com/Hadabadra/KLI-MULON/releases/latest\", store: \"https://otzaria.org/plugins/6ade7923afc55cf35f057cf1\"", `gh: "${GH}", store: "${ST}"`],
    ["https://github.com/Hadabadra/KLI-MULON/releases\"", GH + "\""], ["provider: \"klikodesh-dikduk\"", "provider: \"hadabadra-concordance-dikduk\""],
    ["    [\"פירוש לכל מילה\", \"בחרו מילה בספר — וההסבר מופיע מיד: פירוש, שורש, בניין, ומקומה הראשון בתנ\\\"ך.\"],".trim(), "[\"כל מילה בתנ\\\"ך\", \"בחרו מילה בספר, ותראו כמה פעמים היא מופיעה בתנ\\\"ך, היכן לראשונה, ומה השורש.\"],"],
    ["תוסף: לשון הקודש", "תוסף: " + NAME], ["ברוכים הבאים ל\"לשון הקודש\"", "ברוכים הבאים ל\"" + NAME + "\""], ["התוסף \"לשון הקודש\"", "התוסף \"" + NAME + "\""], ["— לשון הקודש, תוסף", "— " + NAME + ", תוסף"], ["— לשון הקודש</title>", "— " + NAME + "</title>"], ["source: \"לשון הקודש\"", "source: \"" + NAME + "\""], ["plugin: \"לשון הקודש\"", "plugin: \"" + NAME + "\""], ["בתוסף לשון הקודש", "בתוסף " + NAME]]));
  sub("js/hb-final-data.js", [["\"name\": \"לשון הקודש\"", "\"name\": \"" + NAME + "\""], [/"version": "[0-9.]+"/, "\"version\": \"1.0.0\""], ["פירוש וניתוח לשון הקודש", "חיפוש בקונקורדנציה"], ["חפש גם בלשון הקודש (מילון וספר הדקדוק)", "חפש גם בקונקורדנציה"]]);
}
w("manifest.json", JSON.stringify(m, null, 2) + "\n");
console.log(NAME, m.version, JSON.stringify(summary));
