#!/usr/bin/env python3
"""4.6.0 (#108): פירושים ממקור — מונחי האקדמיה (terms.hebrew-academy.org.il) וראשי תיבות (ויקימילון).
קלט: קובץ TSV גולמי (A|W <tab> מילה <tab> פירוש) שנאסף מהדפדפן. פלט: part-21-academy.txt, part-22-wikt.txt.
מיון: שם לטיני בלי מילה עברית נרדפת ← סוג/משפחה/סדרה במיון. סינון: מילים שאינן ראויות ← "לא הוכנס פירוש".
   python3 tools/mindef/make_sourced.py <raw.tsv>"""
import re, sys, os
D = os.path.dirname(os.path.abspath(__file__))
FILTER = "סונן על ידי מערכת לשון הקודש על מנת לשמור על לשון קדושה ונקייה!"
W_ = lambda *ws: r"(?<![א-ת])(?:" + "|".join(ws) + r")(?![א-ת])"
BAD = re.compile("|".join([W_("הריון", "לידה", "נרתיק", "נרתיקית", "שחלה", "שחלות", "אשך", "אשכים", "זרעון", "זרעונים", "ביצית", "וסת", "מיני", "מינית", "מיניות", "רבייה", "הפרייה", "עובר",
    "נצרות", "נוצרי", "נוצרית", "כנסייה", "כנסייתי", "ישו", "מסגד", "איסלאם", "מוסלמי", "בודהיזם", "קונסרבטיבי", "רפורמי", "אלילי", "זנות", "סקס", "ארוטי", "מתאמפטמין"),
    r"איבר(?:י)? המין", r"כינוי גנאי לאישה", r"לעישון", r"עבודה זרה", r"הזרם הקונסרבטיבי"]))
BIO = re.compile(r"בעלי חיים|זואולוגיה|בוטניקה|צמחים|חרקים|דגים|עופות|יונקים|זוחלים|רכיכות|פטריות|חיידקים|אצות|ביולוגיה")
FILTER_WORDS = {"הנרתיקים", "שדנות", "אסטרין"}  # נבדקו לפי המונח הלועזי (רפואת אברי רבייה)
def taxo(lat, dom):
    plant = "בוטניקה" in dom or "צמח" in dom or "פטרי" in dom or "אצות" in dom
    kind = "הצמחים" if plant else "בעלי החיים"
    t = lat.strip()
    if re.search(r"(idae|IDAE)$", t): return f"משפחה במיון {kind} ({t})"
    if re.search(r"(aceae|ACEAE)$", t): return f"משפחה במיון הצמחים ({t})"
    if re.search(r"(inae|INAE)$", t): return f"תת־משפחה במיון {kind} ({t})"
    if re.search(r"(ales|ALES|formes|FORMES|ptera|PTERA)$", t): return f"סדרה במיון {kind} ({t})"
    if re.search(r"(oidea|OIDEA)$", t): return f"על־משפחה במיון {kind} ({t})"
    if re.fullmatch(r"[A-Z][a-z]+", t): return f"סוג במיון {kind} ({t})"
    if re.fullmatch(r"[A-Z][a-z]+ [a-z]+", t): return f"מין במיון {kind} ({t})"
    return ""
def fix_academy(w, g):
    m = re.match(r"מונח מקצועי \((.+?)\)(?: — (.+))?$", g)
    if m:
        lats = [x.strip().replace("Latin:", "").strip() for x in m.group(1).split(",")]
        dom = m.group(2) or ""
        if BIO.search(dom):
            for lat in lats:
                t = taxo(lat, dom)
                if t: return t + (f" — {dom}" if dom else "")
        return f"מונח ב{dom} ({', '.join(lats)})" if dom else f"מונח מקצועי ({', '.join(lats)})"
    g = g.replace("Latin: ", "")
    if g.startswith("מונח מקצועי — "): return "מונח ב" + g[len("מונח מקצועי — "):]
    return g
out = {"A": [], "W": []}; filt = {"A": 0, "W": 0}
for line in open(sys.argv[1], encoding="utf-8"):
    p = line.rstrip("\n").split("\t")
    if len(p) < 3 or not p[2].strip(): continue
    k, w, g = p[0], p[1].strip(), re.sub(r"\s+", " ", p[2]).strip()
    if k == "A": g = fix_academy(w, g)
    else:
        g = re.sub(r"\{[^}]*\}", "", g).strip(" .:") 
        g = re.sub(r"\.(?=\S)", ". ", g)
        if len(g) > 110: g = g[:109].rsplit(" ", 1)[0] + "…"
    if BAD.search(g) or BAD.search(w) or w in FILTER_WORDS: g = FILTER; filt[k] += 1
    out[k].append(f"{w}|{g.replace('|', '/')}||" + ("האקדמיה ללשון העברית — מאגר המונחים" if k == "A" else "ויקימילון"))
hdr = {"A": "# חלק 21: מונחי האקדמיה — מילים נרדפות, המונח הלועזי והתחום, כפי שהם במאגר המונחים של האקדמיה ללשון העברית (terms.hebrew-academy.org.il). שם לטיני בלי מילה נרדפת עברית — לפי סיומת השם (משפחה, סדרה, סוג).",
       "W": "# חלק 22: ראשי תיבות — פירוש קצר לפי ויקימילון (he.wiktionary.org)."}
for k, f in (("A", "part-21-academy.txt"), ("W", "part-22-wikt.txt")):
    open(os.path.join(D, f), "w", encoding="utf-8").write(hdr[k] + "\n" + "\n".join(out[k]) + "\n")
print("academy", len(out["A"]), "filtered", filt["A"], "| wikt", len(out["W"]), "filtered", filt["W"])
