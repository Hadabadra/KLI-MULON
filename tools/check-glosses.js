// בדיקת רגרסיה ל-#116 (https://github.com/Hadabadra/KLI-MULON/issues/116):
// מילה ששורותיה הן רק "צורת המילה (התוסף)" אינה נחשבת כבעלת פירוש, ולכן הפירוש הקצר
// (ויקימילון/לועזית) מוצג לה. רץ ב-CI לפני פרסום לחנות; נכשל אם הלוגיקה נשברה.
// שימוש: node tools/check-glosses.js   (מתיקיית הריפו)
const fs = require('fs'), vm = require('vm');
const app = fs.readFileSync('js/app.js', 'utf8'), fail = [];
const must = [
  [/const realS = e => \(\(e && e\.s\) \|\| \[\]\)\.filter\(x => !\/\^צורת המילה\//, 'realS מסנן את שורות "צורת המילה"'],
  [/const hasReal = n => realS\(D\.map\.get\(n\)\)\.length > 0;/, 'hasReal משתמש ב-realS'],
  [/if \(hasReal\(r\.n\) \|\| realS\(r\)\.length > 0\) return null;/, 'minDef משתמש ב-realS'],
  [/const WDF = w => \{ const W = window\.KK_WIKDEF \|\| \{\}, L = window\.KK_LOAZDEF \|\| \{\}/, 'הפירוש הלועזי מגיע לכרטיס "פירוש קצר" דרך minDef (#116, #120)'],
  [/D\.virtual = \(orig => function \(w\) \{[^\n]*\n(?:[^\n]*\n)?[^\n]*minDef\(v\)/, 'מילה עם "פירוש קצר" — בלי ״מילה שאינה במאגר הפירושים״ (#224, 4.29.0)'],
];
for (const [re, what] of must) if (!re.test(app)) fail.push('חסר: ' + what);
const c = { console }; c.window = c; vm.createContext(c);
for (const f of fs.readFileSync('index.html', 'utf8').match(/src="data\/[^"]+"/g).map(s => s.slice(5, -1))) { try { vm.runInContext(fs.readFileSync(f, 'utf8'), c); } catch (e) {} }
vm.runInContext(fs.readFileSync('js/core.js', 'utf8'), c);
const rs = (app.match(/const realS = [^\n]+/) || [''])[0];
const r = vm.runInContext(`(()=>{${rs}
  const D=new KK.Dict(window.KK_DICT).useLex(new KK.Lex({forms:window.KK_FORMS,hs:window.KK_HS,milog:window.KK_MILOG,wikt:window.KK_WIKT,academy:window.KK_ACADEMY}));
  const out={words:0,shown:0,own:0,hidden:[]};
  for(const w of Object.keys(window.KK_LOAZDEF||{})){out.words++;const e=D.find(w)||D.lookup(w);if(!e)continue;const rl=realS(e);
    if(!rl.length)out.shown++; else if(rl.every(x=>!String(x[1]||'').trim()))out.hidden.push(w); else out.own++;}
  const sd=D.get('סדו"ע');out.sdou=!!sd&&sd.s.some(x=>/עמורה/.test(x[1]))&&!sd.s.some(x=>/עומרה/.test(x[1])); /* #227 */
  const t=D.find('דיקטטורה')||D.lookup('דיקטטורה');out.dict=!!t&&realS(t).length===0&&!!window.KK_LOAZDEF['דיקטטורה'];
  return out})()`, c);
if (!r.sdou) fail.push('סדו"ע: תיקון FIX_DEF (#227) לא חל');
if (!r.dict) fail.push('דיקטטורה: הפירוש הקצר לא היה מוצג');
if (r.hidden.length) fail.push(r.hidden.length + ' מילים עם פירוש קצר מוסתר (שורות ריקות): ' + r.hidden.slice(0, 10).join(', '));
console.log(`פירושים לועזיים: ${r.words} — מוצג פירוש קצר ${r.shown}, יש פירוש מלא ${r.own}, מוסתרים ${r.hidden.length}`);
/* 4.35.0 (madaei#1167–#1174): טבלת המילים השכיחות — מסונכרנת עם המקור, והמילים שדווחו נמצאות בה */
{ const w = { window: {} }; vm.runInNewContext(fs.readFileSync('data/common.js', 'utf8'), w); const C = w.window.KK_COMMON, js = new Set(C.map(x => x.join('|')));
  const txt = fs.readFileSync('tools/common-words.txt', 'utf8').split('\n').filter(l => l.trim() && l[0] !== '#'), miss = txt.filter(l => !js.has(l));
  if (miss.length || js.size !== new Set(txt).size) fail.push('data/common.js אינו מעודכן — להריץ python3 tools/build_common.py');
  for (const x of ['גבוה', 'פתח', 'משכן', 'קבעת', 'אמלתרא', 'מבוי']) if (!C.some(r => r[0] === x)) fail.push('חסר בטבלת המילים השכיחות: ' + x); }
if (fail.length) { console.error('::error::' + fail.join(' | ')); process.exit(1); }
console.log('בדיקת #116 עברה');
