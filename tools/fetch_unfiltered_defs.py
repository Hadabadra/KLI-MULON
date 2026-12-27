"""מביא מוויקימילון (CC BY-SA) פירוש למילים שסוננו ואין להן פירוש במאגר, אל tools/unfiltered-defs.json. רק ״לשון עברית״ משתמשת בו.
  python3 tools/fetch_unfiltered_defs.py <תיקיית data שלפני הניקוי, מהתג v4.37.0>"""
import gzip, json, os, re, sys
T = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, T)
import fetch_wordlists as fw
val = lambda n: json.JSONDecoder().raw_decode(re.split(r"window\.KK_\w+\s*=\s*", open(os.path.join(sys.argv[1], n + ".js"), encoding="utf-8").read(), maxsplit=1)[1])[0]
X = json.loads(gzip.open(os.path.join(T, "unfiltered.json.gz")).read()); M = val("mindef")
words = {k for k, v in M.items() if "סונן על ידי" in v[0]}
for n in ("academy", "loaz", "milog", "wikt"): words |= set(X[n])
for l in X["hspell"]:
    w, a = l.split("\t"); words |= {b for b in (x.rsplit(":", 1)[0] for x in a.split(",")) if b != "="} | ({w} if "=:" in a else set())
have = set(val("wikdef")) | set(val("loazdef")) | {k for k, v in M.items() if "סונן על ידי" not in v[0]} | set(val("dict"))
words = sorted(w for w in words if w and w not in have)
class F: count = 0
out = {k: v for k, v in fw.wikt_first_defs(words, F(), "unfiltered").items() if k in set(words)}
json.dump(dict(sorted(out.items())), open(os.path.join(T, "unfiltered-defs.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(words), "בלי פירוש;", len(out), "נמצאו")
