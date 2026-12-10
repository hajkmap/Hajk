# Worklist: Client on API v3 (legacy config)

Client (`apps/client`) still reads the old v2 config format. API v3 translates
its database into that format at `GET /api/v3/public/maps/:map`
(`public.service.ts` + `utils/build-legacy-layers-config.ts`,
`build-client-map-config.ts`, `build-client-layer-tree.ts`). Client switches to
it when `mapserviceBase` contains `/api/v3`.

This list comes from comparing `/api/v2/config/map_1` (develop, App_Data) with
`/api/v3/public/maps/map_1` (admin-ui/main, a database seeded from the same
App_Data). See [Runbook](#runbook-compare-v2-and-v3) for how to rerun it.

Status: ☐ open · ◐ in progress · ☑ done · ✗ won't fix (with reason)

| #   | Item                                               | Status                                      |
| --- | -------------------------------------------------- | ------------------------------------------- |
| 1   | Layer ids in tool options                          | ☑ `68110bfdf`                               |
| 1b  | Search tool without `layers`; no `selectedSources` | ☐ must; do with 6                           |
| 1c  | Map links (`l=`/`gl=`) hold old layer ids          | ☐ must                                      |
| 1d  | Browser-saved state (bookmarks …) holds old ids    | ☐ must; decide: accept or alias             |
| 1e  | Fir/Kir options not checked                        | ☐ must                                      |
| 2   | InfoDialog has no content                          | ☑ Part 2                                    |
| 3   | Layer info is lost                                 | ☑ (this commit)                             |
| 4   | Per-layer settings merged into service             | ☐ serious: per-layer `imageFormat` (schema) |
| 5   | Shared tools keep first map's options              | ☐ seed: keep per-map overrides              |
| 6   | Every map gets every search/edit layer             | ☐ super-important                           |
| M1  | `map.logo` lost its leading `/`                    | ☐ keep it as before                         |
| M2  | `map.measurementMethod` missing in v3              | ☐ add                                       |
| M3  | `internalLayerName` sent to Client                 | ☐ remove from `/public`                     |
| M4  | `themeMapHeaderCaption` as MapSwitcher title       | ☐ remove it; map title is used              |

Order: ~~2~~ → ~~3~~ → 6 with 1b → 5 → 4 (schema decision first) → 1c–1e → minor.

## Bugs

### 1. ☑ Layer ids in tool options don't match the layers

**Done in `68110bfdf`**

v3 gives layers new ids. The seed rewrote them in the layerswitcher only, and
the translator emitted instance ids for search, editing and background layers,
while the admin stores layer ids. Client matches tool options to layers by id,
so on map_1 Search had **no sources** and LayerComparer found **none of its
layers**. `check-refs.py` found 23 dangling references in v3; now 2, the same
as in v2 (id `1`, which layers.json itself lacks).

- **Seed** (`remapToolOptionsLayerIds()` in `prisma/seed.js`) rewrites
  layers.json ids in every tool option that names layers:

  | Tool                  | Option                | New id of    |
  | --------------------- | --------------------- | ------------ |
  | search                | `layers[].id`         | SearchLayer  |
  | search                | `selectedSources[]`   | DisplayLayer |
  | layercomparer         | `chosenLayers[].id`   | DisplayLayer |
  | edit, attributeeditor | `activeServices[].id` | EditingLayer |
  | collector             | `serviceId`           | EditingLayer |
  | timeslider            | `layers[]` (or `.id`) | DisplayLayer |

- **Translator** emits the layer's own id: SearchLayer/EditingLayer id for
  search/editing layers, DisplayLayer id for background layers (the instance
  id where that id is taken; see `backgroundIds` in
  `build-client-layer-tree.ts`).
- **Client**: `isValidLayerId` (`src/utils/Validator.js`) now accepts cuids;
  it dropped every v3 layer from the Backgrounds tab, share links, Bookmarks,
  CommandPalette and the search result map view.

A database seeded before `68110bfdf` must be seeded again.

**Follow-ups found on the way (not part of step 1):**

> _JW comment:_ All followups, b-e, are important to fix.

- 1b ☐ A search tool made in the new admin has no `layers` option (the form has
  no layer picker; search layers are set per map). Client's
  `overrideGlobalSearchConfig` calls `.find` on it: check whether Client
  crashes, and if so let the translator fill `layers` from the map's search
  layers. Likewise, the admin can't set `selectedSources` (WMS layers as
  search sources).
- 1c ☐ Map links that name layers (`l=`/`gl=` in documenthandler documents and
  menus, infoclick templates, links on other sites) still hold layers.json ids.
- 1d ☐ Saved state in users' browsers (bookmarks, favorites) holds old ids.
  Decide: accept, or keep the layers.json id on the layer as an alias.
- 1e ☐ Fir/Kir options (`wfsRealEstateLayer` …) not checked; not in map_1.

### 2. ☑ InfoDialog has no content

Its options are a list of dialogs. The seed spread that list into an object
(`{"0": {...}, "1": {...}}`), so Client saw one dialog without name or text.

> _JW comment:_ I agree.

Fixed:

- **Seed** (`toolOptionsObject()` in `prisma/seed.js`) keeps the list, wrapped
  in an object: `{ "dialogs": [...] }`. Tool options stay objects in v3,
  because the admin and the per-map overrides (`ToolsOnMaps.options`) merge
  them as objects; a bare list would be spread again on the first save.
