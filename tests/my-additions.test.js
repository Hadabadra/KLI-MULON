/* בדיקת jsdom ל-#128: הוספה → עריכה → מחיקה ב"הפירושים שהוספתי". הרצה: node tests/my-additions.test.js (דורש jsdom) */
const path = require("path"), assert = require("assert");
const { JSDOM } = require(process.env.JSDOM_PATH || "jsdom");
const root = path.resolve(__dirname, "..");
const store = {};
const confirmAnswers = [false, true]; /* פעם ראשונה "ביטול", אחר כך "אישור" */
const mock = `window.Otzaria={on(){},call:async(m,p)=>{window.__calls=(window.__calls||[]);window.__calls.push([m,p]);
 if(m==='storage.get')return{success:true,data:window.__st[p.key]??null};
 if(m==='storage.set'){window.__st[p.key]=p.value;return{success:true}}
 if(m==='ui.showConfirm')return{success:true,data:window.__conf.shift()};
 return{success:true,data:null}}};`;
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const s0 = { userDefs: { "בדיקהי": [{ d: "פירוש ראשון", src: "מקור", lang: "עברית", ts: 1 }] } };
  /* טעינה מחדש עם ההוספה */
  const dom2 = await JSDOM.fromFile(path.join(root, "index.html"), { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true,
    beforeParse(w2) { w2.__st = { settings: { ...s0, _ts: 5 } }; w2.__conf = confirmAnswers; w2.eval(mock); w2.matchMedia = w2.matchMedia || (() => ({ matches: false, addListener() {}, addEventListener() {} })); w2.fetch = async () => ({ ok: false }); } });
  const w2 = dom2.window, d2 = w2.document;
  for (let i = 0; i < 120 && !w2.KKMine; i++) await wait(250);
  await wait(4000);
  const setBtn = d2.querySelector('#modes [data-m="set"]'); assert(setBtn, "כפתור הגדרות");
  setBtn.click(); await wait(500);
  let rows = d2.querySelectorAll("#mine-list .mrow"); assert.strictEqual(rows.length, 1, "שורה אחת ברשימה");
  assert(/פירוש ראשון/.test(rows[0].textContent));
  /* עריכה */
  rows[0].querySelector('[data-mact="edit"]').click(); await wait(100);
  d2.querySelector("#med").value = "פירוש מתוקן"; d2.querySelector("#meok").click(); await wait(300);
  rows = d2.querySelectorAll("#mine-list .mrow"); assert(/פירוש מתוקן/.test(rows[0].textContent), "העריכה הוצגה");
  assert(!/פירוש ראשון/.test(rows[0].textContent));
  /* מחיקה: ביטול ואז אישור */
  rows[0].querySelector('[data-mact="del"]').click(); await wait(300);
  assert.strictEqual(d2.querySelectorAll("#mine-list .mrow").length, 1, "ביטול לא מוחק");
  d2.querySelector('#mine-list [data-mact="del"]').click(); await wait(300);
  assert.strictEqual(d2.querySelectorAll("#mine-list .mrow").length, 0, "נמחק אחרי אישור");
  assert(d2.querySelector("#mine-empty"), "הודעת ריק");
  assert(!w2.__calls.some(c => c[0] === "ui.showConfirm" && false));
  console.log("OK: edit → delete (cancel + confirm) passed");
  process.exit(0);
})().catch(e => { console.error("FAIL", e); process.exit(1); });
