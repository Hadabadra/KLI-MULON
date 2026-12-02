"""4.3.0 (#108): פירוש מינימלי למילים שאין להן פירוש במאגר — נכתב בלי מקור, בחלקים (tools/mindef/part-NN.txt).
שורה: מילה|פירוש|שפת המקור (לא חובה)|מקור הפירוש (לא חובה; בלעדיו — "לא אומת — נכתב בלי מקור"). פלט: data/mindef.js — window.KK_MINDEF = {מילה: [פירוש, שפת מקור]}.
   python tools/build_mindef.py
"""
import glob, json, os
out = {}
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "mindef", "part-*.txt"))):
    for line in open(f, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"): continue
        p = [x.strip() for x in line.split("|")]
        if len(p) < 2 or not p[0] or not p[1]: continue
        out.setdefault(p[0], [p[1], p[2] if len(p) > 2 else ""] + ([p[3]] if len(p) > 3 and p[3] else []))
js = "/* פירוש מינימלי (#108) — נכתב בלי מקור, מסומן \"לא אומת\". נוצר ע\"י tools/build_mindef.py מתוך tools/mindef/ */\nwindow.KK_MINDEF=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(os.path.dirname(__file__), "..", "data", "mindef.js"), "w", encoding="utf-8").write(js)
print("mindef:", len(out), "מילים")
