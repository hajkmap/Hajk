"""Semantic diff of v2 /config/:map vs v3 /public/maps/:map.

Arrays of objects are matched by a key (id, type, code, ...) instead of index,
so ordering differences do not show up as changes.
Usage: python3 -I compare.py v2.json v3.json
"""
import json
import sys

KEYS = ["id", "code", "type", "name", "mapConfigurationName", "title", "caption"]


def key_of(a, b):
    items = a + b
    if not items or not all(isinstance(i, dict) for i in items):
        return None
    for k in KEYS:
        if not all(i.get(k) is not None and not isinstance(i.get(k), (dict, list)) for i in items):
            continue
        if all(len({str(i[k]).lower() for i in xs}) == len(xs) for xs in (a, b)):
            return k
    return None


out = {"missing": [], "extra": [], "changed": [], "type_only": [], "order": []}


def fmt(v):
    s = json.dumps(v, ensure_ascii=False)
    return s if len(s) <= 140 else s[:137] + "..."


def diff(a, b, path):
    if isinstance(a, dict) and isinstance(b, dict):
        for k in a:
            if k not in b:
                out["missing"].append((path + "." + k, a[k]))
            else:
                diff(a[k], b[k], path + "." + k)
        for k in b:
            if k not in a:
                out["extra"].append((path + "." + k, b[k]))
        return
    if isinstance(a, list) and isinstance(b, list):
        k = key_of(a, b)
        if k:
            ma = {str(i[k]).lower(): i for i in a}
            mb = {str(i[k]).lower(): i for i in b}
            for x in ma:
                p = f"{path}[{k}={ma[x][k]}]"
                if x not in mb:
                    out["missing"].append((p, "<item>"))
                else:
                    diff(ma[x], mb[x], p)
            for x in mb:
                if x not in ma:
                    out["extra"].append((f"{path}[{k}={mb[x][k]}]", "<item>"))
            common_a = [str(i[k]).lower() for i in a if str(i[k]).lower() in mb]
            common_b = [str(i[k]).lower() for i in b if str(i[k]).lower() in ma]
            if common_a != common_b:
                out["order"].append(path)
            return
        if len(a) == len(b):
            for i, (x, y) in enumerate(zip(a, b)):
                diff(x, y, f"{path}[{i}]")
            return
        if sorted(map(json.dumps, a)) == sorted(map(json.dumps, b)):
            out["order"].append(path)
            return
        out["changed"].append((path, a, b))
        return
    if a == b and type(a) == type(b):
        return
    if str(a) == str(b) or (a in ("", None) and b in ("", None)):
        out["type_only"].append((path, a, b))
        return
    out["changed"].append((path, a, b))


v2 = json.load(open(sys.argv[1]))
v3 = json.load(open(sys.argv[2]))
diff(v2, v3, "$")

print(f"== Missing in v3 ({len(out['missing'])}) ==")
for p, v in out["missing"]:
    print(f"  {p} = {fmt(v)}")
print(f"\n== Extra in v3 ({len(out['extra'])}) ==")
for p, v in out["extra"]:
    print(f"  {p} = {fmt(v)}")
print(f"\n== Changed value ({len(out['changed'])}) ==")
for p, a, b in out["changed"]:
    print(f"  {p}\n     v2: {fmt(a)}\n     v3: {fmt(b)}")
print(f"\n== Type/empty-only ({len(out['type_only'])}) ==")
for p, a, b in out["type_only"]:
    print(f"  {p}: {fmt(a)} -> {fmt(b)}")
print(f"\n== Order differs ({len(out['order'])}) ==")
for p in out["order"]:
    print(f"  {p}")
