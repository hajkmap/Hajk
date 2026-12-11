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

| #   | Item                                               | Status                                     |
| --- | -------------------------------------------------- | ------------------------------------------ |
| 1   | Layer ids in tool options                          | ☑ `68110bfdf`                              |
| 1b  | Search tool without `layers`; no `selectedSources` | ☑ Part 10                                  |
| 1c  | Map links (`l=`/`gl=`) hold old layer ids          | ☑ Part 12: alias                           |
| 1d  | Browser-saved state (bookmarks …) holds old ids    | ☑ Part 12: alias                           |
| 1e  | Fir/Kir options not checked                        | ☐ must                                     |
| 2   | InfoDialog has no content                          | ☑ Part 2                                   |
| 3   | Layer info is lost                                 | ☑ Part 3                                   |
| 4   | Per-layer settings merged into service             | ☑ Part 6                                   |
| 5   | Shared tools keep first map's options              | ☑ Part 4                                   |
| 6   | Every map gets every search/edit layer             | ☑ Part 4                                   |
| R1  | Seed stops at an unknown projection, silently      | ☑ Part 5                                   |
| R2  | A group shared by maps gets every map's layers     | ☑ Part 5                                   |
| R3  | Layer order in a shared group differs per map      | ✗ a group has one order                    |
| R4  | MapSwitcher lists every map                        | ☑ Part 8                                   |
| R5  | `labelStyle`/`hasLabelStyle` of sublayers lost     | ☑ Part 7                                   |
| R6  | `legend` lost on some layers                       | ☑ Part 7                                   |
| R7  | Draw order replaced by alphabetical order          | ☑ Part 13                                  |
| R8  | Field lists sent as "a, b" (Client doesn't trim)   | ☑ (this commit)                            |
| R9  | Four map options never reach Client                | ☑ (this commit)                            |
| R10 | A layer without projection gets EPSG:3006          | ☑ (this commit)                            |
| M1  | `map.logo` lost its leading `/`                    | ☑ Part 9                                   |
| M2  | `map.measurementMethod` missing in v3              | ☑ Part 9                                   |
| M3  | `internalLayerName` sent to Client                 | ☑ Part 9                                   |
| M4  | `themeMapHeaderCaption` as MapSwitcher title       | ☑ Part 8                                   |
| A1  | Admin can't edit a map's title                     | ☑ Part 9                                   |
| A2  | Layer `description` is never shown                 | ☑ Part 9: removed                          |
| A3  | Service type looks editable                        | ☑ Part 9                                   |

Order: ~~2~~ → ~~3~~ → ~~6 with 1b and 5~~ → ~~R1, R2~~ → ~~4~~ → ~~R5, R6~~ → ~~R4 with M4~~ → ~~M1–M3, A1–A3~~ → ~~1b admin~~ → ~~6 follow-ups~~ → ~~1c, 1d~~ → ~~R7, R3~~ → ~~`ext`, `op2050_a` (R8–R10)~~ → the other maps → 1e (left to Fir/Kir users).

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

- 1b ☑ A search tool made in the new admin has no `layers` option (the form has
  no layer picker). Client's `overrideGlobalSearchConfig` calls `.find` on it
  and would crash. **Backend done** (with 6): the translator gives Client
  `layers: []` then. **Admin done:** the search form has two pickers:
  - "Search layers" (`layers`): search layers, each with its groups, like
    edit's `activeServices` (the same component, `tool-layers-picker.tsx`).
  - "WMS layers as search sources" (`selectedSources`): display layers of
    WMS services. Client searches their sublayers through each sublayer's
    search url and fields, on maps that have the layer.

  New search tools start with both empty.
- 1c ☑ Map links that name layers (`l=`/`gl=` in documenthandler documents and
  menus, infoclick templates, links on other sites) still hold layers.json ids.
- 1d ☑ Saved state in users' browsers (bookmarks, favorites) holds old ids.
  Decide: accept, or keep the layers.json id on the layer as an alias.

  Decided: alias. Fixed (1c and 1d):

  - **Schema/seed**: `DisplayLayer.legacyId` (unique), the layer's layers.json id.
    The seed sets it; new layers have none. Display layers only: search and
    editing layer ids don't appear in links.
  - **Translator**: `mapConfig.legacyLayerIds` (old id → id in the
    response) for the map's display layers that have one.
  - **Client** (`utils/legacyLayerIds.js`): ids that come from outside the
    config go through the table: `l=`/`gl=` at start (`urlParamsMerger`) and
    on hash changes, Bookmarks and DocumentHandler links
    (`setLayerVisibilityFromParams`), `BookmarksModel.setVisibleLayers`,
    PresetLinks, LayerSwitcher favorites, and every `LayerControlModel`
    method that takes a layer id. An id not in the table is used as is.
    With `enableAppStateInHash`, the url gets the new ids as soon as the
    hash is written again; bookmarks and favorites get them when saved
    again.
  - **Admin**: the layer's General tab shows "Id before v3" (read-only),
    and the layer list's search finds layers by it.
  - **Compare scripts**: `remap.py` pairs display layers by the table.

  On `default`, the table has all 281 display layers, each to the layer
  with the same caption. Not covered: links that set layers in some other
  way than `l=`/`gl=` or the APIs above.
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

### 4. ☑ Per-layer settings merged into the service

In v3, image format, WMS version and server type belong to the service, so all
layers of one service share them. map_1: 3 layers changed format (jpeg/png8 →
png), 1 went WMS 1.1.1 → 1.3.0, 1 mapserver → geoserver. Decide whether the
seed should split services when these differ, and check the layers visually.

> _JW comment:_ This is quite serious, I think we must reconsider. It's very probable that we'd want to use at least different `imageFormat` on different layers comming from the same service.

Found on a closer look: the seed never copied `imageFormat` at all (every
layer got the service default `image/png`; on map_1 the layers of each url
agree), nor `customGetMapUrl`. Only `version` really differs within a url
(map_1: scb, 1 of 3 layers on 1.1.1; `default` in the real App_Data: 9
layers). The seed makes one service per url and type, and the last layer read
decides its version, server type and projection. `ServerType` has only
`QGIS_SERVER` and `GEOSERVER`, so `mapserver` became geoserver.
`showAttributeTableButton` was dropped.

Decided (JW):

- `imageFormat` lives on **DisplayLayer** only (removed from Service); seed
  copies the layer's.
- `getMapUrl` stays on Service; seed copies `customGetMapUrl`.
- `ServerType` gets `MAPSERVER` and `ARCGIS`.
- `showAttributeTableButton`: a DisplayLayer column; seed copies it.
- Seed: layers whose version, server type or projection differ get separate
  services (instead of the last one read winning).

Done:

- **Schema**: `DisplayLayer.imageFormat`,
  `Service.imageFormat` removed, `ServerType` + `MAPSERVER`, `ARCGIS`.
- **Backend**: layer create/update take `imageFormat`; services no longer do.
  The translator sends the layer's `imageFormat`, and maps the new server
  types to `mapserver`/`arcgis`.
- **Admin**: the image format moved from the service form to the layer's
  "Request" panel (WMS), which also lists `image/png8` and keeps a format it
  doesn't list. Server types MapServer and ArcGIS. The service summaries no
  longer show a format.
- **Seed**: `imageFormat` → the layer; `customGetMapUrl` → `Service.getMapUrl`;
  `serverType` mapserver/arcgis kept; one service per url, type, version,
  server type, projection and GetMap url (`default`'s App_Data: 141 services
  instead of 107; the seed lists the urls that got several).
- `showAttributeTableButton`: the admin (layer form) and the translator
  already keep it in `DisplayLayer.options`, like `geoWebCache`, `keyword`
  and `rotateMap`; only the seed dropped it. The seed now copies it there,
  with `rotateMap`, instead of adding a column.
- Found on the way: the seed dropped a vector layer's style, filter and data
  format (`sldText`, `filterable`, `fillColor` …), which the translator reads
  from `DisplayLayer.options`. The seed now copies them.

On `default`, image format, version, server type, projection, GetMap url,
`showAttributeTableButton` and the vector options are now as in v2.

### 5. ☑ Shared tools keep the first map's options

The seed created each tool type once and linked it to every map, with the
options of the first map file read; only target/position/width/height were
kept per map. Other maps lost their own options: search layers,
documenthandler menus, infodialogs etc.

> _JW comment:_ This _can_ be as intended. We want to inherit a lot from one place, but overriding (per map) shoud be possible.

Fixed with 6: the seed makes **one tool instance per distinct set of options**
of a tool type. Maps whose map files give a tool the same options (apart from
target, position, width, height, active) share one instance; a map with other
options, or other `visibleForGroups`, gets its own. Where a type has more than
one instance, each gets an `internalName` from its maps, e.g.
`search (map_1, map_2)`. Per-map overrides (`ToolsOnMaps.options`) stay
possible in the admin.

### 6. ☑ Every map gets every search and editing layer

The seed attached all search/editing layers to every map, and the translator
also added those not on the map. In v2, the search tool's `layers` picked a
subset per map. Ties in with 1b and 5.

> _JW comment:_ Super-important.

Decided: a **tool instance holds its own set of search or editing layers**,
as edit already does with `activeServices`: the admin makes a search tool
with some search layers and puts that tool on any number of maps. Other tools
that use search layers pick their own subset into their own instance (they
may reuse the same services). A map's search and editing layers are those its
tools name; nothing else. That is also what v2 did
(`getMapWithLayers`).

Fixed:

- **Translator**: the map gets the search and editing layers named by its
  tools (`utils/tool-layer-refs.ts`: `search.layers`,
  `edit`/`attributeeditor.activeServices`, `collector.serviceId`), after the
  AD wash, in the order the tools name them. LayerInstances of search/editing
  layers are no longer read. A search tool without `layers` gets `[]` (1b).
- **AD**: `washClientTools` drops the search tool's `layers` entries whose
  `visibleForGroups` the user isn't in, as v2 did.
- **Seed**: no longer attaches every search/editing layer to every map (no
  search/editing LayerInstances at all); one tool instance per distinct
  options (see 5).

Checked with map_1 (same as v2) and with a two-map App_Data where map_2's
search tool has no layers and layers.json has an unused WFS layer: map_2 gets
no `wfslayers`, as in v2, and gets its own search instance; print (only
`target` differs) stays shared.

Follow-ups:

- ☑ (Part 11) The map-level search/editing LayerInstances were unused,
  and the usage counts read them, so every search/editing layer showed as
  unused on every map. Now:
  - Usage comes from the tools (`utils/tool-layer-usage.ts`: the tools
    active on a map, with the map's own options on top): the layer list's
    map count, a layer's "Used in maps" (map and tool) and the map list's
    layer count.
  - Removed: `PUT /maps/:name/layers`, its schema and OpenAPI entry, the
    admin's `updateMapLayers`/`setMapLayers`/`useUpdateMapLayers`. The seed
    no longer makes such rows.
  - The admin refreshes the usage when a tool, or a map's tools, are saved.
  - Left: `LayerInstance.searchLayerId` (search groups use it).
    `editingLayerId` was dropped later (with R7).
- ☑ The admin's search form needs its layer picker (1b, Part 10).

## Found with the real App_Data (70 maps, 2 700 layers)

Seeded and compared on `default`.

- R1 ☑ The seed stopped at the first layer whose `projection` (`CRS:84`) no
  map file lists: Prisma couldn't connect the service to it. The error was
  only logged, so the seed went on and "finished" without any layers. Fixed:
  CRS:84 is created (`EXTRA_PROJECTION_DEFINITIONS`), another unknown
  projection falls back to the default with a warning; and an error while
  seeding the layers now stops the seed with a non-zero exit code.
- R2 ☑ A group used on several maps got the layers it has on any of them, on
  all of them (`default`: "Analyser och underlag" showed 14 layers instead of
  5). Fixed: the group holds the layers it has on every map where it is used;
  a map's other layers in it are exceptions (MapGroupException ADD) of that
  map, after the layer before them there. `default` now has the same layers
  in every group as in v2.
- R3 ✗ When maps order a shared group's layers or subgroups differently, the
  first map read decides (`default`: 3 groups). Could be done with HIDE + ADD
  exceptions; minor.
  Decided: won't fix. A group is one group, with one order of its layers on
  every map; the first map read gives it.
- R7 ☑ The layers' draw order (layerswitcher `drawOrder`) was not v2's: the
  seed replaced it with an alphabetical one (`assignLayerswitcherDrawOrderIndexes`),
  so on `default` half of all layer pairs were stacked the other way round.
  Fixed: the seed keeps the map file's order (highest on top) and sorts only
  layers with the same `drawOrder` (such as the default 1000) by name. On
  `default`, no pair of layers is stacked differently from v2 now (the
  numbers differ, the order doesn't).
- R4 ☑ MapSwitcher (`userSpecificMaps`): v2 listed only maps whose
  layerswitcher has `dropdownThemeMaps: true` (33 of 70), v3 listed every
  map. Fixed with M4: a map setting `showInMapSelector` (Map.options; admin:
  map settings, "Show this map in the map selector"), which the seed takes
  from `dropdownThemeMaps`. `/public` lists only those maps, with the map's
  title. The layerswitcher's `dropdownThemeMaps` and `themeMapHeaderCaption`
  are gone from the admin's layerswitcher form and the seeded tool.
- R5 ☑ `layersInfo[].labelStyle` (41 sublayers on `default`) wasn't seeded
  or sent, nor a layer's own `hasLabelStyle`: Client's label toggle
  (`utils/labelStyle.js`) used the wrong style or was gone. Fixed: the seed
  keeps `labelStyle` in the sublayer's row (InfoClickSettings.options) and
  puts a one-sublayer layer's `hasLabelStyle` on that sublayer, where the
  admin keeps it; the translator sends both. The admin's sublayer dialog has
  a "Label style" select under "Has label style" (empty: the sublayer's name
  plus `_labels`, as before).
- R6 ☑ `legend` was lost on 3 layers of `default`: the translator sent `""`
  for every WMS layer instead of the layer's legend (admin: display tab). It
  now sends `legendUrl`; without one, Client still asks the WMS.
- Harmless: 17 ids in tool options name layers that layers.json doesn't have
  (dangling in v2 too); WMTS `capabilitiesUrl`, `content`, `date` and
  `layersInfo[].styles` aren't sent (Client doesn't read them for these).

### Found on `ext` and `op2050_a`

- R8 ☑ Sublayers' search field lists (`searchDisplayName`,
  `searchShortDisplayName`, `secondaryLabelFields`, `searchPropertyName`) and
  a search layer's `searchFields` could reach Client as `"a, b"`: the seed
  stores them so. Client splits on "," without trimming, so the second field
  was `" b"` (`op2050_a`: `namn, orginalid`). Fixed in the translator: every
  field list is sent as `"a,b"`. Three v2 rows on `default` had the space
  too (`karta, ark`); v3 now sends them without.
- R9 ☑ `map.linkInDrawer`, `measurementWfs`, `measurementWfsDeriveUrl` and
  `replaceAppStateInHash` were seeded but the translator didn't send them,
  and the admin had no fields for them (8 maps set them; `ext` has the
  "Gå till halmstad.se" link). Fixed: the translator sends them (defaults
  false; the link only with text and address), and the admin's map settings
  have them: the link in Side panel, the two WFS options under the
  measurement method, `replaceAppStateInHash` in Extra settings.
  `map.cqlFilterVisible` and `map.hitTolerance` are left out: Client reads
  neither from the map (`cqlFilterVisible` is a layerswitcher option).
- R10 ☑ A layer without `projection` (2 WMS layers, all 102 search layers)
  got a service in EPSG:3006, so on `ext` (EPSG:3008) a WMS layer was
  requested in the wrong projection. Fixed: the seed gives such a layer a
  service without projection; Client then uses the map's.
- Harmless: an infobox's trailing line break is gone (3 on `ext`); the
  group order on `ext` differs in one group (R3).

## Minor

- M1 ☑ `map.logo` lost its leading `/` (`/logoLight.png` → `logoLight.png`).
  > _JW comment:_ Not sure here, but perhaps we should keep it as it was previously to improve compatibility with old configs.

  The translator sent `logoLight` as `logo`. It now sends the stored `logo`,
  and `logoLight` only when a map has no `logo`.
- M2 ☑ `map.measurementMethod` doesn't exist in v3: a map can't be set to `sphere`.
  > _JW comment:_ Must be added.

  `Map.options.measurementMethod` (`planar`, the default, or `sphere`): the
  admin's map settings have a "Measurement method" select under the
  projection; the translator sends it. The seed already copied it.
- M3 ☑ `internalLayerName` should be removed from the response sent to Client (on `public/` endpoint). Client doesn't read it, we shouldn't expose it - it's Admin-only.

  Removed from the WMS layers, the only ones that had it (233 on `default`).

## Admin

- A1 ☑ A map's title (`Map.options.title`: header, browser tab, map
  selector) could only be set when the map was created. The map settings'
  General panel now has it, under the name.
- A2 ☑ Display, search and editing layers had a `description` (admin:
  "Beskrivning" on the General tab) that nothing read: Client shows the
  metadata's description (Info tab). Removed: columns, API, admin field. A layer
  created from GetCapabilities now gets the abstract as its metadata's
  description instead.
- A3 ☑ Services → General: the service type was a read-only input that
  looked editable. It is disabled now, like the url; both change only in the
  url dialog.

## Harmless or intended (no action)

- M4 ☑ MapSwitcher title: v2 took the layerswitcher's `themeMapHeaderCaption`
  ("Standardkartan"), v3 takes the map title ("Hajk - open source webGIS").
  Done with R4: the layerswitcher no longer has `themeMapHeaderCaption`.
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

`remap.py` pairs the ids in each list by what the layer shows (caption, url,
layers), and the rest by position. It replaces ids everywhere, so it also
hides a tool option that names a layer by a wrong id. `check-refs.py` (run first, on the raw responses)
catches those: it lists every layer a tool names that isn't in layersConfig.
v3 should list no more than v2.

`internalLayerName` differs on every run (the seed makes up names); ignore it.

--

**The scripts and this worklist are scaffolding for the legacy translation:
remove them when Client reads v3's own format.**
