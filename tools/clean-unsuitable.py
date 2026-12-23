"""4.38.0: מוחק מנתוני התוסף מילים ופירושים שאינם ראויים (הרשימה: tools/unsuitable.txt).
  python3 tools/clean-unsuitable.py          # מנקה את data/ ואת tools/mindef/ ; מדפיס סיכום
  python3 tools/clean-unsuitable.py --check  # רק בודק; יוצא בשגיאה אם נשאר משהו (רץ לפני כל שחרור)
להריץ אחרי כל tools/fetch_wordlists.py, tools/build_hspell.py או tools/build_mindef.py."""
import glob, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); CHECK = "--check" in sys.argv
R = {"stem": [], "lemma": [], "key": []}
for l in open(os.path.join(ROOT, "tools/unsuitable.txt"), encoding="utf-8"):
    l = l.rstrip("\n")
    if not l or l[0] == "#": continue
    kind, v = l.split("|", 1); R[kind] += v.split("|") if kind == "key" else v.split()
STEM = re.compile(r"(?:^|[ \-־])[והבכלמש]{0,3}(?:%s)" % "|".join(map(re.escape, R["stem"])))
LEMMA, KEY = set(R["lemma"]), set(R["key"]) | set(R["lemma"])
bad = lambda w: w in KEY or bool(STEM.search(w))
# פירוש שתוכנו אינו ראוי — הפירוש נמחק, והמילה עצמה נשארת (למשל מילה שהיא גם מן המקורות)
BADDEF = re.compile(r"""הומוסקס|הטרוסקס|(?<![א-ת])ה?הומו(?![א-ת]| סאפ)|הומואים|לסבי[תו]|להט"ב|טרנסג|טרנסקס|פורנו|סקסי|סקסוא|ארוטי|אורגזמ|אוננות|פדופיל|סטריפטיז
|יחסי[ ־-]*ה?מין|יחסים מיניים|עבירת מין|אבי?זר מין|אי?בר[י]?[ ־-]*ה?מין|אי?ברי[ ־-]*ה?מין|אי?בר מינו|איבר־מין|מחלת מין|פי הטבעת|(?<![א-ת])[בה]?פות(?![א-ת])|עורל[הת]\S* .*הפין|הפין|דגדגן|אשכים גדולים
|(?:משיכה|נמשכ\S*|הנמשך|תשוקה|התשוקה|תאווה|נטייתו|נטיתו|נטיה|נטייה|נטיותי\S*|עוררות|העוררות|פעילות|פעולה|זהות\S*|סיפוק|הנאה|עונג|פורקן|גירוי|קשר|טיפול|מפגש|תוכן|אופי|תפקוד|בתפקוד|מופקרת|הפקרות|דחפים|מעשים|און|מגע גופני|ביזוי|בתחום|רקע|מעשה בדר"כ|והיצר|המאתגר|מראה) ה?מיני(?:ת|ים|יים)?(?![א-ת])
|שטוף זימה|זנונים|תאוות בשרים|פליטת זרע|\(בוטה\)|סלנג, ?בוטה|גידוף גס|חשיפת הישבן|זיין(?![א-ת])""".replace("\n", ""))
HIT = {}
def note(f, w): HIT.setdefault(f, []).append(w)
P = lambda n: os.path.join(ROOT, "data", n + ".js")
def rd(p): return open(p, encoding="utf-8", newline="").read()
def wr(p, old, new):
    if not CHECK and new != old: open(p, "w", encoding="utf-8", newline="").write(new)
# ---- Hspell: לפי ערך הבסיס
gone, kept = set(), set()
for p in sorted(glob.glob(P("hspell-[0-9]"))):
    t = rd(p)
    def one(m):
        out = []
        for e in json.loads(m.group(0)).split("|"):
            if "\t" not in e: out.append(e); continue
            w, a = e.split("\t", 1)
            an = [x for x in a.split(",") if not (lambda b: b in LEMMA or bad(b))(w if x.rsplit(":", 1)[0] == "=" else x.rsplit(":", 1)[0])]
            if not an or bad(w): gone.add(w); note(os.path.basename(p), w); continue
            if len(an) < a.count(",") + 1: note(os.path.basename(p), w)
            kept.add(w); out.append(w + "\t" + ",".join(an))
        return json.dumps("|".join(out), ensure_ascii=False)
    wr(p, t, re.sub(r'"(?:[^"\\]|\\.)*"', one, t))
gone -= kept
# ---- רשימות מילים
for n in ("milog", "wikt"):
    t = rd(P(n)); i = t.index('="') + 1; j = t.rindex('"') + 1; out = []
    for w in json.loads(t[i:j]).split("|"):
        if bad(w) or w in gone: note(n, w)
        else: out.append(w)
    wr(P(n), t, t[:i] + json.dumps("|".join(out), ensure_ascii=False) + t[j:])
# ---- מילונים {מילה: ...}
for n in ("academy", "loaz", "wikdef", "loazdef", "mindef", "dict"):
    t = rd(P(n)); i = t.index("={") + 1; d, e = json.JSONDecoder().raw_decode(t[i:]); out = {}
    for w, v in d.items():
        s = v if isinstance(v, str) else v[0] if isinstance(v, list) else ""
        if bad(w) or w in gone and n != "dict": note(n, w)
        elif n in ("wikdef", "loazdef", "mindef") and BADDEF.search(s): note(n, w + " (פירוש)")
        else: out[w] = v
    if len(out) != len(d): wr(P(n), t, t[:i] + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + t[i + e:])
for p in sorted(glob.glob(os.path.join(ROOT, "tools/mindef/part-*.txt"))):
    t = rd(p); out = []
    for l in t.splitlines(True):
        w = l.split("|")[0].strip()
        if l[0] != "#" and "|" in l and (bad(w) or w in gone or BADDEF.search(l.split("|")[1])): note("mindef/" + os.path.basename(p), w)
        else: out.append(l)
    wr(p, t, "".join(out))
if os.environ.get("LIST"): json.dump(HIT, open(os.environ["LIST"], "w"), ensure_ascii=False, indent=0)
print("נמצאו" if CHECK else "נמחקו", sum(map(len, HIT.values())), {k: len(v) for k, v in HIT.items()})
if CHECK and HIT: sys.exit("❌ נמצא תוכן שאינו ראוי — להריץ python3 tools/clean-unsuitable.py")
