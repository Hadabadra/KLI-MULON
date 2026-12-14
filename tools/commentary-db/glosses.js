// ⚠️ ניסוי 14/12/2026 — לא מחובר לשחרור. דגימה הראתה שהמילונים הכלליים נותנים כאן מובן של ימינו או ניתוח שגוי (״צדיק — מנהיג חסידי״, ״בטח — טח״, ״הארץ — עיתון״);
// כשמגבילים לפירושי התוסף עצמו נשארות ~5,700 מילים, רובן מילות יחס. ממתין למנוע הוראות המילה (#133). ר׳ #168.
// KLI #168 — ״לשון הקודש כמפרש״: לכל פסוק בתנ״ך — פירוש קצר למילותיו, ממאגרי התוסף (אותו מנוע כמו בתוסף).
// קלט: tanakh.json (״Tanach with Text Only״ מספריא, נחלת הכלל: {ספר: [[פסוק…]…]}). פלט: JSON לשלב ה-SQLite (build.py).
//   node tools/commentary-db/glosses.js <tanakh.json> <out.json>
const fs = require('fs'), vm = require('vm');
const ctx = { console }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
for (const f of ['data/dict.js', 'data/forms.js', 'data/hspell.js', 'data/hspell-1.js', 'data/hspell-2.js', 'data/hspell-3.js', 'data/hspell-4.js', 'data/hspell-5.js', 'data/hspell-6.js',
  'data/milog.js', 'data/wikt.js', 'data/academy.js', 'data/mindef.js', 'data/wikdef.js', 'js/core.js'])
  vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
vm.runInContext('var D=new KK.Dict(window.KK_DICT).useLex(new KK.Lex({forms:window.KK_FORMS,hs:window.KK_HS,milog:window.KK_MILOG,wikt:window.KK_WIKT,academy:window.KK_ACADEMY}));', ctx);
const look = w => vm.runInContext('(function(w){const r=D.lookup(w);return r?{n:r.title,s:r.s||[]}:null})(' + JSON.stringify(w) + ')', ctx);
// מילים קטנות ושכיחות שאין טעם לפרש בכל פסוק
const SKIP = new Set(('את ואת אשר כי על אל לא ולא גם הנה הוא היא הם הן אני אנכי אתה כל וכל לכל מן עד עם או אם כן לו לה להם לך לי בו בה בם ' +
  'זה זאת וזה ויאמר אמר ויהי והיה היה יהיה ה\' יהוה אלהים כה לאמר').split(' '));
const ARAM_BOOKS = new Set(['דניאל', 'עזרא']);
const cache = new Map();
// עדיפות המקורות: התוסף עצמו (מילות היסוד, תיקונים, דיווחים) ← מילון עברי ← רד״ק. ״המכלול״ (אנציקלופדיה,
// לשון ימינו — ״הארץ — עיתון״) אינו מקור לפירוש פסוק, ולכן אינו נכנס כאן.
const RANK = s => /המכלול|ויקיפדיה|האקדמיה/.test(s) ? 99 : /התוסף|דיווח|רס"ג/.test(s) ? 0 : /מילון עברי/.test(s) ? 1 : /רד"ק/.test(s) ? 2 : /ארמי/.test(s) ? 3 : 4;
const PRE = 'והבכלמש';
function gloss(w, aram){
  const k = w + (aram ? '|a' : '');
  if (cache.has(k)) return cache.get(k);
  let out = null;
  // המילה עצמה, ואם אין לה פירוש — בלי אות שימוש אחת או שתיים בראשה (והארץ ← הארץ ← ארץ)
  const forms = [w];   // בלי הסרת אותיות שימוש: ״בטח״ ← ״טח״ יצא שגוי
  let cands = [];
  for (const f of forms){
    const r = look(f); if (!r) continue;
    // רק פירוש של המילה הזו עצמה: צורת הבסיס (בלי ניקוד) זהה לצורה שחיפשנו — לא ״ניחוש שורש״ של המנוע
    const nk = x => String(x || '').replace(/[\u0591-\u05C7]/g, '').replace(/[^\u05D0-\u05EA]/g, '').replace(/[ךםןףץ]$/, c => ({ ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' })[c]);
    cands = r.s.filter(s => s && s[1] && s[0] && nk(s[0]) === nk(f) && !/רד"ק/.test(s[2] || '') && RANK(s[2] || '') < 99 && !/צורת המילה|ניתוחים אפשריים|לא הוכנס פירוש/.test((s[2] || '') + ' ' + s[1]) && (aram || !/ארמי/.test(s[2] || '')));
    if (cands.length) break;
  }
  {
    // מילה שיש לה כמה מובנים שונים במילון (מנחות — מסכת / מנוחה) — אין לנו דרך לדעת איזה מהם בפסוק; מדלגים,
    // אלא אם יש פירוש מהתוסף עצמו (מילות היסוד, תיקון, דיווח משתמש), שנכתב למילה במקרא.
    cands.sort((a, b) => RANK(a[2] || '') - RANK(b[2] || ''));
    const s = (cands.length && RANK(cands[0][2] || '') === 0) ? cands[0] : null;   // רק מה שנכתב בתוסף למילה במקרא — בדיקת דוגמאות הראתה שמילון כללי נותן כאן מובן של ימינו (״צדיק — מנהיג חסידי״)
    if (s){
      let t = String(s[1]).replace(/\s+/g, ' ').trim();
      if (t.length > 90) t = t.slice(0, 90).replace(/\s\S*$/, '') + '…';
      out = { base: String(s[0] || '').trim(), t, src: String(s[2] || '').split('·')[0].trim() };
    }
  }
  cache.set(k, out); return out;
}
const T = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), out = {};
let n = 0, g = 0;
for (const [book, chs] of Object.entries(T)){
  out[book] = [];
  chs.forEach((vs, ci) => vs.forEach((txt, vi) => {
    const words = String(txt).replace(/<[^>]*>/g, ' ').replace(/[׀־]/g, ' ').replace(/[^א-ת ]/g, ' ').split(/\s+/).filter(Boolean);
    const seen = new Set(), items = [];
    for (const w of words){
      if (SKIP.has(w) || w.length < 2 || seen.has(w)) continue; seen.add(w);
      const x = gloss(w, ARAM_BOOKS.has(book)); n++;
      if (x){ items.push([w, x.base, x.t, x.src]); g++; }
    }
    if (items.length) out[book].push([ci + 1, vi + 1, items]);
  }));
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log('words', n, 'glossed', g, 'unique', cache.size);
