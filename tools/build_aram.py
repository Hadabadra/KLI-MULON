"""בונה את data/aram.js — לשונית ״ארמית״ של התוסף ״קונקורדנציה״:
כל צורות המילים שבתלמוד הבבלי ובתלמוד הירושלמי (מספר המופעים והמקום הראשון), ומילוני הארמית־עברית של אוצריא.
  python3 tools/build_aram.py <תיקיית אוצריא שבספרייה> <assets/dictionary.json של אוצריא>
מקורות: zevisvei/otzaria-library (sefariaToOtzaria/sefaria_export/ספרים/אוצריא) · Otzaria/otzaria (assets/dictionary.json).
הפורמט: w = "מילה~בבלי~ספר.דף~ירושלמי~ספר.פרק,הלכה|…"; d = {מילה: [[ניקוד, פירוש, מילון]…]}. הפירושים עוברים את BADDEF של clean-unsuitable.py."""
import collections, glob, json, os, re, sys
LIB, DIC = sys.argv[1:3]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
NIK = re.compile("[\u0591-\u05bd\u05bf-\u05c7]"); WORD = re.compile(r"""[א-ת]+(?:["'][א-ת]+)*'?""")
ORDER = "ברכות|שבת|עירובין|פסחים|שקלים|יומא|סוכה|ביצה|ראש השנה|תענית|מגילה|מועד קטן|חגיגה|יבמות|כתובות|נדרים|נזיר|סוטה|גיטין|קידושין|בבא קמא|בבא מציעא|בבא בתרא|סנהדרין|מכות|שבועות|עבודה זרה|הוריות|זבחים|מנחות|חולין|בכורות|ערכין|תמורה|כריתות|מעילה|תמיד|נדה".split("|")
YER = "ברכות|פאה|דמאי|כלאים|שביעית|תרומות|מעשרות|מעשר שני|חלה|ערלה|בכורים|שבת|עירובין|פסחים|יומא|שקלים|סוכה|ראש השנה|ביצה|תענית|מגילה|חגיגה|מועד קטן|יבמות|סוטה|כתובות|נדרים|נזיר|גיטין|קידושין|בבא קמא|בבא מציעא|בבא בתרא|סנהדרין|שבועות|עבודה זרה|מכות|הוריות|נדה".split("|")
def plain(t):
    t = NIK.sub("", re.sub(r"<[^>]+>", "", t)).replace("&nbsp;", " ")
    for a, b in (("''", "\""), ("־", " "), ("״", '"'), ("׳", "'"), ("װ", "וו"), ("ױ", "וי"), ("ײ", "יי")): t = t.replace(a, b)
    return t
def words(t):
    for w in WORD.findall(plain(t)):
        m = re.match(r'^([והבלכמשד]{1,3})"([א-ת]{2,}.*)$', w)   # אות שימוש לפני ציטוט: ב"אשרי = באשרי (ולא ראשי תיבות)
        if m and '"' not in m.group(2): w = m.group(1) + m.group(2)
        yield w
rec, books = {}, []
def scan(folder, names, prefix, k):
    files = {os.path.basename(f)[:-4]: f for f in glob.glob(os.path.join(LIB, folder, "**", "*.txt"), recursive=True)}
    for n in names:
        f = files.pop(prefix + n, None)
        if not f:
            if prefix or n != "שקלים": sys.exit("חסר: " + prefix + n)
            continue
        i = len(books); books.append(prefix + n); ch = ref = ""
        for line in open(f, encoding="utf-8"):
            h = re.match(r"<h([1-6])>(.*?)</h\1>", line)
            if h:
                t = plain(h.group(2)).strip()
                if t.startswith("דף "): ref = t[3:]
                elif t.startswith("פרק "): ch = ref = t[4:]
                elif t.startswith("הלכה "): ref = ch + "," + t[5:]
                continue
            for w in words(line):
                r = rec.setdefault(w, [0, "", 0, ""])
                if not r[k]: r[k + 1] = f"{i}.{ref}"
                r[k] += 1
    if files: print("לא נכללו:", *files)
scan("תלמוד בבלי", ORDER, "", 0); scan("תלמוד ירושלמי", YER, "תלמוד ירושלמי ", 2)
BAD = re.compile(re.search(r'BADDEF = re\.compile\(r"""(.*?)"""', open(os.path.join(ROOT, "tools/clean-unsuitable.py"), encoding="utf-8").read(), re.S).group(1).replace("\n", ""))
SAFE = {("זיין", "מזין"), ("נשקי", "אצעדה, כלי זיין, נשק ברזל *** נשקתי")}   # כלי נשק ומזון — לא תוכן שיש לסנן
SRC = ["מילון פשיטא", "מילון שיח ישראל", "מפירוש אונקלוס על התורה", "מושגים ואישים"]
dic, skip = {}, []
norm = lambda s: re.sub(r"\s+", " ", re.sub(r"""[^א-ת"' ]""", "", plain(s))).strip()
for s, a in json.load(open(DIC, encoding="utf-8")).items():
    for e in a:
        for k, v in e.items():
            if (k, v) not in SAFE and BAD.search(NIK.sub("", v)): skip.append(k); continue
            n = norm(k)
            if not n: continue
            for m in v.split("***"):
                g = re.match(r"\s*\{([^}]*)\}\s*(.*)", m, re.S); nk, d = (g.group(1), g.group(2)) if g else (k if NIK.search(k) else "", m)
                d = re.sub(r"\s+", " ", d).strip()
                x = [nk.strip(), d, SRC.index(s)]
                if d and x not in dic.setdefault(n, []): dic[n].append(x)
w = "|".join(f"{k}~{r[0] or ''}~{r[1]}~{r[2] or ''}~{r[3]}" for k, r in sorted(rec.items()))
with open(os.path.join(ROOT, "data/aram.js"), "w", encoding="utf-8") as f:
    f.write("/* נוצר בידי tools/build_aram.py — לא לערוך ידנית */\nwindow.KK_ARAM=" + json.dumps({"books": books, "src": SRC, "w": w, "d": dic}, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(len(rec), "צורות;", sum(1 for r in rec.values() if r[0]), "בבלי;", sum(1 for r in rec.values() if r[2]), "ירושלמי;", len(dic), "ערכי מילון; סוננו", len(skip))
