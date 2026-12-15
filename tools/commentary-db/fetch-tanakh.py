#!/usr/bin/env python3
"""4.17.0 (#179): טקסט התנ״ך לבניית ״לשון הקודש על <ספר>״ — מספריא (נחלת הכלל):
״Tanach with Text Only״ (לחלוקה למילים) ו״Tanach with Nikkud״ (להשוואת הניקוד מול ערך התוסף).
  python3 tools/commentary-db/fetch-tanakh.py <תיקייה>   → tanakh.json, tanakh-nikud.json
"""
import json, os, sys, time, urllib.parse, urllib.request
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/tanakh'
os.makedirs(OUT, exist_ok=True)
EN = {'בראשית':'Genesis','שמות':'Exodus','ויקרא':'Leviticus','במדבר':'Numbers','דברים':'Deuteronomy','יהושע':'Joshua','שופטים':'Judges','שמואל א':'I Samuel','שמואל ב':'II Samuel','מלכים א':'I Kings','מלכים ב':'II Kings','ישעיהו':'Isaiah','ירמיהו':'Jeremiah','יחזקאל':'Ezekiel','הושע':'Hosea','יואל':'Joel','עמוס':'Amos','עובדיה':'Obadiah','יונה':'Jonah','מיכה':'Micah','נחום':'Nahum','חבקוק':'Habakkuk','צפניה':'Zephaniah','חגי':'Haggai','זכריה':'Zechariah','מלאכי':'Malachi','תהלים':'Psalms','משלי':'Proverbs','איוב':'Job','שיר השירים':'Song of Songs','רות':'Ruth','איכה':'Lamentations','קהלת':'Ecclesiastes','אסתר':'Esther','דניאל':'Daniel','עזרא':'Ezra','נחמיה':'Nehemiah','דברי הימים א':'I Chronicles','דברי הימים ב':'II Chronicles'}
for ver, fn in [('Tanach with Text Only', 'tanakh.json'), ('Tanach with Nikkud', 'tanakh-nikud.json')]:
    out = {}
    for he, en in EN.items():
        u = 'https://www.sefaria.org/api/v3/texts/' + urllib.parse.quote(en) + '?version=' + urllib.parse.quote('hebrew|' + ver)
        for t in range(4):
            try:
                out[he] = json.load(urllib.request.urlopen(u, timeout=90))['versions'][0]['text']; break
            except Exception:
                if t == 3: raise
                time.sleep(5)
    json.dump(out, open(os.path.join(OUT, fn), 'w', encoding='utf-8'), ensure_ascii=False)
    print(fn, len(out))
