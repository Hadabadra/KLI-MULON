"""שומר ב-tools/unfiltered.json.gz את מה ש-clean-unsuitable.py מחק, כדי ש-build-variant.js יבנה את הגרסה שאינה מסוננת.
  python3 tools/build_unfiltered.py <תיקיית data שלפני הניקוי, למשל מהתג v4.37.0>"""
import gzip, json, os, re, sys
OLD = sys.argv[1]; NEW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data")
rd = lambda d, n: open(os.path.join(d, n + ".js"), encoding="utf-8").read()
val = lambda t: json.JSONDecoder().raw_decode(re.split(r"window\.KK_\w+\s*=\s*", t, maxsplit=1)[1])[0]
out = {}
for n in ("academy", "loaz", "loazdef", "wikdef", "mindef"):
    a, b = val(rd(OLD, n)), val(rd(NEW, n)); out[n] = {k: v for k, v in a.items() if k not in b}
for n in ("milog", "wikt"):
    b = set(val(rd(NEW, n)).split("|")); out[n] = [w for w in val(rd(OLD, n)).split("|") if w not in b]
def hs(d):
    r = set()
    for i in range(1, 7):
        for m in re.finditer(r'"(?:[^"\\]|\\.)*"', rd(d, f"hspell-{i}")): r.update(json.loads(m.group(0)).split("|"))
    return r
out["hspell"] = sorted(hs(OLD) - hs(NEW))
p = os.path.join(NEW, "../tools/unfiltered.json.gz")
with open(p, "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as g: g.write(json.dumps(out, ensure_ascii=False).encode())
print({k: len(v) for k, v in out.items()}, os.path.getsize(p))
