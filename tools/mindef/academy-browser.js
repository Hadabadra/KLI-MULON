// 4.6.0 (#108): איסוף פירושים ממאגר המונחים של האקדמיה (וראשי תיבות מוויקימילון) — מתוך הדפדפן.
// האתר terms.hebrew-academy.org.il חוסם הורדה ממוחשבת משרתים (Cloudflare), אבל נפתח רגיל בדפדפן.
// שימוש: פותחים בדפדפן דף כלשהו באתר המונחים (למשל https://terms.hebrew-academy.org.il/munnah/83215_1/),
// מדביקים את הקובץ הזה בקונסולה, ומריצים: await kkRun('<קישור raw לקובץ academy-missing.tsv>').
// בסוף: kkTsv() מחזיר TSV (A <tab> מילה <tab> פירוש), שמעלים לריפו ומעבדים ב-make_sourced.py.
window.kkParse = function (h) {
  const d = new DOMParser().parseFromString(h, 'text/html'), out = [];
  d.querySelectorAll('.keta_thumbnail').forEach(k => {
    const dom = ((k.querySelector('.keta_nose') || {}).textContent || '').replace(/\s*\(.*?\)\s*/g, '').trim();
    const heb = [...new Set([...k.querySelectorAll('.keta_munnah-ktiv-male a, .keta_munnah-meudkan a')].map(a => a.textContent.replace(/[֑-ׇ]/g, '').trim()))];
    out.push({ dom, heb });
  });
  return out;
};
window.kkGloss = function (word, blocks) {
  if (!blocks.length) return '';
  const isHeb = s => /[א-ת]/.test(s);
  const doms = [...new Set(blocks.map(b => b.dom).filter(Boolean))].slice(0, 2);
  const heb = [...new Set(blocks.flatMap(b => b.heb).filter(s => isHeb(s) && s !== word))].slice(0, 2);
  const lat = [...new Set(blocks.flatMap(b => b.heb).filter(s => !isHeb(s)))].slice(0, 2);
  let g = heb.length ? heb.join(', ') : 'מונח מקצועי';
  if (lat.length) g += ' (' + lat.join(', ') + ')';
  if (doms.length) g += ' — ' + doms.join('; ');
  return g;
};
window.kkRes = {};
window.kkRun = async function (listUrl) {
  const L = (await fetch(listUrl).then(r => r.text())).trim().split('\n').map(l => l.split('\t'));
  let i = 0;
  const worker = async () => {
    while (i < L.length) {
      const [w, id] = L[i++];
      try { const r = await fetch('/munnah/' + id + '_1/'); if (r.ok) kkRes[w] = kkGloss(w, kkParse(await r.text())); } catch (e) { /* ננסה בהרצה הבאה */ }
      await new Promise(r => setTimeout(r, 150)); // לא להעמיס על האתר
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return Object.keys(kkRes).length;
};
window.kkTsv = () => Object.entries(kkRes).map(([w, g]) => 'A\t' + w + '\t' + String(g).replace(/[\t\n]/g, ' ')).join('\n') + '\n';
