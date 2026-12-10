"""Checks that every layer a config's tools name is in its layersConfig.

Client finds the layers a tool names (search sources, LayerComparer's chosen
layers, edit services …) by id in layersConfig, and leaves out those it can't
find without a word. remap.py hides such misses from the diff, so run this on
the raw responses, v2 and v3 alike.

Usage: python3 -I check-refs.py config.json [more.json ...]
"""
import json
import sys

# Tool type (lower case) -> option -> layersConfig buckets the ids must be in.
REFS = {
    "search": {"layers": ["wfslayers"], "selectedSources": ["wmslayers"]},
    "layercomparer": {"chosenLayers": ["wmslayers", "wmtslayers", "arcgislayers"]},
    "edit": {"activeServices": ["wfstlayers"]},
    "attributeeditor": {"activeServices": ["wfstlayers"]},
    "collector": {"serviceId": ["wfstlayers"]},
    "timeslider": {"layers": ["wmslayers", "wmtslayers"]},
}
# Client's own background ids (BACKGROUND_LAYER_IDS) are not in layersConfig.
SPECIAL_IDS = {"-1", "-2", "-3", "-4"}


def ids_of(value):
    items = value if isinstance(value, list) else [value]
    for item in items:
        if isinstance(item, dict):
            item = item.get("id")
        if item not in (None, ""):
            yield str(item)


def layerswitcher_refs(options):
    def walk(group):
        for layer in group.get("layers", []):
            yield "layerswitcher.groups", layer["id"]
        for sub in group.get("groups", []):
            yield from walk(sub)

    for group in options.get("groups", []):
        yield from walk(group)
    for layer in options.get("baselayers", []):
        yield "layerswitcher.baselayers", layer["id"]
    for preset in options.get("quickAccessPresets", []):
        for layer in preset.get("layers", []):
            yield "layerswitcher.quickAccessPresets", layer["id"]


failed = False
for path in sys.argv[1:]:
    config = json.load(open(path))
    layers = config["layersConfig"]
    in_bucket = {b: {str(l["id"]) for l in layers.get(b, [])} for b in layers}
    every_id = set().union(*in_bucket.values())
    missing = []
    for tool in config["mapConfig"]["tools"]:
        type_ = tool["type"].lower()
        options = tool.get("options") or {}
        if type_ == "layerswitcher":
            for where, id_ in layerswitcher_refs(options):
                if str(id_) not in every_id and str(id_) not in SPECIAL_IDS:
                    missing.append(f"{where}: {id_}")
        for key, buckets in REFS.get(type_, {}).items():
            known = set().union(*(in_bucket.get(b, set()) for b in buckets))
            for id_ in ids_of(options.get(key, [])):
                if id_ not in known and id_ not in SPECIAL_IDS:
                    missing.append(f"{type_}.{key}: {id_}")
    print(f"{path}: {len(missing)} layer reference(s) not in layersConfig")
    for line in missing:
        print(f"  {line}")
    failed = failed or bool(missing)

sys.exit(1 if failed else 0)
