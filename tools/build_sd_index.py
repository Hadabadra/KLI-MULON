#!/usr/bin/env python3
"""#176 — כל ערכי ״סדר הדורות״ (ספריית אוצריא) כקישורים בלשון הקודש: שם חכם / מחבר / ספר → הערך בספר.
data/seder-hadorot.js: window.KK_SD = {מפתח: [[חלק, שורה (0-based), כותרת], ...]}. חלקים: t=סדר תנאים ואמוראים,
a=אישים, s=סדר ספרים. המפתח מנורמל כמו KK.norm (בלי ניקוד, רק אותיות, גרש, גרשיים ורווח), וגם בלי ״ר׳/רבי/רב״ בראש.
  python3 tools/build_sd_index.py "<…/אוצריא/ספרות עזר/תולדות עם ישראל/סדר הדורות.txt>"
"""
import re, sys, json
L = open(sys.argv[1], encoding='utf8').read().split('\n')
at = lambda h: next(i for i, l in enumerate(L) if '<h2>%s</h2>' % h in l)
PARTS = [('t', 'סדר תנאים ואמוראים', 'אישים'), ('a', 'אישים', 'סדר ספרים'), ('s', 'סדר ספרים', 'הגהות')]
def norm(s):
    s = re.sub(r'[֑-ׇ]', '', s).replace('״', '"').replace('׳', "'")
    s = re.sub(r'[^א-ת"\' ]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()
out = {}
def add(k, v):
    if len(k.replace(' ', '')) < 2: return
    lst = out.setdefault(k, [])
    if v not in lst and len(lst) < 8: lst.append(v)
n = 0
for code, h, end in PARTS:
    for i in range(at(h) + 1, at(end)):
        m = re.match(r'^<b>\(?([^<]+)</b>', L[i])
        if not m: continue
        head = m.group(1).strip().rstrip('.,:')
        if re.match(r'^שמות (המחברים|כל הספרים)', head): continue
        k = norm(re.sub(r'\(.*?\)', ' ', head))
        if not k: continue
        v = [code, i, head]; n += 1
        add(k, v)
        k2 = re.sub(r"^(ר'|רבי|רב|רבן|רבינו) ", '', k)
        if k2 != k: add(k2, v); add('רבי ' + k2, v)
js = ('/* כל ערכי ״סדר הדורות״ (ספריית אוצריא): שם → [חלק, שורה, כותרת]. נוצר ע״י tools/build_sd_index.py — אל תערכו ידנית. */\n'
      'window.KK_SD=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
open('data/seder-hadorot.js', 'w', encoding='utf8').write(js)
print('entries', n, 'keys', len(out))
