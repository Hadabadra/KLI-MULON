"""ממיר את tools/common-words.txt (טבלת המילים השכיחות) ל-data/common.js (window.KK_COMMON).
שימוש: python3 tools/build_common.py      — מתיקיית הריפו, אחרי כל עריכה של tools/common-words.txt"""
import json, sys

rows, seen = [], set()
for i, line in enumerate(open('tools/common-words.txt', encoding='utf8'), 1):
    line = line.rstrip('\n')
    if not line.strip() or line[0] == '#': continue
    p = line.split('|')
    if len(p) != 4 or not p[0] or not p[2]: sys.exit(f'שורה {i} לא תקינה: {line}')
    if tuple(p) in seen: continue
    seen.add(tuple(p)); rows.append(p)
with open('data/common.js', 'w', encoding='utf8') as f:
    f.write('/* נוצר מ-tools/common-words.txt בעזרת tools/build_common.py — לא לערוך ידנית */\nwindow.KK_COMMON=[\n')
    f.write(',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n];\n')
print(len(rows), 'שורות')