- **Translator** (`utils/tool-list-options.ts`, used by
  `buildClientToolsForMap`) gives Client the list. It also reads the spread
  form, so a database seeded earlier works without a new seed.
- **AD**: `washClientTools` now drops the dialogs whose `visibleForGroups`
  the user isn't in, as v2 did.

On map_1, Client now gets both dialogs, identical to v2.

Not done: the new admin has no InfoDialog form yet
(`pages/tools/renderers`). When it gets one, it should edit `dialogs`.

### 3. ☑ Layer info is lost

The seed and the translator disagreed on where the info fields live, so on
map_1 20 of 24 layers lost their info text, 18 their info button and 2 their
attribution.

> _JW comment:_ This is serious. Perhaps we must improve the migration (`seed.js`) script?

Decided: `metadata.description` (the admin's Metadata tab, "shown in the
metadata dialog") is the info text Client shows. `layer.description` (General
tab) is internal only and never reaches Client.

Fixed:

- **Translator** (`build-legacy-layers-config.ts`): `infoText` comes from
  `metadata.description` for display, vector and search layers; it came from
  `layer.description`.
- **Seed**: `infoVisible` → `showMetadata`, `attribution` →
  `metadata.attribution`, `infoOpenDataLink` → `metadata.urlOpenData`
  (`infoText` already went to `metadata.description`).

On map_1 the info fields are now identical to v2. A database seeded earlier
must be seeded again for `showMetadata` and attribution.

### 4. ☐ Per-layer settings merged into the service

In v3, image format, WMS version and server type belong to the service, so all
layers of one service share them. map_1: 3 layers changed format (jpeg/png8 →
png), 1 went WMS 1.1.1 → 1.3.0, 1 mapserver → geoserver. Decide whether the
seed should split services when these differ, and check the layers visually.

> _JW comment:_ This is quite serious, I think we must reconsider. It's very probable that we'd want to use at least different `imageFormat` on different layers comming from the same service.

### 5. ☐ Shared tools keep the first map's options (needs larger App_Data)

The seed creates each tool type once and links it to every map, with the
options of the first map file read; only target/position/width/height are kept
per map. Other maps lose their own options: search layers, documenthandler
menus, infodialogs etc. Only visible with more than one map; check with the
real App_Data.

> _JW comment:_ This _can_ be as intended. We want to inherit a lot from one place, but overriding (per map) shoud be possible.

### 6. ☐ Every map gets every search and editing layer

The seed attaches all search/editing layers to every map, and the translator
also adds those not on the map. In v2, the search tool's `layers` picked a
subset per map. Ties in with 1b and 5.

> _JW comment:_ Super-important.

## Minor

- M1 ☐ `map.logo` lost its leading `/` (`/logoLight.png` → `logoLight.png`).
  > _JW comment:_ Not sure here, but perhaps we should keep it as it was previously to improve compatibility with old configs.
- M2 ☐ `map.measurementMethod` doesn't exist in v3: a map can't be set to `sphere`.
  > _JW comment:_ Must be added.
- M3 ☐ `internalLayerName` should be removed from the response sent to Client (on `public/` endpoint). Client doesn't read it, we shouldn't expose it - it's Admin-only.

## Harmless or intended (no action)

- M4 ☐ MapSwitcher title: v2 took the layerswitcher's `themeMapHeaderCaption`
  ("Standardkartan"), v3 takes the map title ("Hajk - open source webGIS").
  > _JW comment:_ This has always been a bug and we are finally about to fix it. `themeMapHeaderCaption` should be removed and map's title should be what's shown in the Map Switcher.
- All layers have new layer ids (cuids). That's expected and they are consistent within the response; see 1c/1d for links.
- Defaults filled in for options the source didn't have (layer fields such as
  `legendUrl`, `workspace`, `keyword`, search tool colors …).
- `visibleForGroups` stripped from tools (AD filtering happens on the server).
- Added fields: `index` on groups/layers, `documenthandler.documentHandlerId`,
  `mapConfig.analytics`, `map.name`, `map.locked`; real `drawOrder` values
  instead of 1000; layer `owner` filled from metadata.
- Removed: `mapConfig.version`, `layersInfo[].styles`, layer
  `timeSliderVisible` and `date` (Client doesn't read them); duplicate
  projections.
- Tool order differs, and `AttributeEditor` became `attributeeditor` (Client
  matches plugin types without regard to case).

## Runbook: compare v2 and v3

One-time: a checkout of `develop` with `npm ci` in `apps/backend`, e.g.

```bash
git worktree add --detach ../hajk-develop origin/develop
(cd ../hajk-develop/apps/backend && npm ci)
```

Then, from the repo root:

```bash
scripts/compare-client-config/run.sh ../hajk-develop             # map_1, this App_Data
scripts/compare-client-config/run.sh ../hajk-develop mymap /path/to/App_Data
```

It drops and seeds the `hajk_compare` database (on the server in
`apps/backend/.env`; your own database is not touched), starts v2 on :3003 and
v3 on :3004, maps v3's ids back to v2's (`remap.py`) and writes a keyed diff
(`compare.py`) to `/tmp/hajk-compare/diff.txt`.

`remap.py` replaces ids everywhere, so it also hides a tool option that names
a layer by a wrong id. `check-refs.py` (run first, on the raw responses)
catches those: it lists every layer a tool names that isn't in layersConfig.
v3 should list no more than v2.

`internalLayerName` differs on every run (the seed makes up names); ignore it.

--

**The scripts and this worklist are scaffolding for the legacy translation:
remove them when Client reads v3's own format.**
