#!/usr/bin/env python3
"""4.17.0 (#178, #180): ערכי התוסף "אנצ׳ תורנית" (local.hamichlol.torani) — כמילים וצירופים בלשון הקודש, וקישור לערך.
מוריד את החבילה מחנות אוצריא וכותב data/hamichlol-titles.js:
  window.HAMICHLOL_TITLES = { "<כותרת בלי סוגריים>": [[id] או [id, כותרת מלאה], ...] }   — לחיפוש ולפתיחת הערך
  window.HAMICHLOL_WORDS  = [[כותרת בלי סוגריים, "תחום › תת-תחום", id], ...]           — מילים/צירופים במילון
רק כותרת, תחום ומזהה — בלי תוכן הערכים. התוסף כבר מסנן לדברי תורה מובהקים; כאן מסוננים בנוסף לפי BLOCK_ENC שב-js/core.js.
  python3 tools/build_hamichlol.py
"""
import io, json, re, urllib.request, zipfile
STORE_ID = '6b1edbb1496767f325ef04fa'
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(f'https://otzaria.org/api/plugins/{STORE_ID}/download', timeout=120).read()))
man = json.loads(z.read('manifest.json').decode('utf-8'))
s = z.read('catalog.js').decode('utf-8')
cat, _ = json.JSONDecoder().raw_decode(s, s.index('['))
core = open('js/core.js', encoding='utf-8').read()
BLOCK = re.compile(re.search(r'const BLOCK_ENC = /(.+?)/;', core).group(1))
def norm(t):
    t = re.sub('[֑-ׇ]', '', t); t = re.sub(r'\s*\([^)]*\)\s*', ' ', t)
    t = t.replace('״', '"').replace('׳', "'").replace('־', ' ').replace('-', ' ')
    return re.sub(r'\s+', ' ', t).strip()
idx, words, skipped = {}, [], 0
for a in cat:
    k = norm(a['title'])
    idx.setdefault(k, []).append([a['id']] if a['title'] == k else [a['id'], a['title']])
    path = ' › '.join(x for x in (a.get('navPath') or [a.get('root'), a.get('sub')]) if x)
    if BLOCK.search(a['title'] + ' ' + path): skipped += 1; continue
    words.append([k, path, a['id']])
with open('data/hamichlol-titles.js', 'w', encoding='utf-8') as f:
    f.write('// נוצר ע״י tools/build_hamichlol.py מתוך "אנצ׳ תורנית" ' + man.get('version', '') + ' — כותרות, תחומים ומזהים בלבד. לא לערוך ידנית.\n')
    f.write('window.HAMICHLOL_VERSION=' + json.dumps(man.get('version', '')) + ';\n')
    f.write('window.HAMICHLOL_TITLES=' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')
    f.write('window.HAMICHLOL_WORDS=' + json.dumps(words, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(cat), 'ערכים;', len(words), 'מילים/צירופים;', skipped, 'סוננו;', sum(' ' in w[0] for w in words), 'צירופים')
