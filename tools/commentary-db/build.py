#!/usr/bin/env python3
"""4.17.0 (#179, #168) — ״לשון הקודש כמפרש״: מסד ספרים אישי לאוצריא 0.9.99 (docs/personal_databases.md במאגר אוצריא),
כמו ״עינים למקרא כמפרש״ (Hadabadra/madaei-hatanach tools/commentary-db/build.py). ספר ״לשון הקודש על <ספר>״ לכל ספר
תנ״ך, שורה לכל פסוק שיש בו מילים מפורשות, ו-external_link (connectionType=SOURCE) אל הפסוק — כך השורה מופיעה בחלונית
המפרשים. רק פירושים מהימנים: פירושי התוסף עצמו, כשניקוד המילה בפסוק זהה לניקוד הערך (ר׳ glosses.js).
  python3 tools/commentary-db/fetch-tanakh.py /tmp/tanakh
  node tools/commentary-db/glosses.js /tmp/tanakh/tanakh.json /tmp/kli-gl.json /tmp/tanakh/tanakh-nikud.json
  python3 tools/commentary-db/build.py /tmp/kli-gl.json [פלט.db]
"""
import json, os, sqlite3, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/kli-gl.json'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'dist/leshon-hakodesh.db'
VER = json.load(open('manifest.json', encoding='utf8'))['version']
BOOKS = ['בראשית','שמות','ויקרא','במדבר','דברים','יהושע','שופטים','שמואל א','שמואל ב','מלכים א','מלכים ב','ישעיהו','ירמיהו','יחזקאל',
         'הושע','יואל','עמוס','עובדיה','יונה','מיכה','נחום','חבקוק','צפניה','חגי','זכריה','מלאכי','תהלים','משלי','איוב','שיר השירים',
         'רות','איכה','קהלת','אסתר','דניאל','עזרא','נחמיה','דברי הימים א','דברי הימים ב']
def heb(n):
    out = ''
    for v, c in [(400,'ת'),(300,'ש'),(200,'ר'),(100,'ק')]:
        while n >= v: out += c; n -= v
    if n in (15, 16): return out + ('טו' if n == 15 else 'טז')
    for v, c in [(90,'צ'),(80,'פ'),(70,'ע'),(60,'ס'),(50,'נ'),(40,'מ'),(30,'ל'),(20,'כ'),(10,'י'),(9,'ט'),(8,'ח'),(7,'ז'),(6,'ו'),(5,'ה'),(4,'ד'),(3,'ג'),(2,'ב'),(1,'א')]:
        while n >= v: out += c; n -= v
    return out
esc = lambda s: str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
G = json.load(open(SRC, encoding='utf8'))
STORE = 'https://otzaria.org/plugins/6ade7923afc55cf35f057cf1'; GH = 'https://github.com/Hadabadra/KLI-MULON'
os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
if os.path.exists(OUT): os.remove(OUT)
db = sqlite3.connect(OUT); c = db.cursor()
c.executescript('''
CREATE TABLE schema_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE category (id INTEGER PRIMARY KEY, parentId INTEGER, title TEXT NOT NULL, level INTEGER NOT NULL DEFAULT 0, orderIndex INTEGER NOT NULL DEFAULT 999, heShortDesc TEXT, heDesc TEXT);
CREATE TABLE book (id INTEGER PRIMARY KEY, categoryId INTEGER NOT NULL, title TEXT NOT NULL, heShortDesc TEXT, heDesc TEXT, orderIndex INTEGER NOT NULL DEFAULT 999, totalLines INTEGER NOT NULL DEFAULT 0);
CREATE TABLE line (id INTEGER PRIMARY KEY, bookId INTEGER NOT NULL, lineIndex INTEGER NOT NULL, content TEXT NOT NULL, heRef TEXT);
CREATE TABLE external_link (sourceBookId INTEGER NOT NULL, sourceLineIndex INTEGER NOT NULL, targetSource TEXT, targetTitle TEXT NOT NULL, targetRef TEXT, targetLineIndex INTEGER, connectionType TEXT);
''')
mj, mn, pt = (int(x) for x in VER.split('.'))
meta = {'library_id': 'leshon-hakodesh', 'library_name': 'לשון הקודש', 'db_version': str(mj * 10000 + mn * 100 + pt),
        'description': 'לשון הקודש כמפרש על פסוקי התנ״ך: פירוש קצר למילים שבפסוק, מתוך התוסף לשון הקודש (חד בדרא). רק פירושים שנכתבו בתוסף למילה, כשניקודה בפסוק זהה.',
        'author': 'חד בדרא'}
