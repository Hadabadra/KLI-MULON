/* כתבן — the dictation tab (תמלול). Ported from the KolScribe (קול סופר)
 * Otzaria plugin; the shell around it is js/katvan.js.
 *
 * Otzaria does not let plugins use the microphone, so the listening and the
 * speech recognition happen in the KolScribe desktop app, which
 * serves a small local API on 127.0.0.1:47321. This page is its front end
 * inside Otzaria: it starts/stops live dictation, hands over audio files the
 * user picks, shows the transcript as it arrives, lets the user search the
 * library for anything that was said, and (app 1.5+) runs the app's AI
 * actions — clean up, polish, custom prompts, title, summary — on the whole
 * transcript or on selected lines.
 *
 * Classic script on purpose: WebView2 cannot load ES modules from file://.
 */
(function () {
  'use strict';

  var API = 'http://127.0.0.1:47321';
  var CLIENT = 'otzaria-plugin';
  var AUDIO_EXT = ['mp3', 'wav', 'm4a', 'ogg', 'opus', 'oga', 'flac', 'aac', 'wma', 'webm', 'mp4', 'amr', '3gp'];

  var $ = function (id) { return document.getElementById(id); };
  var PREF_TS = 'hlt-plugin.showTimestamps';
  var PREF_WORDS = 'hlt-plugin.fileWords'; // 1.1: the word lists for files
  function readStr(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function writeStr(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* convenience only */ } }
  function readPref(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch (e) { return d; } }
  function writePref(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* convenience only */ } }

  // Languages and models offered by KolScribe 1.2+ (keep in sync
  // with the app's web/engines/engines.js).
  // 1.5: Qwen-ASR (Hebrew and English) joins; Zipformer is the only model
  // that truly streams — the others show a live preview and settle per sentence.
  var W = ['whistle', 'parakeet-redux'], P = ['parakeet-redux'];
  var LANGS = [
    { code: 'he', he: 'עברית', en: 'Hebrew', models: ['zipformer-he', 'qwen-asr-he'] },
    { code: 'auto', he: 'זיהוי אוטומטי', en: 'Auto-detect', models: W },
    { code: 'en', he: 'אנגלית', en: 'English', models: ['moonshine-medium-en', 'qwen-asr-he', 'whistle', 'parakeet-redux'] },
    { code: 'de', he: 'גרמנית', en: 'German', models: W },
    { code: 'fr', he: 'צרפתית', en: 'French', models: W },
    { code: 'es', he: 'ספרדית', en: 'Spanish', models: W },
    { code: 'it', he: 'איטלקית', en: 'Italian', models: W },
    { code: 'nl', he: 'הולנדית', en: 'Dutch', models: W },
    { code: 'pl', he: 'פולנית', en: 'Polish', models: W },
    { code: 'pt', he: 'פורטוגזית', en: 'Portuguese', models: P },
    { code: 'ru', he: 'רוסית', en: 'Russian', models: P },
    { code: 'uk', he: 'אוקראינית', en: 'Ukrainian', models: P },
    { code: 'cs', he: 'צ׳כית', en: 'Czech', models: P },
    { code: 'sk', he: 'סלובקית', en: 'Slovak', models: P },
    { code: 'hu', he: 'הונגרית', en: 'Hungarian', models: P },
    { code: 'ro', he: 'רומנית', en: 'Romanian', models: P },
    { code: 'bg', he: 'בולגרית', en: 'Bulgarian', models: P },
    { code: 'el', he: 'יוונית', en: 'Greek', models: P },
    { code: 'hr', he: 'קרואטית', en: 'Croatian', models: P },
    { code: 'sl', he: 'סלובנית', en: 'Slovenian', models: P },
    { code: 'sv', he: 'שוודית', en: 'Swedish', models: P },
    { code: 'da', he: 'דנית', en: 'Danish', models: P },
    { code: 'fi', he: 'פינית', en: 'Finnish', models: P },
    { code: 'et', he: 'אסטונית', en: 'Estonian', models: P },
    { code: 'lv', he: 'לטבית', en: 'Latvian', models: P },
    { code: 'lt', he: 'ליטאית', en: 'Lithuanian', models: P },
    { code: 'mt', he: 'מלטית', en: 'Maltese', models: P },
  ];
  var MODEL_NAMES = {
    'qwen-asr-he': { he: 'Qwen-ASR (עברית)', en: 'Qwen-ASR (Hebrew)' },
    'moonshine-medium-en': { he: 'Moonshine (אנגלית)', en: 'Moonshine (English)' },
    'zipformer-he': { he: 'Zipformer — עברית', en: 'Zipformer (Hebrew)' },
    whistle: { he: 'Whistle', en: 'Whistle' },
    'parakeet-redux': { he: 'Parakeet Redux', en: 'Parakeet Redux' },
  };
  var STREAMING = { 'zipformer-he': true, 'moonshine-medium-en': true };
  // 1.5 (app 2.1): the Hebrew models the plugin offers; the default is the
  // first one installed in the app. Models the app keeps for itself are not
  // offered here (the app refuses them to plugins).
  var HE_MODELS = ['zipformer-he', 'qwen-asr-he'];
  function isInstalled(id) { var m = S.models[id]; return !!m && (m.source === 'built-in' || m.source === 'downloaded'); }
  function knowsModels() { return Object.keys(S.models).length > 0; }
  function heDefault() {
    for (var i = 0; i < HE_MODELS.length; i++) if (isInstalled(HE_MODELS[i])) return HE_MODELS[i];
    return HE_MODELS[0];
  }
  function noHebrewModel() { return knowsModels() && !HE_MODELS.some(isInstalled); }
  // The model to use for a language: the app's current one when the plugin
  // offers it, otherwise the plugin's default.
  function modelFor(lang) {
    var li = langInfo(lang);
    if (S.model && li.models.indexOf(S.model) >= 0) return S.model;
    return lang === 'he' ? heDefault() : li.models[0];
  }
  function langInfo(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return LANGS[0];
  }

  // AI actions of the app (docs/v1.5-contract.md "AI"). The prompts live in
  // the app; the plugin only names the action.
  var ACTION_LABELS = {
    'quick-clean': 'ניקוי מהיר', 'full-clean': 'ניקוי מלא',
    cleanup: 'ניקוי · התמלול בלבד', 'cleanup-speech': 'ניקוי · כל הדיבור',
    title: 'כותרת', summary: 'סיכום', bullets: 'נקודות עיקריות',
  };
  var TASK_NAMES = { polish: 'ליטוש', ask: 'שאלה', custom: 'הנחיה' };
  // App 2.1 AI features (GET /api/plugin/ai "features"); older apps get the old actions.
  function aiHas(f) { return !!(S.ai.features && S.ai.features[f]); }
  function pi(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var POLISH = [
    { style: 'formal', he: 'רשמי', ico: pi('<path d="M3 21h18M5 21V10M19 21V10M9.5 21V10M14.5 21V10M2.5 10 12 4l9.5 6z"/>') },
    { style: 'concise', he: 'תמציתי', ico: pi('<path d="M4 7h16M4 12h10M4 17h5"/>') },
    { style: 'friendly', he: 'ידידותי', ico: pi('<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>') },
    { style: 'professional', he: 'מקצועי', ico: pi('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>') },
    { style: 'academic', he: 'אקדמי', ico: pi('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>') },
    { style: 'torah', he: 'סגנון תורני', ico: pi('<path d="M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2zM22 5h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z"/>') },
    { style: 'simple', he: 'פשוט וברור', ico: pi('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16 10"/>') },
    { style: 'bullets', he: 'רשימת נקודות', ico: pi('<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>') },
    { style: 'email', he: 'מייל', ico: pi('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>') },
  ];
  // Results of these actions can be written back line by line (when the
  // result has exactly one line per source line).
  function lineWise(run) {
    if (run.action === 'cleanup' || run.action === 'cleanup-speech' || run.action === 'quick-clean' ||
      run.action === 'full-clean' || run.action === 'custom') return true;
    return run.action === 'polish' && run.style !== 'bullets' && run.style !== 'email';
  }

  // ------------------------------------------------------------------ state
  var S = {
    booted: false,
    paused: false,
    connected: false,
    pageReady: false,
    seq: 0,
    engine: 'idle',
    recording: false,
    busy: '',
    status: '',
    job: null,
    tab: 'live',
    lines: [],          // {id, text, at, offset, source, job}
    lineEls: {},        // id -> element
    jobNames: {},       // job id -> file name
    lastJob: null,      // job of the last rendered line (for separators)
    liveEl: null,
    loopRunning: false,
    showTs: readPref(PREF_TS, true),
    features: {},       // what the app supports (1.2+: config, edit, show; 1.5+: ai, library)
    models: {},         // id -> {source, approxMB, usable}
    model: '',          // current model / language reported by the app
    language: '',
    helloAt: 0,
    sel: {},            // selected line ids
    lastPick: -1,       // index of the last line picked (shift-click ranges)
    scope: 'all',
    ai: { configured: false, provider: '', model: '', prompts: [], known: false, tasks: {}, features: {} },
    run: null,          // the current/last AI run
    blocks: [],         // AI results inserted into the transcript {id, label, text}
    title: '',          // last AI title (used as the save file name)
    cleanRules: null,   // 1.2 (app 2.10): {ownHe, ownEn, prefix, doubled}: what the app's rules use
    autoClean: null,    // 1.1 (app 2.4): {he, en} "Clean up after each dictation" ('off' | 'rules' | 'quick' | 'full')
    words: readStr(PREF_WORDS, 'settings'), // 1.1: word lists for a file: 'settings', 'none' or 'he,en,custom'
  };

  // ------------------------------------------------------------------ theme
  function hexToRgba(hex, alpha) {
    if (typeof hex !== 'string' || hex.charAt(0) !== '#' || hex.length < 7) return null;
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }
  var THEME_ROLES = {
    primary: '--color-primary', onPrimary: '--color-on-primary',
    primaryContainer: '--color-primary-container', onPrimaryContainer: '--color-on-primary-container',
    secondary: '--color-secondary', onSecondary: '--color-on-secondary',
    secondaryContainer: '--color-secondary-container', onSecondaryContainer: '--color-on-secondary-container',
    tertiary: '--color-tertiary', onTertiary: '--color-on-tertiary',
    tertiaryContainer: '--color-tertiary-container', onTertiaryContainer: '--color-on-tertiary-container',
    surface: '--color-surface', onSurface: '--color-on-surface', onSurfaceVariant: '--color-on-surface-variant',
    surfaceContainerLowest: '--color-surface-container-lowest', surfaceContainerLow: '--color-surface-container-low',
    surfaceContainer: '--color-surface-container', surfaceContainerHigh: '--color-surface-container-high',
    surfaceContainerHighest: '--color-surface-container-highest',
    error: '--color-error', onError: '--color-on-error',
    errorContainer: '--color-error-container', onErrorContainer: '--color-on-error-container',
    outline: '--color-outline', outlineVariant: '--color-outline-variant',
    inverseSurface: '--color-inverse-surface', onInverseSurface: '--color-on-inverse-surface',
    shadow: '--color-shadow', scrim: '--color-scrim',
  };
  function applyTheme(theme) {
    if (!theme || !theme.colorScheme) return;
    var cs = theme.colorScheme, root = document.documentElement.style;
    Object.keys(THEME_ROLES).forEach(function (k) { if (cs[k]) root.setProperty(THEME_ROLES[k], cs[k]); });
    // Older hosts send no outlineVariant / surface containers: derive them.
    if (!cs.outlineVariant && cs.outline) root.setProperty('--color-outline-variant', hexToRgba(cs.outline, 0.35) || cs.outline);
    if (!cs.surfaceContainerLow && cs.surface) root.setProperty('--color-surface-container-low', cs.surface);
    if (!cs.surfaceContainerLowest && cs.surface) root.setProperty('--color-surface-container-lowest', cs.surface);
    if (!cs.surfaceContainer && cs.surfaceContainerHigh) root.setProperty('--color-surface-container', cs.surfaceContainerHigh);
    var p = hexToRgba(cs.primary, 0.12), s = hexToRgba(cs.secondary, 0.12), e = hexToRgba(cs.error, 0.12);
    if (p) root.setProperty('--color-primary-subtle', p);
    if (s) root.setProperty('--color-secondary-subtle', s);
    if (e) root.setProperty('--color-error-subtle', e);
    document.body.classList.toggle('dark-mode', theme.mode === 'dark');
    var t = theme.typography;
    if (t) {
      if (t.uiFontFamily) root.setProperty('--font-ui', "'" + t.uiFontFamily + "', system-ui, sans-serif");
      if (t.fontFamily) root.setProperty('--font-main', "'" + t.fontFamily + "', 'David', serif");
      if (t.fontSize) root.setProperty('--font-size-base', t.fontSize + 'px');
      if (t.lineHeight) root.setProperty('--line-height', String(t.lineHeight));
    }
  }

  // ------------------------------------------------------------------ helpers
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  // Bidi-isolate a user-supplied name (file names mix Hebrew and Latin).
  function iso(s) { return '\u2068' + s + '\u2069'; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function fmtOffset(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? h + ':' + pad(m, 2) + ':' + pad(s, 2) : m + ':' + pad(s, 2);
  }
  function fmtClock(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2);
  }
  function lineLabel(l) { return l.source === 'file' ? fmtOffset(l.offset) : fmtClock(l.at); }
  function langName(code) { return langInfo(code).he; }
  function uiEn() { return !!(window.__hltI18n && window.__hltI18n.lang() === 'en'); }
  function linesCount(n) { return n === 1 ? 'שורה אחת' : n + ' שורות'; }

  function request(path, opts) {
    opts = opts || {};
    var req = {
      url: API + path,
      method: opts.method || 'GET',
      headers: { 'X-HLT-Client': CLIENT, 'Content-Type': 'application/json' },
      timeoutMs: opts.timeoutMs || 15000,
    };
    if (opts.body !== undefined) req.body = JSON.stringify(opts.body);
    return stream(req);
  }

  // Otzaria's network.fetchStream answers in more than one shape: an async
  // iterable, a promise of one, { data: iterable }, or { success: false } when
  // the request is refused. Iterating the promise itself throws a TypeError
  // that looked like "the app is not running", so normalize every shape here.
  function netError(err) {
    var msg = (err && (err.message || err.body || err.code)) || '';
    var e = new Error(String(msg || 'network error'));
    e.code = /permission|allowlist|not allowed|denied|forbidden|הרשא/i.test(msg) ? 'denied' : 'unreachable';
    return e;
  }
  function stream(req) {
    var raw, inner = null;
    try { raw = Otzaria.call('network.fetchStream', req); } catch (e) { raw = Promise.reject(e); }
    async function open() {
      var it = raw;
      var isIt = function (x) { return !!x && typeof x[Symbol.asyncIterator] === 'function'; };
      if (!isIt(it) && it && typeof it.then === 'function') it = await it;
      if (!isIt(it) && it && it.success === false) throw netError(it.error || it);
      if (!isIt(it) && it && isIt(it.data)) it = it.data;
      if (!isIt(it)) throw netError({ message: 'no stream' });
      return it[Symbol.asyncIterator]();
    }
    var iter = {
      next: async function () {
        try {
          if (!inner) inner = await open();
          var r = await inner.next();
          if (!r.done && r.value && r.value.type === 'error') throw netError(r.value.error || r.value);
          return r;
        } catch (e) {
          if (!e.code) { var n = netError(e); n.code = 'unreachable'; throw n; }
          throw e;
        }
      },
      return: async function () {
        try { if (inner && typeof inner.return === 'function') await inner.return(); } catch (e) { /* best effort */ }
        return { done: true, value: undefined };
      },
    };
    iter[Symbol.asyncIterator] = function () { return iter; };
    return iter;
  }

  // One HTTP request to the desktop app through Otzaria's network bridge.
  // Returns { status, json, text }.
  async function api(path, opts) {
    var status = 0, text = '';
    for await (var c of request(path, opts)) {
      if (c.type === 'response') status = c.status;
      else if (c.type === 'data') text += c.body;
    }
    var json = null;
    try { json = JSON.parse(text); } catch (e) { /* NDJSON or empty */ }
    // KolScribe English does not serve Otzaria (pluginGuard answers 403).
    if (status === 403 && json && /not supported/i.test(json.message || '')) {
      var err = new Error(json.message); err.code = 'edition'; throw err;
    }
    return { status: status, json: json, text: text };
  }

  // Why the app cannot be reached, in words the user can act on.
  function connReason() {
    if (S.netError === 'denied') return 'אוצריא חוסמת לתוסף את הגישה לאפליקציה שבמחשב. אשרו לתוסף ״גישה לרשת המקומית״ בהגדרות התוספים של אוצריא, ונסו שוב.';
    if (S.netError === 'edition') return 'הגרסה האנגלית KolScribe English אינה עובדת עם אוצריא. התקינו את קול סופר (הגרסה הרגילה) — הקישורים למטה.';
    return '';
  }
  function noConnection(e) {
    S.netError = (e && e.code) || 'unreachable';
    setConnected(false);
    render();
    toast(connReason() || 'אין חיבור לאפליקציית התמלול — ודאו שקול סופר פועלת במחשב');
  }

  function errorMessage(res) {
    var code = res && res.json && res.json.error;
    if (code === 'page_not_ready') return 'אפליקציית התמלול עדיין עולה — נסו שוב בעוד רגע';
    if (code === 'busy') return 'כבר מתבצע תמלול — עצרו אותו קודם';
    if (code === 'bad_url') return 'לא ניתן להעביר את הקובץ לאפליקציה';
    if (code === 'not_found') return 'הפריט הזה כבר אינו בספרייה של קול סופר';
    if (code === 'model_not_for_plugins') return 'המודל הזה אינו זמין בתוסף — בחרו מודל אחר (לעברית: Zipformer או Qwen-ASR)';
    return (res && res.json && res.json.message) || 'הפעולה נכשלה';
  }

  async function command(action) {
    try {
      var res = await api('/api/plugin/command', { method: 'POST', body: { action: action } });
      if (res.status !== 200) toast(errorMessage(res));
      return res.status === 200;
    } catch (e) {
      noConnection(e);
      return false;
    }
  }

  // ------------------------------------------------------------------ install guide
  // Shown while the app cannot be reached: where to download KolScribe and how
  // to install it so the plugin can connect. Links open in the browser through
  // Otzaria (app.openUrl, permission app.open_url); when that is not possible
  // the link is copied and shown to select.
  var DL = {
    win: 'https://github.com/CESHLOMO/live-transcribe/releases/latest/download/KolScribe-Setup.exe',
    winOffline: 'https://github.com/CESHLOMO/live-transcribe/releases/latest/download/KolScribe-Offline.exe',
    mac: 'https://github.com/CESHLOMO/live-transcribe/releases/latest/download/KolScribe-mac.dmg',
    macOffline: 'https://github.com/CESHLOMO/live-transcribe/releases/latest/download/KolScribe-Offline-mac.dmg',
    page: 'https://github.com/CESHLOMO/live-transcribe/releases/latest',
  };
  var IS_MAC = /Macintosh|Mac OS X/.test(navigator.userAgent || '');

  async function copyLink(url) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); return true; } } catch (e) { /* not allowed */ }
    return false;
  }

  async function openLink(key) {
    var url = DL[key] || DL.page;
    $('dlUrl').textContent = url;
    try {
      if (window.Otzaria && await Otzaria.call('app.openUrl', { url: url }) === true) { toast(tr('נפתח בדפדפן')); return; }
    } catch (e) { /* no permission or an older Otzaria: copy instead */ }
    toast(await copyLink(url) ? tr('הקישור הועתק. הדביקו אותו בדפדפן.') : tr('העתיקו את הקישור שלמטה לדפדפן.'));
  }

  function setupInstallGuide() {
    $('stepWin').hidden = IS_MAC;
    $('stepMac').hidden = !IS_MAC;
    // The person's own system first, and its regular setup is the filled button.
    var gWin = $('dlGroupWin'), gMac = $('dlGroupMac');
    if (IS_MAC) gMac.parentNode.insertBefore(gMac, gWin);
    (IS_MAC ? $('dlMacBtn') : $('dlWinBtn')).className = 'btn btn-filled';
    $('dlUrl').textContent = IS_MAC ? DL.mac : DL.win;
    Array.prototype.forEach.call(document.querySelectorAll('#offlineNotice [data-url]'), function (b) {
      b.addEventListener('click', function () { openLink(b.dataset.url); });
    });
    $('dlCopyBtn').addEventListener('click', async function () {
      toast(await copyLink($('dlUrl').textContent) ? tr('הקישור הועתק. הדביקו אותו בדפדפן.') : tr('העתיקו את הקישור שלמטה לדפדפן.'));
    });
  }

  // ------------------------------------------------------------------ sync
  async function syncLoop() {
    if (S.loopRunning) return;
    S.loopRunning = true;
    var failures = 0;
    while (!S.paused) {
      try {
        var res = await api('/api/plugin/sync?after=' + S.seq + '&wait=20', { timeoutMs: 45000 });
        if (res.status !== 200) throw new Error('HTTP ' + res.status);
        res.text.split('\n').forEach(function (ln) {
          if (!ln.trim()) return;
          try { handleEvent(JSON.parse(ln)); } catch (e) { console.error('bad event', e, ln); }
        });
        failures = 0;
        S.netError = '';
        setConnected(true);
        if (Date.now() - S.helloAt > 30000) hello();
      } catch (e) {
        failures++;
        S.netError = (e && e.code) || 'unreachable';
        setConnected(false);
        render();
        await sleep(failures < 3 ? 1500 : 4000);
      }
    }
    S.loopRunning = false;
  }

  // I31: the newest release as the app reports it (hello "release"). Its real
  // installer sizes replace the typed ones in the install guide (kept between
  // sessions, because the guide shows while the app is NOT running), and a note
  // says when a newer KolScribe is available (only while connected).
  var REL_KEY = 'katvan.releaseSizes';
  var REL_BTNS = { win: 'dlWinBtn', winOffline: 'dlWinOffBtn', mac: 'dlMacBtn' };
  var REL_FIRST = { win: 'קובץ קטן (כ-{}). המודלים יורדים בשימוש הראשון.', mac: 'קובץ קטן (כ-{}). המודלים יורדים בשימוש הראשון.', winOffline: 'קובץ גדול (כ-{}) עם כל המודלים בפנים. אחר כך לא צריך אינטרנט.' };
  function sizeLabel(b) { return b >= 1e9 ? (b / 1e9).toFixed(1).replace(/\.0$/, '') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB'; }
  function cleanSizes(o) {
    var out = {};
    if (!o || typeof o !== 'object') return out;
    Object.keys(REL_BTNS).forEach(function (k) {
      var n = o[k];
      if (typeof n === 'number' && isFinite(n) && n >= 1e6 && n <= 2e10) out[k] = Math.round(n);
    });
    return out;
  }
  function showSizes(sizes) {
    Object.keys(sizes).forEach(function (k) {
      var b = $(REL_BTNS[k]), note = b && b.nextElementSibling;
      if (note && note.classList.contains('dl-note')) note.textContent = REL_FIRST[k].replace('{}', sizeLabel(sizes[k]));
    });
  }
  function applyRelease(rel) {
    var note = $('kvUpdateNote');
    if (!rel || typeof rel !== 'object') { if (note) note.hidden = true; return; }
    var sizes = cleanSizes(rel.sizes);
    if (Object.keys(sizes).length) {
      showSizes(sizes);
      try { localStorage.setItem(REL_KEY, JSON.stringify(sizes)); } catch (e) { /* convenience only */ }
    }
    var ver = typeof rel.version === 'string' && /^[0-9][0-9A-Za-z.+-]{0,23}$/.test(rel.version) ? rel.version : '';
    if (!note) return;
    if (!rel.available || !ver) { note.hidden = true; return; }
    var parts = [];
    if (sizes.win) parts.push('Windows ' + sizeLabel(sizes.win));
    if (sizes.mac) parts.push('Mac ' + sizeLabel(sizes.mac));
    note.textContent = parts.length
      ? 'יש גרסה חדשה של קול סופר: ' + ver + ' (גודל ההורדה: ' + parts.join(', ') + '). אפשר לעדכן בהגדרות קול סופר.'
      : 'יש גרסה חדשה של קול סופר: ' + ver + '. אפשר לעדכן בהגדרות קול סופר.';
    note.hidden = false;
  }
  try { showSizes(cleanSizes(JSON.parse(localStorage.getItem(REL_KEY) || 'null'))); } catch (e) { /* none yet */ }

  // Ask the app what it supports (model picker, editing, AI…) and which models it has.
  async function hello() {
    S.helloAt = Date.now();
    try {
      var r = await api('/api/plugin/hello');
      if (r.status !== 200 || !r.json) return;
      S.features = {};
      (r.json.features || []).forEach(function (f) { S.features[f] = true; });
      applyRelease(r.json.release);
      kolscribeChanged();
      S.models = {};
      (r.json.models || []).forEach(function (m) { S.models[m.id] = m; });
      if (S.features.edit) S.lines.forEach(function (l) {
        var row = S.lineEls[l.id], t = row && row.querySelector('.text');
        if (t && !t.isContentEditable) makeEditable(row, t, l);
      });
      if (r.json.state) applyState(r.json.state); else render();
      if (S.features.ai) aiInfo(); else { S.ai.known = false; renderAi(); }
    } catch (e) { /* the sync loop reports connection problems */ }
  }

  // Is an AI model set up in the app? Which custom prompts are there?
  async function aiInfo() {
    try {
      var lang = S.language === 'he' || S.language === 'en' ? '?lang=' + S.language : '';
      var r = await api('/api/plugin/ai' + lang);
      if (r.status !== 200 || !r.json) return;
      var j = r.json, feats = {};
      (Array.isArray(j.features) ? j.features : []).forEach(function (f) { feats[f] = true; });
      S.ai = {
        known: true, configured: !!j.configured, provider: j.provider || '', model: j.model || '',
        prompts: Array.isArray(j.prompts) ? j.prompts.filter(function (p) { return p && p.id; }) : [],
        tasks: j.tasks && typeof j.tasks === 'object' ? j.tasks : {}, features: feats,
      };
    } catch (e) { /* keep what we had */ }
    renderAi();
  }

  function handleEvent(ev) {
    switch (ev.type) {
      case 'snapshot':
        S.seq = ev.seq;
        S.pageReady = !!ev.pageReady;
        applyState(ev.state);
        clearView();
        (ev.lines || []).forEach(addLine);
        setPartial(ev.partial || '');
        renderDoc();
        break;
      case 'line':
        S.seq = ev.seq;
        addLine(ev.line);
        renderDoc();
        break;
      case 'partial':
        S.seq = ev.seq;
        setPartial(ev.partial || '');
        break;
      case 'state':
        S.seq = ev.seq;
        applyState(ev.state);
        break;
      case 'clear':
        S.seq = ev.seq;
        clearView();
        clearBlocks();
        renderDoc();
        break;
      case 'edit':
        S.seq = ev.seq;
        applyEdit(ev.line);
        break;
      case 'tick':
        S.seq = ev.seq;
        S.pageReady = !!ev.pageReady;
        render();
        break;
    }
  }

  function applyState(st) {
    if (!st) return;
    S.engine = st.engine || 'idle';
    S.recording = !!st.recording;
    S.busy = st.busy || '';
    S.status = st.status || '';
    S.job = st.job || null;
    if (S.job && S.job.id && S.job.name) S.jobNames[S.job.id] = S.job.name;
    if (st.model) S.model = st.model;
    if (st.language) S.language = st.language;
    if (st.autoClean) S.autoClean = st.autoClean;
    if (st.cleanRules) S.cleanRules = st.cleanRules;
    render();
  }

  function setConnected(on) {
    if (S.connected === on) return;
    S.connected = on;
    if (!on) applyRelease(null);
    render();
    if (window.Katvan) window.Katvan.connection(on);
    kolscribeChanged();
  }
  // The OCR tab offers KolScribe's OCR models while the app is connected (K13).
  function kolscribeChanged() {
    try { document.dispatchEvent(new CustomEvent('katvan:kolscribe')); } catch (e) { /* old WebView */ }
  }

  // ------------------------------------------------------------------ view
  var JOB_ACTIVE = { downloading: 1, queued: 1, decoding: 1, transcribing: 1 };

  function render() {
    var chip = $('connChip'), txt = $('connText');
    chip.className = 'conn-chip';
    var ready = S.connected && S.pageReady;
    var jobActive = !!(S.job && JOB_ACTIVE[S.job.status]);
    if (!S.connected) { chip.classList.add('bad'); txt.textContent = 'האפליקציה אינה פועלת'; }
    else if (!S.pageReady) { txt.textContent = 'האפליקציה עולה…'; }
    else if (S.recording) { chip.classList.add('rec'); txt.textContent = 'מקליט'; }
    else if (S.busy === 'file' || jobActive) { chip.classList.add('rec'); txt.textContent = 'מתמלל קובץ'; }
    else if (S.engine === 'loading') { txt.textContent = 'טוען מודל…'; }
    else { chip.classList.add('ok'); txt.textContent = 'מחובר'; }

    $('offlineNotice').hidden = S.connected;
    var why = connReason(), whyEl = $('connReason');
    if (whyEl) { whyEl.textContent = why; whyEl.hidden = !why || S.connected; }

    // live
    var mic = $('micBtn');
    mic.disabled = !ready || S.busy === 'file' || jobActive;
    mic.classList.toggle('recording', S.recording);
    $('livePanel').classList.toggle('recording-on', S.recording);
    mic.setAttribute('aria-label', S.recording ? 'עצירת הקלטה' : 'התחלת הקלטה');
    $('liveTitle').textContent = S.recording ? 'מקליט… לחצו לעצירה' : 'התחלת הקלטה';
    var speak = !S.language || S.language === 'he' ? 'דברו בעברית' : S.language === 'auto' ? 'דברו' : 'דברו ב' + langName(S.language);
    var sub = speak + ' — הטקסט יופיע כאן. השמע אינו יוצא מהמחשב.';
    if (S.connected && S.status && (S.recording || S.engine === 'loading' || S.engine === 'error')) sub = translateStatus(S.status);
    $('liveSub').textContent = sub;

    renderEngineBar(ready);
    var ts = $('tsBtn');
    ts.setAttribute('aria-pressed', S.showTs ? 'true' : 'false');
    ts.title = S.showTs ? 'הסתרת הזמנים' : 'הצגת זמנים ליד כל שורה';
    document.body.classList.toggle('no-ts', !S.showTs);
    var canShow = S.connected && !!S.features.show;
    $('showAppBtn').hidden = !canShow;
    $('libraryBtn').hidden = !(canShow && S.features.library);
    renderExtras(ready);
    $('emptyLib').hidden = !S.features.library;

    // file
    $('pickBtn').disabled = !ready || !!S.busy || jobActive;
    $('cancelBtn').hidden = !jobActive;
    var prog = $('progress');
    if (S.job) {
      var j = S.job, name = j.name ? iso(j.name) : 'קובץ';
      var pct = Math.round((j.progress || 0) * 100);
      var line = {
        downloading: 'מעביר את "' + name + '" לאפליקציה…',
        queued: 'ממתין לתמלול "' + name + '"…',
        decoding: 'קורא את "' + name + '"…',
        transcribing: 'מתמלל את "' + name + '" — ' + pct + '%',
        done: 'התמלול של "' + name + '" הסתיים',
        cancelled: 'התמלול של "' + name + '" בוטל',
        error: 'שגיאה בתמלול "' + name + '": ' + (j.message || ''),
      }[j.status] || name;
      $('fileTitle').textContent = line;
      prog.hidden = !jobActive;
      $('progressBar').style.width = (j.status === 'transcribing' ? pct : (j.status === 'decoding' ? 2 : 0)) + '%';
    } else {
      $('fileTitle').textContent = 'תמלול הקלטה';
      prog.hidden = true;
    }
    renderAi();
  }

  // 1.1 (app 2.4): the automatic cleanup after each dictation (live tab),
  // the word lists for the next file (file tab), Search all transcriptions.
  function cleanKey() { return (S.language || 'he') === 'he' ? 'he' : 'en'; }
  function renderExtras(ready) {
    var ac = $('autoCleanField'), sel = $('autoCleanSel');
    ac.hidden = !(S.connected && S.features.prefs && S.autoClean) || S.tab !== 'live';
    if (!ac.hidden && document.activeElement !== sel) sel.value = S.autoClean[cleanKey()] || 'off';
    sel.disabled = !ready;
    // 1.2: the rules follow the lists and the prefix-letter option set in the app
    var note = $('autoCleanNote'), cr = S.cleanRules, mode = S.autoClean && S.autoClean[cleanKey()];
    var parts = [];
    if (cr && mode && mode !== 'off') {
      if (cleanKey() === 'he' ? cr.ownHe : cr.ownEn) parts.push('הרשימה האישית שלכם');
      if (cleanKey() === 'he' && cr.prefix) parts.push('אותיות שימוש (ו ה ב כ ל מ ש)');
      if (!cr.doubled) parts.push('בלי הסרת מילים כפולות');
    }
    note.hidden = ac.hidden || !parts.length;
    // One element per phrase, so each one is translated by itself.
    note.textContent = '';
    if (parts.length) {
      var lead = document.createElement('span'); lead.textContent = 'לפי ההגדרות באפליקציה:'; note.appendChild(lead);
      parts.forEach(function (p, i) { note.appendChild(document.createTextNode(i ? ' · ' : ' ')); var sp = document.createElement('span'); sp.textContent = p; note.appendChild(sp); });
    }
    // I49: the prefix-letter switch (Hebrew only, when the app can change it)
    var pf = $('cleanPrefixField'), pc = $('cleanPrefixChk');
    pf.hidden = ac.hidden || !(S.features.cleanprefix && S.cleanRules && cleanKey() === 'he' && mode && mode !== 'off');
    if (!pf.hidden && document.activeElement !== pc) pc.checked = !!(S.cleanRules && S.cleanRules.prefix);
    pc.disabled = !ready;
    var wf = $('wordsField'), ws = $('wordsSel');
    wf.hidden = !(S.connected && S.features.words) || S.tab !== 'file';
    if (ws.value !== S.words) ws.value = S.words;
    if (ws.value !== S.words) { S.words = 'settings'; ws.value = 'settings'; }
    ws.disabled = !!(S.job && JOB_ACTIVE[S.job.status]);
    $('tsearchBtn').hidden = !(S.connected && S.features.search);
  }
  // The word lists to send with a file; undefined = the app's Settings.
  function wordsChoice() {
    if (!S.features.words || !S.words || S.words === 'settings') return undefined;
    var on = S.words === 'none' ? [] : S.words.split(',');
    return { he: on.indexOf('he') >= 0, en: on.indexOf('en') >= 0, custom: on.indexOf('custom') >= 0 };
  }
  async function setCleanPrefix(on) {
    try {
      var res = await api('/api/plugin/command', { method: 'POST', body: { action: 'prefs', cleanPrefix: !!on } });
      if (res.status !== 200) { toast(errorMessage(res)); render(); return; }
      S.cleanRules = S.cleanRules || {};
      S.cleanRules.prefix = !!on;
      toast(on ? 'אותיות שימוש נכללות בניקוי לפי כללים' : 'אותיות שימוש לא נכללות בניקוי לפי כללים');
    } catch (e) {
      noConnection(e);
    }
    render();
  }

  async function setAutoClean(mode) {
    var body = { action: 'prefs', autoClean: {} };
    body.autoClean[cleanKey()] = mode;
    try {
      var res = await api('/api/plugin/command', { method: 'POST', body: body });
      if (res.status !== 200) { toast(errorMessage(res)); render(); return; }
      S.autoClean = S.autoClean || { he: 'off', en: 'off' };
      S.autoClean[cleanKey()] = mode;
      toast(mode === 'off' ? 'הניקוי האוטומטי כבוי' : mode === 'rules' ? 'כל הכתבה תנוקה לפי כללים בלבד, בלי AI' : mode === 'quick' ? 'כל הכתבה תנוקה בניקוי מהיר' : 'כל הכתבה תנוקה בניקוי מלא');
    } catch (e) {
      noConnection(e);
    }
    render();
  }

  // Language and model pickers (only when the app supports switching).
  var engineBarBuilt = false;
  function renderEngineBar(ready) {
    var supported = S.connected && S.features.config;
    var ls = $('langSel'), ms = $('modelSel');
    var en = uiEn();
    if (!engineBarBuilt || ls.dataset.ui !== String(en)) {
      engineBarBuilt = true;
      ls.dataset.ui = String(en);
      ls.textContent = '';
      ms.dataset.models = '';
      LANGS.forEach(function (l) {
        var o = document.createElement('option');
        o.className = 'no-translate';
        o.value = l.code; o.textContent = en ? l.en : l.he + (l.code !== 'auto' && l.code !== 'he' ? ' · ' + l.en : '');
        ls.appendChild(o);
      });
    }
    var lang = S.language || 'he';
    if (ls.value !== lang && document.activeElement !== ls) ls.value = lang;
    var li = langInfo(ls.value);
    var want = li.models.join(',') + en;
    if (ms.dataset.models !== want) {
      ms.dataset.models = want;
      ms.textContent = '';
      li.models.forEach(function (id) {
        var o = document.createElement('option');
        o.className = 'no-translate';
        o.value = id; o.textContent = MODEL_NAMES[id] ? MODEL_NAMES[id][en ? 'en' : 'he'] : id;
        ms.appendChild(o);
      });
    }
    if (document.activeElement !== ms) {
      var want2 = modelFor(ls.value);
      if (ms.value !== want2) ms.value = want2;
    }
    var badge = $('modelBadge'), streaming = !!STREAMING[ms.value];
    badge.hidden = !ms.value;
    badge.classList.toggle('streaming', streaming);
    badge.textContent = streaming ? 'זורם' : 'תצוגה חיה';
    badge.title = streaming ? 'המודל מתמלל תוך כדי דיבור, מילה אחר מילה'
      : 'תצוגה מקדימה בזמן הדיבור; הנוסח הסופי נקבע בסוף כל משפט';
    var busy = S.recording || !!S.busy || !!(S.job && JOB_ACTIVE[S.job.status]);
    ls.disabled = ms.disabled = !ready || busy || !supported;
    if (!supported) {
      $('heNote').hidden = true;
      $('engineNote').textContent = !S.connected ? 'הבחירה תתאפשר כשאפליקציית התמלול תפעל'
        : 'כדי לבחור שפה ומודל צריך את אפליקציית קול סופר בגרסה 1.3 ומעלה';
      return;
    }
    var m = S.models[ms.value], note = '';
    if (m) {
      if (m.source === 'built-in') note = 'מובנה באפליקציה';
      else if (m.source === 'downloaded') note = 'מותקן';
      else note = 'יורד בשימוש הראשון (כ-' + m.approxMB + ' MB)';
    }
    if (ms.value === 'parakeet-redux' && lang !== 'auto') note += note ? ' · מזהה את השפה בעצמו' : 'המודל מזהה את השפה בעצמו';
    $('engineNote').textContent = note;
    $('heNote').hidden = !(ls.value === 'he' && noHebrewModel());
  }

  async function setEngine(language, model) {
    try {
      var res = await api('/api/plugin/command', { method: 'POST', body: { action: 'config', language: language, model: model } });
      if (res.status !== 200) { toast(errorMessage(res)); render(); return false; }
      var langChanged = S.language !== language;
      S.language = language; S.model = model;
      render();
      if (langChanged && S.features.ai) aiInfo();
      return true;
    } catch (e) {
      noConnection(e);
      return false;
    }
  }

  // Before starting: make sure the app uses a model this plugin offers (the
  // app may be set to a model that is not available to plugins).
  async function ensureModel() {
    if (!S.connected || !S.features.config) return true;
    var lang = S.language || 'he';
    var li = langInfo(lang);
    if (S.model && li.models.indexOf(S.model) >= 0) return true;
    if (!S.model && lang !== 'he') return true;
    return setEngine(lang, modelFor(lang));
  }

  // The desktop app's status line is English; show the common ones in Hebrew.
  function translateStatus(s) {
    var m;
    if (/no sound from the microphone/.test(s)) return 'המיקרופון אינו קולט קול — בדקו באפליקציה שנבחר המיקרופון הנכון ושאינו מושתק';
    if (/^Recording/.test(s)) {
      m = s.match(/catching up, (\d+)s behind/);
      return m ? 'מקליט… (משלים פיגור של ' + m[1] + ' שניות)' : 'מקליט… דברו בעברית';
    }
    if ((m = s.match(/downloading model… (\d+)%/))) return 'הפעלה ראשונה: מוריד את המודל… ' + m[1] + '%';
    if (/Loading model|Warming up/.test(s)) return 'טוען את מודל הזיהוי…';
    if (/Microphone unavailable/.test(s)) return 'המיקרופון אינו זמין — בדקו את הגדרות הפרטיות של Windows';
    if (/Could not load the model/.test(s)) return 'טעינת המודל נכשלה — פתחו את חלון האפליקציה לפרטים';
    return s;
  }

  function clearView() {
    S.lines = [];
    S.lineEls = {};
    S.lastJob = null;
    S.sel = {};
    S.lastPick = -1;
    var tr = $('transcript');
    Array.prototype.slice.call(tr.querySelectorAll('.line, .file-sep')).forEach(function (n) { n.remove(); });
    S.liveEl = null;
    $('empty').hidden = false;
  }

  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
  var ICON_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  var ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  var ICON_SPARK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z"/></svg>';
  var ICON_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';

  function iconButton(title, icon, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.innerHTML = icon;
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function makeLineEl(l, live) {
    var row = document.createElement('div');
    row.className = 'line' + (live ? ' live' : '');
    var pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'pick';
    pick.innerHTML = ICON_CHECK;
    pick.title = 'בחירת השורה';
    pick.setAttribute('aria-label', 'בחירת השורה');
    pick.setAttribute('aria-pressed', 'false');
    if (!live) pick.addEventListener('click', function (e) { togglePick(l.id, e.shiftKey); });
    var when = document.createElement('div');
    when.className = 'when';
    when.textContent = live ? '' : lineLabel(l);
    var text = document.createElement('div');
    text.className = 'text';
    text.textContent = l.text;
    text.dir = 'auto';
    row.appendChild(pick);
    row.appendChild(when);
    row.appendChild(text);
    if (!live && l.edited) row.classList.add('edited');
    if (!live && l.id) makeEditable(row, text, l);
    if (!live) {
      var acts = document.createElement('div');
      acts.className = 'acts';
      var sb = iconButton('חיפוש בספרייה', ICON_SEARCH);
      // Read the selection before the click collapses it.
      sb.addEventListener('mousedown', function (e) { e.preventDefault(); sb._sel = selectedTextIn(text); });
      sb.addEventListener('click', function () { openSearch(sb._sel || defaultQuery(l.text)); sb._sel = ''; });
      acts.appendChild(sb);
      acts.appendChild(iconButton('העתקת השורה', ICON_COPY, function () { copyText(l.text); }));
      row.appendChild(acts);
    }
    return row;
  }

  // Every transcribed line can be corrected in place. The app keeps the
  // corrected text, so the app window, the Word editor and copy/save agree.
  function makeEditable(row, el, l) {
    if (!S.features.edit) return;
    el.contentEditable = 'plaintext-only';
    el.spellcheck = false;
    el.title = 'לחצו כדי לערוך';
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); el.blur(); }
      if (e.key === 'Escape') { el.textContent = l.text; el.blur(); }
      e.stopPropagation();
    });
    el.addEventListener('blur', async function () {
      var v = el.textContent.replace(/\s+/g, ' ').trim();
      if (!v) { el.textContent = l.text; return; }
      if (v === l.text) return;
      var old = l.text;
      var r = await editLine(l, v);
      if (!r.ok) { if (r.offline) { l.text = old; el.textContent = old; } toast(r.message); }
    });
  }

  // Write one line's text to the app. Returns {ok, offline, message}.
  async function editLine(l, text) {
    var old = l.text;
    l.text = text; l.edited = true;
    var row = S.lineEls[l.id];
    if (row) {
      row.classList.add('edited');
      var t = row.querySelector('.text');
      if (t && document.activeElement !== t) t.textContent = text;
    }
    try {
      var r = await api('/api/plugin/edit', { method: 'POST', body: { id: l.id, text: text } });
      if (r.status !== 200) return { ok: false, message: errorMessage(r) };
      return { ok: true };
    } catch (e) {
      l.text = old;
      if (row) { var tt = row.querySelector('.text'); if (tt) tt.textContent = old; }
      return { ok: false, offline: true, message: 'אין חיבור לאפליקציית התמלול — העריכה לא נשמרה' };
    }
  }

  function findLine(id) {
    for (var i = 0; i < S.lines.length; i++) if (S.lines[i].id === id) return S.lines[i];
    return null;
  }

  function applyEdit(nl) {
    if (!nl) return;
    var l = findLine(nl.id);
    if (!l) return;
    l.text = nl.text; l.edited = true;
    var row = S.lineEls[nl.id];
    if (row) {
      var t = row.querySelector('.text');
      if (document.activeElement !== t) t.textContent = nl.text;
      row.classList.add('edited');
    }
  }

  function nearBottom() {
    var c = $('content');
    return c.scrollHeight - c.scrollTop - c.clientHeight < 140;
  }
  function scrollToEnd() { var c = $('content'); c.scrollTop = c.scrollHeight; }

  function addLine(l) {
    if (!l || S.lineEls[l.id]) return;
    var stick = nearBottom();
    var tr = $('transcript');
    var jobKey = l.source === 'file' ? (l.job || 'file') : null;
    if (jobKey && jobKey !== S.lastJob) {
      var sep = document.createElement('div');
      sep.className = 'file-sep';
      sep.textContent = 'מתוך הקובץ: ' + (S.jobNames[l.job] ? iso(S.jobNames[l.job]) : 'הקלטה');
      tr.insertBefore(sep, S.liveEl);
    }
    S.lastJob = jobKey;
    S.lines.push(l);
    var el = makeLineEl(l, false);
    S.lineEls[l.id] = el;
    tr.insertBefore(el, S.liveEl); // before the live line (or at the end)
    $('empty').hidden = true;
    if (stick) scrollToEnd();
  }

  function setPartial(text) {
    var stick = nearBottom();
    if (!text) {
      if (S.liveEl) { S.liveEl.remove(); S.liveEl = null; }
      $('empty').hidden = S.lines.length > 0;
      return;
    }
    if (!S.liveEl) {
      S.liveEl = makeLineEl({ text: '' }, true);
      $('transcript').appendChild(S.liveEl);
    }
    S.liveEl.querySelector('.text').textContent = text;
    $('empty').hidden = true;
    if (stick) scrollToEnd();
  }

  // Header of the transcript: line count and the selection tools.
  function selIds() {
    return S.lines.filter(function (l) { return S.sel[l.id]; }).map(function (l) { return l.id; });
  }
  function renderDoc() {
    var n = S.lines.length, k = selIds().length;
    $('docHead').hidden = n === 0;
    $('docCount').textContent = linesCount(n);
    $('selTools').hidden = k === 0;
    $('selCount').textContent = k === 1 ? 'שורה אחת נבחרה' : 'נבחרו ' + k + ' שורות';
    $('selAll').hidden = n === 0 || k === n;
    document.body.classList.toggle('selecting', k > 0);
    S.lines.forEach(function (l) {
      var row = S.lineEls[l.id];
      if (!row) return;
      var on = !!S.sel[l.id];
      row.classList.toggle('selected', on);
      var p = row.querySelector('.pick');
      if (p) p.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (k === 0 && S.scope === 'sel') S.scope = 'all';
    renderAi();
  }

  function togglePick(id, range) {
    var idx = -1;
    for (var i = 0; i < S.lines.length; i++) if (S.lines[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var on = !S.sel[id];
    if (range && S.lastPick >= 0 && S.lastPick < S.lines.length) {
      var a = Math.min(S.lastPick, idx), b = Math.max(S.lastPick, idx);
      for (var j = a; j <= b; j++) { if (on) S.sel[S.lines[j].id] = true; else delete S.sel[S.lines[j].id]; }
    } else if (on) S.sel[id] = true;
    else delete S.sel[id];
    S.lastPick = idx;
    var k = selIds().length;
    if (on && k > 0) S.scope = 'sel';
    renderDoc();
  }
  function selectAll() { S.lines.forEach(function (l) { S.sel[l.id] = true; }); S.scope = 'sel'; renderDoc(); }
  function clearSel() { S.sel = {}; S.lastPick = -1; S.scope = 'all'; renderDoc(); }

  function transcriptText() {
    var out = [], lastJob = null;
    S.lines.forEach(function (l) {
      var jobKey = l.source === 'file' ? (l.job || 'file') : null;
      if (jobKey && jobKey !== lastJob) out.push('', '— ' + (S.jobNames[l.job] || 'הקלטה') + ' —');
      lastJob = jobKey;
      out.push((S.showTs ? '[' + lineLabel(l) + '] ' : '') + l.text);
    });
    S.blocks.forEach(function (b) { out.push('', '— ' + (b.user ? b.label : tr(b.label)) + ' —', b.text); });
    return out.join('\n').replace(/^\n+/, '');
  }
  // Text built here goes to the clipboard/file, not the DOM: translate it ourselves.
  function tr(s) { return window.__hltI18n && window.__hltI18n.t ? window.__hltI18n.t(s) : s; }

  // ------------------------------------------------------------------ AI
  function aiAvailable() { return S.connected && !!S.features.ai && S.ai.known && S.ai.configured; }

  function renderAi() {
    var show = aiAvailable();
    $('aiBar').hidden = !show;
    $('aiHint').hidden = !(S.connected && S.features.ai && S.ai.known && !S.ai.configured);
    $('aiSetupBtn').hidden = !S.features.show;
    if (!show) return;
    var k = selIds().length;
    var sb = $('scopeSel');
    sb.disabled = k === 0;
    sb.textContent = k ? 'שורות נבחרות (' + k + ')' : 'שורות נבחרות';
    if (k === 0 && S.scope === 'sel') S.scope = 'all';
    $('scopeAll').classList.toggle('active', S.scope === 'all');
    sb.classList.toggle('active', S.scope === 'sel');
    var empty = S.lines.length === 0;
    Array.prototype.forEach.call(document.querySelectorAll('.ai-actions .tool-btn'), function (b) { b.disabled = empty; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-feature]'), function (b) { b.hidden = !aiHas(b.dataset.feature); });
    if (!aiHas('ask')) $('askForm').hidden = true;
    var tk = S.ai.tasks || {}, lines = [], first = null;
    Object.keys(tk).forEach(function (k) {
      var u = tk[k];
      if (!u || !u.ok) return;
      var nm = [u.providerName || u.provider, u.modelName || u.model].filter(Boolean).join(' · ');
      if (!first) first = nm;
      if (ACTION_LABELS[k] || k === 'ask' || k === 'polish' || k === 'custom') lines.push(tr(TASK_NAMES[k] || ACTION_LABELS[k] || k) + ': ' + nm);
    });
    // Show the model's display name, not its internal id (hf-local--lfm3-vl-…):
    // the per-task entries carry modelName; a task on the same model gives it.
    var shown = null;
    Object.keys(tk).forEach(function (k) {
      var u = tk[k];
      if (!shown && u && u.ok && u.modelName && u.provider === S.ai.provider && (u.model || '') === S.ai.model) shown = u.modelName;
    });
    var label = S.ai.provider && S.ai.model ? (shown || S.ai.model) : first || [S.ai.provider, S.ai.model].filter(Boolean).join(' · ');
    $('aiModel').textContent = label;
    $('aiModel').title = lines.join('\n');
    $('aiModel').hidden = !label;
    buildPromptsMenu();
  }

  function buildPolishMenu() {
    var m = $('menuPolish');
    m.textContent = '';
    POLISH.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'menu-item';
      b.setAttribute('role', 'menuitem');
      var ico = document.createElement('span'); ico.className = 'mi-ico'; ico.innerHTML = p.ico;
      var t = document.createElement('span'); t.textContent = p.he;
      b.appendChild(ico); b.appendChild(t);
      b.addEventListener('click', function () { closeMenus(); runAi({ action: 'polish', style: p.style, label: 'ליטוש · ' + p.he }); });
      m.appendChild(b);
    });
  }

  var promptsKey = null;
  function buildPromptsMenu() {
    var key = JSON.stringify(S.ai.prompts) + !!S.features.show;
    if (key === promptsKey) return;
    promptsKey = key;
    var m = $('menuPrompts');
    m.textContent = '';
    if (!S.ai.prompts.length) {
      var e = document.createElement('div');
      e.className = 'menu-empty';
      e.textContent = 'אין עדיין הנחיות אישיות. אפשר להוסיף אותן באפליקציה, בהגדרות ← AI.';
      m.appendChild(e);
    }
    S.ai.prompts.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'menu-item';
      b.setAttribute('role', 'menuitem');
      var ico = document.createElement('span'); ico.className = 'mi-ico'; ico.innerHTML = ICON_SPARK;
      var t = document.createElement('span'); t.className = 'no-translate'; t.textContent = p.name || p.id;
      b.appendChild(ico); b.appendChild(t);
      b.addEventListener('click', function () { closeMenus(); runAi({ action: 'custom', promptId: p.id, label: p.name || p.id, userLabel: true }); });
      m.appendChild(b);
    });
    if (S.features.show) {
      var sep = document.createElement('div'); sep.className = 'menu-sep'; m.appendChild(sep);
      var mg = document.createElement('button');
      mg.className = 'menu-item subtle';
      mg.setAttribute('role', 'menuitem');
      mg.textContent = 'ניהול ההנחיות באפליקציה…';
      mg.addEventListener('click', function () { closeMenus(); command('show'); });
      m.appendChild(mg);
    }
  }

  function scopeLines() {
    if (S.scope === 'sel') {
      var picked = S.lines.filter(function (l) { return S.sel[l.id]; });
      if (picked.length) return picked;
    }
    return S.lines.slice();
  }

  var aiSeq = 0;
  async function runAi(o) {
    if (!aiAvailable()) return;
    if (S.run && S.run.status === 'stream') stopAi(true);
    var src = scopeLines();
    if (!src.length) { toast('אין עדיין תמלול לעבד'); return; }
    var whole = src.length === S.lines.length;
    var run = {
      n: ++aiSeq, action: o.action, style: o.style || '', promptId: o.promptId || '', question: o.question || '', used: '',
      label: o.label, userLabel: !!o.userLabel, whole: whole,
      src: src.map(function (l) { return { id: l.id, text: l.text }; }),
      text: '', status: 'stream', error: '', stopped: false, applied: null, iter: null,
    };
    S.run = run;
    openSheet();
    var body = { action: run.action, text: run.src.map(function (x) { return x.text; }).join('\n') };
    if (run.question) body.question = run.question;
    if (run.style) body.style = run.style;
    if (run.promptId) body.promptId = run.promptId;
    if (S.language && S.language !== 'auto') body.language = S.language;
    var status = 0, buf = '', raw = '';
    var handle = function (ln) {
      if (!ln.trim()) return;
      var ev;
      try { ev = JSON.parse(ln); } catch (e) { return; }
      if (ev.type === 'delta' && typeof ev.text === 'string') { run.text += ev.text; paintOut(); }
      else if (ev.type === 'done') {
        if (typeof ev.text === 'string' && ev.text) run.text = ev.text;
        run.status = 'done';
        // Which provider and model made it (app 2.1), like the app's version labels.
        run.used = [ev.providerName || ev.provider, ev.modelName || ev.model].filter(Boolean).join(' · ');
      }
      else if (ev.type === 'error') { run.status = 'error'; run.error = ev.message || 'הפעולה נכשלה'; }
    };
    try {
      var it = request('/api/plugin/ai', { method: 'POST', body: body, timeoutMs: 600000 });
      run.iter = it;
      for await (var c of it) {
        if (run.stopped) break;
        if (c.type === 'response') { status = c.status; continue; }
        if (c.type !== 'data') continue;
        if (status && status !== 200) { raw += c.body; continue; }
        buf += c.body;
        var parts = buf.split('\n');
        buf = parts.pop();
        parts.forEach(handle);
      }
      if (run.stopped) return;
      if (buf) handle(buf);
      if (status && status !== 200) {
        var j = null;
        try { j = JSON.parse(raw); } catch (e) { /* not JSON */ }
        run.status = 'error';
        var code = j && j.error;
        if (code === 'not_configured') { run.error = 'לא הוגדר מודל AI — הגדירו אותו באפליקציה (הגדרות ← AI)'; aiInfo(); }
        else if (code === 'unknown_prompt') { run.error = 'ההנחיה הזו כבר לא קיימת באפליקציה'; aiInfo(); }
        else if (code === 'too_large' && run.action === 'ask') run.error = 'התמלול ארוך מדי לשאלה אחת — סמנו חלק ממנו ושאלו שוב';
        else run.error = (j && j.message) || ('HTTP ' + status);
      } else if (run.status === 'stream') run.status = run.text ? 'done' : 'error';
      if (run.status === 'error' && !run.error) run.error = 'המודל לא החזיר תשובה';
    } catch (e) {
      if (run.stopped) return;
      run.status = 'error';
      run.error = 'אין חיבור לאפליקציית התמלול';
    }
    if (S.run !== run) return;
    if (run.status === 'done') run.text = run.text.replace(/^\s+|\s+$/g, '');
    // An answer cites its one passage as [1]; there is only the one here.
    if (run.status === 'done' && run.action === 'ask') run.text = run.text.replace(/\s*\[1\]/g, '');
    renderSheet();
  }

  function stopAi(silent) {
    var run = S.run;
    if (!run || run.status !== 'stream') return;
    run.stopped = true;
    run.status = run.text ? 'stopped' : 'cancelled';
    try { if (run.iter && typeof run.iter.return === 'function') run.iter.return(); } catch (e) { /* best effort */ }
    if (!silent) renderSheet();
  }

  // The result split into the source lines, or null when it does not line up.
  function alignedLines(run) {
    if (!run || run.status !== 'done' || !lineWise(run)) return null;
    var text = currentOutText(run);
    var out = text.split(/\r?\n/).map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (!out.length) return null;
    if (run.src.length === 1) return [out.join(' ')];
    return out.length === run.src.length ? out : null;
  }
  // The result as shown (the user may have touched it up in the panel).
  function currentOutText(run) {
    var el = $('aiOut');
    if (run.status === 'done' && el.dataset.run === String(run.n) && el.isContentEditable) {
      return el.innerText.replace(/ /g, ' ').replace(/^\s+|\s+$/g, '');
    }
    return run.text;
  }

  function openSheet() {
    $('aiSheet').hidden = false;
    document.body.classList.add('sheet-open');
    renderSheet();
  }
  function closeSheet() {
    if (S.run && S.run.status === 'stream') stopAi(true);
    $('aiSheet').hidden = true;
    document.body.classList.remove('sheet-open');
  }

  // The result text (user content, never translated) or a placeholder (interface text).
  function setOut(el, text, ph) {
    el.classList.toggle('no-translate', !!text);
    if (text) { el.textContent = text; return; }
    el.textContent = '';
    var s = document.createElement('span');
    s.className = 'ph';
    s.textContent = ph;
    el.appendChild(s);
  }

  var paintPending = false;
  function paintOut() {
    if (paintPending) return;
    paintPending = true;
    requestAnimationFrame(function () {
      paintPending = false;
      var run = S.run, el = $('aiOut');
      if (!run || run.status !== 'stream') return;
      setOut(el, run.text, 'כותב…');
      var body = el.parentNode;
      body.scrollTop = body.scrollHeight;
    });
  }

  function renderSheet() {
    var run = S.run;
    if (!run || $('aiSheet').hidden) return;
    var title = run.action === 'title' ? 'כותרת' : run.action === 'summary' ? 'סיכום'
      : ACTION_LABELS[run.action] || run.label || '';
    var tt = $('sheetTitle');
    tt.textContent = title;
    tt.classList.toggle('no-translate', run.userLabel);
    $('sheetSub').textContent = (run.whole ? 'התמלול כולו · ' : 'רק השורות שנבחרו · ') + linesCount(run.src.length);
    $('sheetModel').textContent = run.used || '';
    $('sheetModel').hidden = !run.used;
    var st = $('sheetStatus');
    st.className = 'sheet-status';
    st.innerHTML = '';
    var stx = document.createElement('span');
    if (run.status === 'stream') { var sp = document.createElement('span'); sp.className = 'spinner'; st.appendChild(sp); stx.textContent = 'כותב…'; }
    else if (run.status === 'done') { st.classList.add('ok'); stx.textContent = run.applied ? 'הוחל על התמלול' : 'מוכן'; }
    else if (run.status === 'stopped') stx.textContent = 'נעצר';
    else if (run.status === 'cancelled') stx.textContent = 'בוטל';
    else { st.classList.add('err'); stx.textContent = 'שגיאה'; }
    st.appendChild(stx);
    $('aiStop').hidden = run.status !== 'stream';

    var el = $('aiOut');
    el.classList.toggle('streaming', run.status === 'stream');
    el.classList.toggle('error', run.status === 'error');
    var fresh = el.dataset.run !== String(run.n) || el.dataset.status !== run.status;
    if (fresh) {
      el.dataset.run = String(run.n);
      el.dataset.status = run.status;
      if (run.status === 'error') { el.removeAttribute('contenteditable'); el.textContent = run.error; el.classList.remove('no-translate'); }
      else {
        setOut(el, run.text, run.status === 'stream' ? 'כותב…' : 'אין תוצאה');
        if (run.status === 'done' && run.text) { el.contentEditable = 'plaintext-only'; el.spellcheck = false; el.title = 'אפשר לתקן את התוצאה לפני השימוש בה'; }
        else el.removeAttribute('contenteditable');
      }
    }
    renderSheetActions();
  }

  function renderSheetActions() {
    var run = S.run;
    var hasText = !!run && (run.status === 'done' || run.status === 'stopped') && !!run.text;
    var al = alignedLines(run);
    var canReplace = !!S.features.edit && lineWise(run || {}) && run && run.status === 'done' && !run.applied;
    var rep = $('aiReplace');
    rep.hidden = !canReplace;
    rep.disabled = !al;
    rep.querySelector('span').textContent = run && run.src.length === 1 ? 'החלפת השורה' : 'החלפת השורות';
    $('aiUndo').hidden = !(run && run.applied);
    $('aiInsert').disabled = !hasText;
    $('aiCopy').disabled = !hasText;
    $('aiSearch').disabled = !hasText;
    $('sheetFoot').hidden = !run || run.status === 'stream' || run.status === 'error' || run.status === 'cancelled';
    var note = $('sheetNote'), msg = '';
    if (canReplace && !al) msg = 'התוצאה אינה מתחלקת בדיוק לשורות המקור, ולכן אי אפשר להחליף אותן אחת-אחת. אפשר להוסיף אותה כגוש לתמלול או להעתיק אותה.';
    else if (canReplace) msg = 'החלפה כותבת כל שורה מתוקנת במקום השורה המקורית, גם בחלון האפליקציה. אפשר לבטל.';
    else if (run && run.applied) msg = 'השורות הוחלפו. ביטול ההחלפה מחזיר את הנוסח הקודם.';
    else if (run && run.status === 'stopped') msg = 'התוצאה חלקית — העצירה הייתה לפני הסוף.';
    note.hidden = !msg;
    note.innerHTML = msg ? ICON_INFO : '';
    if (msg) { var sp = document.createElement('span'); sp.textContent = msg; note.appendChild(sp); }
  }

  async function replaceLines() {
    var run = S.run, al = alignedLines(run);
    if (!run || !al) return;
    var undo = [], failed = 0, changed = 0;
    $('aiReplace').disabled = true;
    for (var i = 0; i < run.src.length; i++) {
      var l = findLine(run.src[i].id);
      if (!l) { failed++; continue; }
      if (l.text === al[i]) continue;
      var before = l.text;
      var r = await editLine(l, al[i]);
      if (r.ok) { undo.push({ id: l.id, text: before }); changed++; flash(l.id); }
      else { failed++; if (r.offline) break; }
    }
    run.applied = undo;
    renderSheet();
    if (failed) toast(changed ? 'הוחלפו ' + changed + ' שורות; ' + failed + ' לא הוחלפו' : 'ההחלפה נכשלה');
    else toast(changed ? (changed === 1 ? 'שורה אחת הוחלפה' : 'הוחלפו ' + changed + ' שורות') : 'אין שינוי — השורות כבר זהות');
  }

  async function undoReplace() {
    var run = S.run;
    if (!run || !run.applied) return;
    var list = run.applied, failed = 0;
    for (var i = 0; i < list.length; i++) {
      var l = findLine(list[i].id);
      if (!l) { failed++; continue; }
      var r = await editLine(l, list[i].text);
      if (!r.ok) failed++; else flash(l.id);
    }
    run.applied = null;
    renderSheet();
    toast(failed ? 'חלק מהשורות לא שוחזרו' : 'הנוסח הקודם שוחזר');
  }

  function flash(id) {
    var row = S.lineEls[id];
    if (!row) return;
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
  }

  // Insert the result as a block under the transcript (kept in this tab; it is
  // part of Copy all and Save).
  var blockSeq = 0;
  function insertBlock() {
    var run = S.run;
    if (!run) return;
    var text = currentOutText(run);
    if (!text) return;
    var label = $('sheetTitle').classList.contains('no-translate') ? run.label : (run.action === 'title' ? 'כותרת' : run.action === 'summary' ? 'סיכום' : ACTION_LABELS[run.action] || run.label);
    var b = { id: ++blockSeq, label: label, user: run.userLabel, text: text };
    S.blocks.push(b);
    if (run.action === 'title') S.title = text.split('\n')[0].replace(/^["'״׳]+|["'״׳.]+$/g, '').trim();
    renderBlock(b);
    toast('נוסף לתמלול');
    var el = document.querySelector('[data-block="' + b.id + '"]');
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function renderBlock(b) {
    var card = document.createElement('article');
    card.className = 'block';
    card.dataset.block = String(b.id);
    var head = document.createElement('div');
    head.className = 'block-head';
    var mark = document.createElement('span'); mark.className = 'ai-mark'; mark.innerHTML = ICON_SPARK;
    var lab = document.createElement('span'); lab.className = 'block-label' + (b.user ? ' no-translate' : ''); lab.textContent = b.label;
    var body = document.createElement('div');
    body.className = 'block-body no-translate';
    body.dir = 'auto';
    body.textContent = b.text;
    body.contentEditable = 'plaintext-only';
    body.spellcheck = false;
    body.addEventListener('input', function () { b.text = body.innerText.replace(/^\s+|\s+$/g, ''); });
    var sb = iconButton('חיפוש בספרייה', ICON_SEARCH);
    sb.className = 'icon-btn';
    sb.addEventListener('mousedown', function (e) { e.preventDefault(); sb._sel = selectedTextIn(body); });
    sb.addEventListener('click', function () { openSearch(sb._sel || defaultQuery(b.text)); sb._sel = ''; });
    var cb = iconButton('העתקה', ICON_COPY, function () { copyText(b.text); });
    cb.className = 'icon-btn';
    var xb = iconButton('הסרת הגוש', ICON_X, function () {
      S.blocks = S.blocks.filter(function (x) { return x !== b; });
      if (!S.blocks.some(function (x) { return x.label === 'כותרת'; })) S.title = '';
      card.remove();
    });
    xb.className = 'icon-btn';
    head.appendChild(mark); head.appendChild(lab); head.appendChild(sb); head.appendChild(cb); head.appendChild(xb);
    card.appendChild(head); card.appendChild(body);
    $('blocks').appendChild(card);
  }
  function clearBlocks() { S.blocks = []; S.title = ''; $('blocks').textContent = ''; }

  // ------------------------------------------------------------------ menus
  function closeMenus() {
    Array.prototype.forEach.call(document.querySelectorAll('.menu.open'), function (m) { m.classList.remove('open'); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-menu]'), function (b) { b.setAttribute('aria-expanded', 'false'); });
  }
  function toggleMenu(btn) {
    var m = $(btn.dataset.menu), open = !m.classList.contains('open');
    closeMenus();
    if (!open) return;
    m.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    if (m.id === 'menuPrompts' && S.features.ai) aiInfo();
    var first = m.querySelector('.menu-item');
    if (first) first.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ actions
  async function copyText(text) {
    if (!text) { toast('אין עדיין מה להעתיק'); return; }
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    toast('הועתק');
  }

  async function saveTranscript() {
    var text = transcriptText();
    if (!text) { toast('אין עדיין מה לשמור'); return; }
    var blob = new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' });
    var begin = await Otzaria.call('fs.beginBinaryWrite', { purpose: 'user-file', expectedSize: blob.size });
    if (!begin.success) { toast('השמירה נכשלה: ' + begin.error.message); return; }
    var put = await fetch(begin.data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: blob });
    if (!put.ok) { toast('השמירה נכשלה (' + put.status + ')'); return; }
    var d = new Date();
    var name = S.title ? S.title.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80).trim()
      : tr('תמלול') + ' ' + d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2) + ' ' + pad(d.getHours(), 2) + pad(d.getMinutes(), 2);
    var res = await Otzaria.call('fs.commitUserFileWrite', {
      writeToken: begin.data.writeToken, suggestedName: name, extension: 'txt', title: tr('שמירת התמלול'),
    });
    if (!res.success) { toast('השמירה נכשלה: ' + res.error.message); return; }
    if (!res.data.cancelled) toast('נשמר: ' + iso(res.data.name));
  }

  async function clearAll() {
    if (!S.lines.length && !S.liveEl && !S.blocks.length) return;
    if (S.recording || S.busy) { toast('עצרו את התמלול לפני הניקוי'); return; }
    var c = await Otzaria.call('ui.showConfirm', { title: tr('ניקוי התמלול'), content: tr('למחוק את כל הטקסט שתומלל? הפעולה מנקה גם את חלון האפליקציה.') });
    if (!c.success || !c.data || !c.data.confirmed) return;
    closeSheet();
    clearBlocks();
    if (S.connected) await command('clear'); else { clearView(); renderDoc(); }
  }

  async function toggleLive() {
    var btn = $('micBtn');
    btn.disabled = true;
    if (!S.recording && !(await ensureModel())) { render(); return; }
    await command(S.recording ? 'live-stop' : 'live-start');
    setTimeout(render, 400);
  }

  async function pickFile() {
    var res = await Otzaria.call('fs.pickUserFile', { title: tr('בחירת קובץ שמע לתמלול'), extensions: AUDIO_EXT });
    if (!res.success) { toast('לא ניתן לפתוח את הקובץ: ' + res.error.message); return; }
    if (res.data.cancelled) return;
    $('pickBtn').disabled = true;
    if (!(await ensureModel())) { render(); return; }
    try {
      var body = { url: res.data.url, name: res.data.name };
      var words = wordsChoice();
      if (words) body.words = words;
      var r = await api('/api/plugin/file', { method: 'POST', body: body });
      if (r.status !== 200) toast(errorMessage(r));
      else if (r.json && r.json.job) S.jobNames[r.json.job] = res.data.name;
    } catch (e) {
      noConnection(e);
    }
    render();
  }

  function selectTab(tab) {
    S.tab = tab;
    $('tabLive').classList.toggle('active', tab === 'live');
    $('tabFile').classList.toggle('active', tab === 'file');
    $('livePanel').hidden = tab !== 'live';
    $('filePanel').hidden = tab !== 'file';
    renderExtras(S.connected && S.pageReady);
  }

  // ------------------------------------------------------------------ library search
  function selectedTextIn(node) {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed) return '';
    if (!node.contains(sel.anchorNode) || !node.contains(sel.focusNode)) return '';
    return sel.toString().trim();
  }
  function defaultQuery(text) {
    var first = String(text || '').split(/\n/).filter(function (s) { return s.trim(); })[0] || '';
    var words = first.replace(/[.,:;!?"״׳()•\-–—*]/g, ' ').split(/\s+/).filter(Boolean);
    return words.slice(0, 6).join(' ');
  }

  function openSearch(query) {
    closeMenus();
    $('searchOverlay').hidden = false;
    $('searchPanel').hidden = false;
    var input = $('searchInput');
    input.value = query || '';
    input.focus();
    input.select();
    if (query) runSearch(query);
    else $('results').innerHTML = '';
  }
  function closeSearch() {
    $('searchOverlay').hidden = true;
    $('searchPanel').hidden = true;
    $('tsearchPanel').hidden = true;
  }

  var searchSeq = 0;
  async function runSearch(query) {
    query = (query || '').trim();
    var box = $('results');
    if (!query) { box.innerHTML = ''; return; }
    var my = ++searchSeq;
    box.innerHTML = '<div class="state"><div class="spinner"></div>מחפש…</div>';
    var res = await Otzaria.call('search.fullText', { query: query, limit: 40 });
    if (my !== searchSeq) return;
    box.innerHTML = '';
    if (!res.success) {
      var msg = res.error && res.error.code === 'error.permission_denied'
        ? 'אין לתוסף הרשאת חיפוש. אפשר להעניק אותה בהגדרות התוספים.'
        : 'החיפוש נכשל: ' + (res.error ? res.error.message : '');
      var st = document.createElement('div'); st.className = 'state'; st.textContent = msg; box.appendChild(st);
      return;
    }
    var items = res.data || [];
    if (!items.length) {
      var none = document.createElement('div');
      none.className = 'state';
      none.textContent = 'לא נמצאו תוצאות. נסו פחות מילים, או מילים אחרות מהשורה.';
      box.appendChild(none);
      return;
    }
    items.forEach(function (r) {
      var b = document.createElement('button');
      b.className = 'result';
      var bk = document.createElement('div'); bk.className = 'book'; bk.textContent = r.book;
      var sn = document.createElement('div'); sn.className = 'snip';
      sn.textContent = r.error === 'forbidden' ? '(הספר מוגבל — פתחו אותו לצפייה)' : (r.text || '');
      b.appendChild(bk); b.appendChild(sn);
      b.addEventListener('click', async function () {
        var payload = { bookId: r.book, index: r.index || 0, searchQuery: query, navigateToPositionIfReused: true };
        if (r.type) payload.type = r.type;
        var o = await Otzaria.call('reader.openBook', payload);
        if (!o.success || o.data === false) toast('לא ניתן לפתוח את הספר');
        else closeSearch();
      });
      box.appendChild(b);
    });
  }

  // ------------------------------------------------------------------ search all transcriptions
  // 1.1 (app 2.4): the app's Library search (titles, text and saved results).
  function openTSearch(query) {
    closeMenus();
    $('searchOverlay').hidden = false;
    $('tsearchPanel').hidden = false;
    var input = $('tsearchInput');
    if (query != null) input.value = query;
    input.focus();
    input.select();
    if (input.value.trim()) runTSearch(input.value);
  }
  function fmtDate(isoStr) {
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    try { return d.toLocaleDateString(uiEn() ? 'en-GB' : 'he-IL', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return d.toISOString().slice(0, 10); }
  }
  function foundWhere(it) {
    if (it.in === 'title') return 'נמצא בכותרת';
    if (it.in === 'version') return it.label ? 'נמצא בתוצאה שמורה: ' + it.label : 'נמצא בתוצאה שמורה';
    return 'נמצא בתמלול';
  }
  // The snippet with the searched words marked (plain spelling only).
  function markSnippet(el, text, query) {
    var q = String(query || '').trim();
    var at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (at < 0) { el.textContent = text; return; }
    el.appendChild(document.createTextNode(text.slice(0, at)));
    var m = document.createElement('mark'); m.textContent = text.slice(at, at + q.length); el.appendChild(m);
    el.appendChild(document.createTextNode(text.slice(at + q.length)));
  }
  var tsearchSeq = 0;
  async function runTSearch(query) {
    query = (query || '').trim();
    var box = $('tsResults');
    box.textContent = '';
    if (!query) return;
    var my = ++tsearchSeq;
    var wait = document.createElement('div'); wait.className = 'state';
    wait.innerHTML = '<div class="spinner"></div>'; wait.appendChild(document.createTextNode('מחפש…'));
    box.appendChild(wait);
    var r;
    try { r = await api('/api/plugin/library?q=' + encodeURIComponent(query)); } catch (e) { r = null; }
    if (my !== tsearchSeq) return;
    box.textContent = '';
    var state = function (msg) { var st = document.createElement('div'); st.className = 'state'; st.textContent = msg; box.appendChild(st); };
    if (!r) { setConnected(false); state('אין חיבור לאפליקציית התמלול'); return; }
    if (r.status !== 200) { state('החיפוש נכשל: ' + errorMessage(r)); return; }
    var items = (r.json && r.json.items) || [];
    if (!items.length) { state('לא נמצאו תמלולים או מסמכים עם המילים האלה.'); return; }
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'result' + (doc ? ' is-doc' : '');
      var t = document.createElement('div'); t.className = 'book no-translate'; t.dir = 'auto'; t.textContent = it.title || '—';
      var meta = document.createElement('div'); meta.className = 'meta';
      var parts = [fmtDate(it.created)];
      // K08: a scanned (OCR) document is marked as a document, with its pages.
      var doc = it.source === 'ocr';
      if (doc) parts.push(it.pages === 1 ? 'מסמך סרוק · עמוד אחד' : (it.pages > 1 ? 'מסמך סרוק · ' + it.pages + ' עמודים' : 'מסמך סרוק'));
      var lk = LANGS.filter(function (l) { return l.code === it.language; })[0];
      if (lk && lk.code !== 'auto') parts.push(lk.he);
      else if (it.language === 'yi') parts.push('יידיש');
      else if (it.language && it.language !== 'auto') parts.push(it.language);
      parts.push(foundWhere(it));
      meta.textContent = parts.filter(Boolean).join(' · ');
      var sn = document.createElement('div'); sn.className = 'snip no-translate'; sn.dir = 'auto';
      markSnippet(sn, it.snippet || '', query);
      b.appendChild(t); b.appendChild(meta); b.appendChild(sn);
      b.addEventListener('click', async function () {
        try {
          var o = await api('/api/plugin/command', { method: 'POST', body: { action: 'open-item', id: it.id } });
          if (o.status !== 200) { toast(errorMessage(o)); return; }
          toast(doc ? 'המסמך נפתח בחלון של קול סופר' : 'התמלול נפתח בחלון של קול סופר');
        } catch (e) {
          noConnection(e);
        }
      });
      box.appendChild(b);
    });
  }

  // ------------------------------------------------------------------ wiring
  function wire() {
    $('tabLive').addEventListener('click', function () { selectTab('live'); });
    $('tabFile').addEventListener('click', function () { selectTab('file'); });
    $('micBtn').addEventListener('click', toggleLive);
    $('pickBtn').addEventListener('click', pickFile);
    $('cancelBtn').addEventListener('click', function () { command('cancel'); });
    $('copyAllBtn').addEventListener('click', function () { copyText(transcriptText()); });
    $('saveBtn').addEventListener('click', function () { saveTranscript().catch(function (e) { toast('השמירה נכשלה'); console.error(e); }); });
    $('clearBtn').addEventListener('click', clearAll);
    $('tsBtn').addEventListener('click', function () { S.showTs = !S.showTs; writePref(PREF_TS, S.showTs); render(); });
    $('showAppBtn').addEventListener('click', function () { command('show'); });
    $('libraryBtn').addEventListener('click', function () { command('show'); });
    $('aiSetupBtn').addEventListener('click', function () { command('show'); });
    $('heNoteBtn').addEventListener('click', function () { command('show'); });
    $('langSel').addEventListener('change', function () {
      var li = langInfo($('langSel').value);
      setEngine(li.code, modelFor(li.code));
    });
    $('modelSel').addEventListener('change', function () { setEngine($('langSel').value, $('modelSel').value); });
    $('retryBtn').addEventListener('click', function () { if (!S.loopRunning) { S.paused = false; syncLoop(); } toast('מנסה להתחבר…'); });
    setupInstallGuide();
    $('searchClose').addEventListener('click', closeSearch);
    $('searchOverlay').addEventListener('click', closeSearch);
    $('searchForm').addEventListener('submit', function (e) { e.preventDefault(); runSearch($('searchInput').value); });
    // 1.1: automatic cleanup, word lists for files, Search all transcriptions
    $('autoCleanSel').addEventListener('change', function () { setAutoClean($('autoCleanSel').value); });
    $('cleanPrefixChk').addEventListener('change', function () { setCleanPrefix($('cleanPrefixChk').checked); });
    $('wordsSel').addEventListener('change', function () { S.words = $('wordsSel').value; writeStr(PREF_WORDS, S.words); });
    $('tsearchBtn').addEventListener('click', function () { openTSearch(null); });
    $('tsearchClose').addEventListener('click', closeSearch);
    $('tsearchForm').addEventListener('submit', function (e) { e.preventDefault(); runTSearch($('tsearchInput').value); });

    // selection
    $('selAll').addEventListener('click', selectAll);
    $('selClear').addEventListener('click', clearSel);
    $('selCopy').addEventListener('click', function () {
      copyText(S.lines.filter(function (l) { return S.sel[l.id]; }).map(function (l) { return l.text; }).join('\n'));
    });

    // AI
    $('scopeAll').addEventListener('click', function () { S.scope = 'all'; renderAi(); });
    $('scopeSel').addEventListener('click', function () { if (selIds().length) { S.scope = 'sel'; renderAi(); } });
    Array.prototype.forEach.call(document.querySelectorAll('[data-menu]'), function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); toggleMenu(b); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ai]'), function (b) {
      b.addEventListener('click', function () {
        closeMenus();
        // App 2.1 has Quick clean / Full clean; older apps the two old cleanups.
        var a = b.dataset.legacy && !aiHas(b.dataset.ai) ? b.dataset.legacy : b.dataset.ai;
        runAi({ action: a, label: ACTION_LABELS[a] || (a === 'title' ? 'כותרת' : 'סיכום') });
      });
    });
    buildPolishMenu();
    document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.menu')) closeMenus(); });
    $('aiStop').addEventListener('click', function () { stopAi(false); });
    $('askBtn').addEventListener('click', function () {
      closeMenus();
      var f = $('askForm');
      f.hidden = !f.hidden;
      if (!f.hidden) $('askInput').focus();
    });
    $('askCancel').addEventListener('click', function () { $('askForm').hidden = true; });
    $('askForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('askInput').value.replace(/^\s+|\s+$/g, '');
      if (!q) { $('askInput').focus(); return; }
      runAi({ action: 'ask', question: q, label: q, userLabel: true });
    });
    $('sheetClose').addEventListener('click', closeSheet);
    $('aiReplace').addEventListener('click', function () { replaceLines().catch(function (e) { console.error(e); toast('ההחלפה נכשלה'); }); });
    $('aiUndo').addEventListener('click', function () { undoReplace().catch(function (e) { console.error(e); }); });
    $('aiInsert').addEventListener('click', insertBlock);
    $('aiCopy').addEventListener('click', function () { if (S.run) copyText(currentOutText(S.run)); });
    var aiSearch = $('aiSearch');
    aiSearch.addEventListener('mousedown', function (e) { e.preventDefault(); aiSearch._sel = selectedTextIn($('aiOut')); });
    aiSearch.addEventListener('click', function () {
      if (!S.run) return;
      openSearch(aiSearch._sel || defaultQuery(currentOutText(S.run)));
      aiSearch._sel = '';
    });
    $('aiOut').addEventListener('input', function () { renderSheetActions(); });
    $('aiOut').addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') e.target.blur(); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (document.querySelector('.menu.open')) { closeMenus(); return; }
        if (!$('searchPanel').hidden || !$('tsearchPanel').hidden) { closeSearch(); return; }
      }
      if (e.ctrlKey && e.code === 'Space' && !$('micBtn').disabled) { e.preventDefault(); toggleLive(); }
    });
  }

  wire();
  render();
  renderDoc();

  window.__hltRender = function () { render(); renderDoc(); renderSheet(); };
  Otzaria.on('plugin.boot', function (payload) {
    if (S.booted) return;
    S.booted = true;
    if (window.__hltI18n) window.__hltI18n.setHostLanguage(payload && payload.app && payload.app.language);
    applyTheme(payload && payload.theme);
    if (window.Katvan) window.Katvan.boot(payload);
    syncLoop();
  });
  Otzaria.on('theme.changed', function (t) { applyTheme(t); if (window.Katvan) window.Katvan.theme(t); });
  // For the shell (settings tab): read-only view of the connection.
  window.__katvanDictation = {
    connected: function () { return !!S.connected; },
    // K13: what the app offers (hello's features) and one request to it, for
    // the OCR tab's "KolScribe's models".
    has: function (f) { return !!(S.connected && S.features && S.features[f]); },
    api: function (path, opts) { return api(path, opts); },
    reason: function () { return connReason(); },
    render: function () { render(); renderDoc(); },
    // Library search from the other tabs (OCR text, the page menu); the panel
    // lives in this tab, so כתבן switches here first.
    search: function (q) { if (window.Katvan) window.Katvan.select('dictation', false); openSearch(String(q || '').replace(/\s+/g, ' ').trim().slice(0, 200)); },
  };
  // Leaving the tab: stop polling (transcription carries on in the desktop
  // app); on return, catch up from where we were.
  Otzaria.on('plugin.suspended', function () { S.paused = true; });
  Otzaria.on('plugin.resumed', function () { S.paused = false; syncLoop(); });
})();
