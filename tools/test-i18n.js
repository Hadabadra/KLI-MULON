const fs = require('fs');
const path = require('path');
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); }
catch (e) { console.log('SKIP: jsdom is not installed'); process.exit(0); }

const REPO = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
const en = fs.readFileSync(path.join(REPO, 'js', 'i18n-en.js'), 'utf8');
const i18n = fs.readFileSync(path.join(REPO, 'js', 'i18n.js'), 'utf8');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function boot({ locale, stored, navigatorLang }) {
  const vc = new VirtualConsole();
  const dom = new JSDOM(html, { url: 'http://localhost/plugin/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  if (stored) w.localStorage.setItem('kli-lang', stored);
  if (locale) {
    w.Otzaria = { _ev: {}, on(name, cb) { (this._ev[name]=this._ev[name]||[]).push(cb); }, call: async () => ({ data: { locale } }) };
  }
  Object.defineProperty(w.navigator, 'language', { value: navigatorLang || 'en-US', configurable: true });
  w.eval(en); w.eval(i18n);
  return w;
}

(async () => {
  let w = boot({ locale: 'en-US', navigatorLang: 'he-IL' });
  await wait(80);
  let d = w.document;
  ok(d.documentElement.getAttribute('lang') === 'en', 'auto + English Otzaria -> lang=en');
  ok(d.documentElement.getAttribute('dir') === 'ltr', 'auto + English Otzaria -> dir=ltr');

  w = boot({ locale: 'he-IL', navigatorLang: 'en-US' });
  await wait(80);
  ok(w.document.documentElement.getAttribute('lang') === 'he', 'auto + Hebrew Otzaria -> Hebrew');

  w = boot({ stored: 'en', navigatorLang: 'he-IL' });
  await wait(80);
  ok(w.document.documentElement.getAttribute('lang') === 'en', 'stored en -> English');

  w = boot({ stored: 'he' });
  await wait(80);
  await w.KLI_I18N.setChoice('en');
  await wait(40);
  ok(w.document.documentElement.getAttribute('lang') === 'en', 'manual en applies in place');

  w = boot({ stored: 'en' });
  await wait(80);
  await w.KLI_I18N.setChoice('he');
  await wait(40);
  ok(w.document.documentElement.getAttribute('lang') === 'he', 'manual he applies in place');

  console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();