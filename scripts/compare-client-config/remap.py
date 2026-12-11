"""Rewrites the v3 layer ids in a /public/maps/:map response to the v2 ids.

v3 gives every layer a new id (the DisplayLayer, SearchLayer, EditingLayer or
LayerInstance id), so a plain diff shows every layer as missing and extra.
Display layers are paired by v3's mapConfig.legacyLayerIds (v2 id -> v3 id),
which is then left out of the output. Other ids are paired in each list where
both have the same layers: the layers of a
layerswitcher group (same group ids in both), the baselayers, the wfslayers
and the wfstlayers. In a list, layers are paired by what they show (caption,
url, layers), and those left over by position, as the order may differ. Every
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


def layer_keys(d):
    """Each layer's id -> what it shows, from layersConfig."""
    keys = {}
    for layers in d["layersConfig"].values():
        for layer in layers:
            keys[layer["id"]] = json.dumps(
                [layer.get("caption"), layer.get("url"), layer.get("layers")],
                ensure_ascii=False,
            )
    return keys


keys2, keys3 = layer_keys(v2), layer_keys(v3)
ids = {}

# The seed keeps each display layer's v2 id; the translator sends the table.
for old, new in v3["mapConfig"].pop("legacyLayerIds", {}).items():
    ids[new] = old


def pair(a_ids, b_ids):
    """Pairs v2 ids a_ids with v3 ids b_ids: by key, then by position."""
    paired = set(ids.values())
    left_a = [x for x in a_ids if x not in paired]
    left_b = []
    for y in b_ids:
        if y in ids:
            continue
        match = next((x for x in left_a if keys2.get(x) == keys3.get(y)), None)
        if match is None:
            left_b.append(y)
        else:
            ids[y] = match
            left_a.remove(match)
    for x, y in zip(left_a, left_b):
        ids[y] = x


def walk(a, b):
    pair(
        [x["id"] for x in a.get("layers", [])],
        [y["id"] for y in b.get("layers", [])],
    )
    groups_b = {g["id"]: g for g in b.get("groups", [])}
    for g in a.get("groups", []):
        if g["id"] in groups_b:
            walk(g, groups_b[g["id"]])


walk(layerswitcher(v2), layerswitcher(v3))
pair(
    [x["id"] for x in layerswitcher(v2)["baselayers"]],
    [y["id"] for y in layerswitcher(v3)["baselayers"]],
)
for bucket in ("wfslayers", "wfstlayers"):
    pair(
        [x["id"] for x in v2["layersConfig"][bucket]],
        [y["id"] for y in v3["layersConfig"][bucket]],
    )

text = json.dumps(v3, ensure_ascii=False)
for new, old in ids.items():
    text = text.replace(json.dumps(new), json.dumps(old))
open(sys.argv[3], "w").write(text)
print(f"{len(ids)} layer ids remapped")