# #1108: עדכון מתוך אוצריא — מקור עדכונים חתום (tools/commentary-db/db-update.py). המפתח הציבורי והכתובת קבועים לתמיד.
import os as _os
if _os.environ.get('DB_UPDATE_PUBKEY'):
    meta['update_manifest_url'] = _os.environ.get('DB_UPDATE_MANIFEST_URL') or 'https://github.com/Hadabadra/KLI-MULON/releases/download/db-latest/manifest.json'
    meta['update_public_key'] = _os.environ['DB_UPDATE_PUBKEY']
c.executemany('INSERT INTO schema_meta VALUES (?,?)', meta.items())
c.execute('INSERT INTO category VALUES (1, NULL, ?, 0, 1, ?, NULL)', ('לשון הקודש', 'פירוש המילים של התוסף לשון הקודש לפי פסוקי התנ״ך'))
CREDIT = (f'<small>מתוך התוסף <b>לשון הקודש</b> {VER} (חד בדרא) — כל הזכויות שמורות. <a href="{STORE}">התוסף בחנות אוצריא</a> · <a href="{GH}">GitHub</a>. '
          'מוצגים רק פירושים שנכתבו בתוסף למילה עצמה ושניקודם זהה לניקוד בפסוק; מילים רבות עדיין חסרות (ההרחבה תלויה במנוע הוראות המילה לפי ההקשר). '
          'פירוש שגוי — דווחו דרך התוסף.</small>')
lines = links = words = 0
for bi, b in enumerate(BOOKS, 1):
    vs = G.get(b) or []
    if not vs: continue
    title = 'לשון הקודש על ' + b
    c.execute('INSERT INTO book (id, categoryId, title, heShortDesc, orderIndex) VALUES (?,1,?,?,?)', (bi, title, f'פירוש מילים לפסוקי ספר {b}', bi))
    rows = [(f'<h2>{esc(title)}</h2>', None), (CREDIT, None)]
    for ch, v, items in vs:
        body = ' · '.join(f'<b>{esc(it[1] or it[0])}</b> — {esc(it[2])}' + (' <small>(לא אומת)</small>' if len(it) > 4 and it[4] else '') for it in items)
        words += len(items)
        rows.append((f'<b>{heb(ch)}, {heb(v)}</b> ' + body, (ch, v)))
    for li, (content, cv) in enumerate(rows):
        ref = f'{title} {heb(cv[0])}, {heb(cv[1])}' if cv else None
        c.execute('INSERT INTO line (bookId, lineIndex, content, heRef) VALUES (?,?,?,?)', (bi, li, content, ref)); lines += 1
        if cv:
            c.execute('INSERT INTO external_link VALUES (?,?,?,?,?,?,?)', (bi, li, 'official', b, f'{b} {heb(cv[0])}, {heb(cv[1])}', None, 'SOURCE')); links += 1
    c.execute('UPDATE book SET totalLines=? WHERE id=?', (len(rows), bi))
c.executescript('CREATE INDEX idx_line_book_index ON line(bookId, lineIndex); CREATE INDEX idx_external_link_source ON external_link(sourceBookId, sourceLineIndex);')
db.commit(); c.execute('PRAGMA journal_mode=DELETE'); db.close()
print(OUT, 'books', sum(1 for b in BOOKS if G.get(b)), 'lines', lines, 'links', links, 'words', words, 'size', os.path.getsize(OUT))
