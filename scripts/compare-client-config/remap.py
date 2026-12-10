"""Rewrites the v3 layer ids in a /public/maps/:map response to the v2 ids.

v3 gives every layer a new id (the DisplayLayer, SearchLayer, EditingLayer or
LayerInstance id), so a plain diff shows every layer as missing and extra. The
ids are paired by position in the layerswitcher tree (same group ids in both),
by position in the baselayers, and by position in the wfslayers. Every
occurrence of a paired v3 id is then replaced by its v2 id, anywhere in the
response. An id that still differs afterwards was not translated consistently.

Usage: python3 -I remap.py v2.json v3.json v3-remapped.json
"""
import json
import sys

v2 = json.load(open(sys.argv[1]))
v3 = json.load(open(sys.argv[2]))


def layerswitcher(d):
    return next(t for t in d["mapConfig"]["tools"] if t["type"] == "layerswitcher")[
        "options"
    ]


ids = {}


def walk(a, b):
    for x, y in zip(a.get("layers", []), b.get("layers", [])):
        ids[y["id"]] = x["id"]
    groups_b = {g["id"]: g for g in b.get("groups", [])}
    for g in a.get("groups", []):
        if g["id"] in groups_b:
            walk(g, groups_b[g["id"]])


walk(layerswitcher(v2), layerswitcher(v3))
for x, y in zip(layerswitcher(v2)["baselayers"], layerswitcher(v3)["baselayers"]):
    ids[y["id"]] = x["id"]
for bucket in ("wfslayers", "wfstlayers"):
    for x, y in zip(v2["layersConfig"][bucket], v3["layersConfig"][bucket]):
        ids[y["id"]] = x["id"]

text = json.dumps(v3, ensure_ascii=False)
for new, old in ids.items():
    text = text.replace(json.dumps(new), json.dumps(old))
open(sys.argv[3], "w").write(text)
print(f"{len(ids)} layer ids remapped")
