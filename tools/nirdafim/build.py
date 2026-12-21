"""בונה את data/nirdafim.js מקובצי הקבוצות שבתיקייה זו.
y — יאיר אור: [מילים, אות וסימן, עמוד] · k — הכרמל: [ערך + הפניות, עמוד בקובץ]
python3 tools/nirdafim/build.py"""
import json, pathlib
H = pathlib.Path(__file__).parent
y, k, L = [], [], ''
def gem(n):
    s = ''
    for v, c in ((40, 'מ'), (30, 'ל'), (20, 'כ'), (10, 'י')):
        if n >= v: s += c; n -= v; break
    if s == 'י' and n in (5, 6): return 'ט' + ('ו' if n == 5 else 'ז')
    return s + (' אבגדהוזחט'[n] if n else '')
for l in open(H / 'yair-or.txt', encoding='utf8'):
    l = l.strip()
    if not l or l[0] == '#': continue
    if l[0] == '@': L = l[1:]; continue
    p, s, w = l.split('|'); y.append([[x.strip() for x in w.split(',')], f'אות {L} סימן {gem(int(s))}', int(p)])
for l in open(H / 'karmel.txt', encoding='utf8'):
    if l[0] == '#' or '|' not in l: continue
    p, w, r = l.strip().split('|'); k.append([[w] + [x.strip() for x in r.split(',')], int(p)])
(H.parents[1] / 'data/nirdafim.js').write_text('window.KK_NIR=' + json.dumps({'y': y, 'k': k}, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')
print(len(y), 'קבוצות מיאיר אור,', len(k), 'ערכים מהכרמל')
