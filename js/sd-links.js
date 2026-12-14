/* 4.16.0 (#176) — ״סדר הדורות״: שם חכם, מחבר או ספר שיש לו ערך בספר — כפתור שפותח את הערך בספר שבספריית אוצריא.
   הנתונים: data/seder-hadorot.js (tools/build_sd_index.py). הלחיצה עוברת במנגנון data-open הקיים (reader.openBook לפי index). */
window.KKSD = (function () {
  const PART = { t: "סדר תנאים ואמוראים", a: "אישים", s: "סדר ספרים" };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function hits(texts) {
    const M = window.KK_SD || {}, out = [], seen = new Set();
    for (const t of texts || []) {
      const k = window.KK ? KK.norm(t || "") : String(t || "").trim(); if (!k) continue;
      for (const v of M[k] || []) if (!seen.has(v[1])) { seen.add(v[1]); out.push(v); }
    }
    return out.slice(0, 6);
  }
  function chips(texts) {
    return hits(texts).map(v => `<button class="chip" data-open="${esc(JSON.stringify({ bookId: "סדר הדורות", index: v[1] }))}" title="פתיחת הערך בספר סדר הדורות (חלק ${esc(PART[v[0]])})">📜 סדר הדורות — ${esc(PART[v[0]])}: ${esc(v[2])}</button>`).join("");
  }
  return { hits, chips };
})();
