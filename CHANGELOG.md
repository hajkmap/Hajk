<!-- markdownlint-disable MD024 - because we want to duplicate headings, such as Added or Fixed.-->

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [unreleased]

### Added

- Admin + Client: WMS layers - The CQL text box in the LayerSwitcher is replaced by an attribute filter, where the user picks fields and values from the layer (WFS `DescribeFeatureType` and `GetFeature`). A CQL filter set in the Admin layer form is now locked in the client, and the user can only narrow it. The Admin chooses which fields are shown and can allow downloading the filtered objects. [#1966](https://github.com/hajkmap/Hajk/issues/1966)
- Client: ArcGIS REST (MapServer) layers work again. Sublayers can be toggled, clicked (infoclick), printed with their legends and exported, and their names are read from the service when the Admin has none. [#1955](https://github.com/hajkmap/Hajk/issues/1955)
- Admin + Client: WMTS layers can now have a default opacity, like WMS and vector layers. The opacity field is validated (0–1) the same way in all three layer forms, and an opacity of `0` is no longer turned into `1` in the Client. `LayerControlModel` gets `setOpacity(id, value)` and `getOpacity(id)`, which the LayerSwitcher opacity slider now uses. [#1945](https://github.com/hajkmap/Hajk/issues/1945)
- Admin + Client: Legend can now be overridden per WMS sublayer. [#1949](https://github.com/hajkmap/Hajk/issues/1949)
- Admin + Backend: Feedback can be marked as answered. The Admin's Feedback view now has separate tabs for unanswered and answered feedback, and a checkbox on each row moves it between them. The status, with when and by whom (if AD is active), is stored in `App_Data/feedback/answered.json` and set through the new admin-only `PATCH /api/v2/feedback/{id}`. `GET /feedback` includes `answered`, `answeredAt` and `answeredBy` for each entry, and `/feedback/stats` includes `answeredCount` and `unansweredCount`. [#1947](https://github.com/hajkmap/Hajk/issues/1947)
- Client: Infoclick - Images can be shown in a swipeable carousel, one at a time, by wrapping them in `<carousel>…</carousel>` in the layer's infoclick Markdown. Images without a URL are left out. Requires that HTML is allowed in the infoclick (default), otherwise the images are stacked as before. [#1790](https://github.com/hajkmap/Hajk/issues/1790)
- Client: New Infoclick filters `startsWith`, `endsWith`, `contains`, `urlEncode`, `truncate`, `split`, `divideBy`, `formatArea`, `formatLength`, `between`, `year` and `age`, e.g. `{filename|endsWith('.pdf','PDF document','Other file')}` or `{shape_area|formatArea}` (→ `1,25 ha`). See the comments in `FeaturePropsFilters.js` for all arguments and examples. [#1959](https://github.com/hajkmap/Hajk/issues/1959)

### Changed

- Backend: Bumped `altcha-lib`.
- Client: Bumped Vite from 7 to 8 (Rolldown/Oxc), `motion`, `@nieuwlandgeo/sldreader` from 0.7 to 2.2 and `@libpdf/core`. `vite.config.ts` updated for Vite 8.
- Client: The help texts in Sketch have moved to a (?) button in the window header, which shows the current activity's help in a popover. This frees up room at the top of each view. [#1961](https://github.com/hajkmap/Hajk/issues/1961)
- Client: Custom window header buttons (`customPanelHeaderButtons`, e.g. Sketch's help and Measurer's header button) are now also shown in the mobile bottom sheet. [#1961](https://github.com/hajkmap/Hajk/issues/1961)
- Client: Sketch's draw types and line types (solid, dotted, dashed) are now toolbars of icon buttons instead of dropdowns, with tooltips. The circle icon (also in Measurer) now has a centre dot. [#1961](https://github.com/hajkmap/Hajk/issues/1961)

### Fixed

- Client: LayerSwitcher no longer repeats a layer's custom legend once per sublayer in the layer details view. [#1949](https://github.com/hajkmap/Hajk/issues/1949)
- Client: A WMS layer whose config lacks the `legend` key now gets an automatic legend instead of none. [#1949](https://github.com/hajkmap/Hajk/issues/1949)
- Client: The legend pages in Print no longer put a sublayer's legend under the wrong sublayer when some sublayers are hidden. [#1949](https://github.com/hajkmap/Hajk/issues/1949)
- Client: The legend pages in Print no longer repeat a layer's custom legend once per sublayer, and show the active style (e.g. labels) for automatic legends of single-sublayer layers. [#1949](https://github.com/hajkmap/Hajk/issues/1949)

## [4.4.0-rc.1] - 2026-11-16

### Breaking

- Backend: All `/api/v2` controllers now respond through `handleStandardResponse`, so every endpoint returns JSON, errors included (`{ error, details? }` with a proper status code). Informative create/save/delete now respond with `{ message }` instead of plain text, FIR reports with `{ url }` instead of a plain-text URL, and settings errors are no longer `text/plain`. Admin and Client have been updated accordingly; custom integrations parsing these responses as text need to be adjusted.
- Client: Fixed an issue where WMS feature parsing missed reprojection for GeoJSON and GML responses. See [#1889](https://github.com/hajkmap/Hajk/issues/1889) for description. _Note: this isn't breaking per-se, but given the sensitive nature of this change, it must be tested rigorously._
- Client: InfoDialog - because this plugin now internally uses the LocalStorageHelper, existing settings already stored in user's LocalStorage under the old key will not be respected. In practice this means user will (once again) see any dialog where `visibleAtStart` and `showOnlyOnce` are set to `true`. This will happen once only. After this render, the `alreadyShown` value is written using the LocalStorageHelper and is respected in future renders.
- Client: PropertyChecker got a substantial overhaul, including changing the format requirements for the underlying WMS layer. See [#1761](https://github.com/hajkmap/Hajk/issues/1761) as well as the tool's updated [README.md](https://github.com/hajkmap/Hajk/blob/f1bdbb77aff736df0675dc1e65234ec8be9ed3aa/apps/client/src/plugins/PropertyChecker/readme.md).
- Docker: The official `ghcr.io/hajkmap/hajk` image now runs as the unprivileged `node` user (uid 1000) instead of root. Only `/usr/app/App_Data` and `/usr/app/logs` are writable by that user. **Upgrade note:** a volume or directory written by an older, root-run container holds root-owned files, so the Backend can't save maps, layers, documents or feedback to it. Give the files to uid 1000 once, before starting the new image, using the line that matches your setup (with your own volume name or path):

  ```bash
  # Named volume
  docker run --rm -v hajk-appdata:/usr/app/App_Data alpine chown -R 1000:1000 /usr/app/App_Data

  # Bind-mounted App_Data directory on the host
  sudo chown -R 1000:1000 /path/to/App_Data
  ```

  The same goes for a mounted `logs` directory, and for `FIR_TEMP_OUTPUT_DIR` or `INFORMATIVE_CUSTOM_UPLOAD_DIR_ABSOLUTE_PATH` if they point outside `App_Data`.

### Added

- Admin + Client: Experimental map settings for "Choose on map" in Measurer/Sketch. `measurementWfs` (default off) fetches the full geometry via WFS for GeoServer layers that have a search-URL, so measurements no longer depend on zoom level. `measurementWfsDeriveUrl` (default off, and only used when the first setting is on) also tries WFS for layers without a search-URL by replacing `/wms` with `/wfs`. Falls back to the GetFeatureInfo geometry if WFS fails.
- Admin + Client: FME Server - The plugin now supports both v3 and v4 of the FME Flow REST API (detected automatically), more published-parameter types and file uploads. [#1814](https://github.com/hajkmap/Hajk/issues/1814)
- Admin + Client: Map setting `measurementMethod` (`planar` | `sphere`) to choose how Measurer and Sketch calculate length and area. Planar (Cartesian, default when unset) matches QGIS for projected CRSs such as EPSG:3007; sphere uses `ol/sphere`. The client reads the setting from map config — there is no in-app toggle, only in Admin. [#1911](https://github.com/hajkmap/Hajk/issues/1911)
- Admin + Client: Map setting `replaceAppStateInHash` (default off, and only used when `enableAppStateInHash` is on). When on, hash updates use `history.replaceState` so the browser Back button leaves the map instead of stepping through pans, layer toggles, and opened tools. Missing or any value other than `true` keeps assigning `location.hash`.
- Admin: WMTS - The layer form now uses much more of the GetCapabilities response. Styles are picked from a dropdown (with the server's default preselected) instead of being typed by hand, the legend URL is taken from `LegendURL`, the layer's `ows:Title`/`ows:Abstract` and the service's provider info prefill the caption, info text and attribution, advertised `Dimension` values (such as GeoServer's `FORMAT_OPTIONS`) get a field of their own, and `sizes` is now derived from the layer's own `TileMatrixSetLimits` rather than the full matrix set, so the client stops requesting tiles outside the layer's data extent.
- Admin: You can now configure CQL filters for WMS layers directly in the admin interface [#1818](https://github.com/hajkmap/Hajk/issues/1818)
- Backend: Add an in-memory, chokidar-invalidated cache for `App_Data/<map>.json` and `App_Data/documents/**` reads used by `GET /api/v2/informative/loadall/:map` (and the legacy `GET /api/v2/informative/load/:name`). Invalidated by chokidar file-system events with an mtime backstop on every read, so a missed event can never serve stale data. Opt-in polling mode via `INFORMATIVE_CACHE_POLLING=true` for systems with a low inotify limit, and optional cache prewarming at startup via `INFORMATIVE_CACHE_PRELOAD=true` for a fast first request. [#1905](https://github.com/hajkmap/Hajk/issues/1905)
- Backend: Generic proxy - new optional per-proxy settings: `PROXY_<NAME>_USER`/`_PASSWORD` inject Basic auth for a service account (with AD user/group headers forwarded upstream), `PROXY_<NAME>_STRIP_AUTH` strips incoming Authorization headers, and `PROXY_<NAME>_FORWARD_VALIDATED_USER` forwards only the AD identity that the backend has validated (protects against identity spoofing towards upstream services). The backend warns at startup when service account credentials are configured — see the security notes in the generic proxy section of `.env.example`. [#1675](https://github.com/hajkmap/Hajk/issues/1675)
- Backend: Rate limiting of the API, enabled by default. Requests are counted per client IP in three tiers: global (all API routes), admin (admin-only routes and FIR reports, stricter) and proxy (generic, FME and Sokigo FB proxies, more generous). Limits are tuned or disabled with the new `RATE_LIMIT_*` settings in `.env`. Make sure `EXPRESS_TRUST_PROXY` is set if Hajk runs behind a reverse proxy. See the [CodeQL alert](https://github.com/hajkmap/Hajk/security/code-scanning/8), [issue](https://github.com/hajkmap/Hajk/issues/1916).
- Backend: Security headers are now configurable in `.env`: allowed CORS origins and credentials (`CORS_*`), Content-Security-Policy in report-only or enforce mode, including which pages may embed Hajk (`CSP_*`), and HSTS (`HSTS_*`). Defaults are unchanged. Addresses the CodeQL alerts `js/cors-permissive-configuration` and `js/insecure-helmet-configuration`, alerts [#9](https://github.com/hajkmap/Hajk/security/code-scanning/9) and [#76](https://github.com/hajkmap/Hajk/security/code-scanning/76).
- Backend: The delimiter used between groups in the AD group header is now configurable via `AD_TRUSTED_GROUP_HEADER_DELIMITER`, making it possible to use the same header for Hajk and GeoServer. [#1914](https://github.com/hajkmap/Hajk/issues/1914)
- Client + Admin + Backend: AttributeEditor - a brand-new editing tool for WFS-T layers with table and form editing modes: bulk attribute editing, geometry drawing and editing through the Sketch plugin, duplicate/split/merge of features, per-column faceted filtering, Excel export and mobile support. Editing services are configured in a new Admin tool view; the backend serves WFST layer metadata via new `/api/v2/ogc/wfst` endpoints (with an optional `WFS_ALLOWED_HOSTS` allowlist), while the WFS/WFS-T traffic itself goes directly from the browser to the map server, so existing per-user authorization (e.g. Kerberos/NTLM) applies. [#1675](https://github.com/hajkmap/Hajk/issues/1675)
- Client + Admin + Backend: DocumentHandler - Added an optional "Ladda alla dokument i en request" (`consolidateDocumentLoading`) setting: when enabled in Admin, the client fetches all documents referenced by the map's menu in a single request via the new `GET /api/v2/informative/loadall/:map` endpoint (the backend reads the map config and returns all referenced documents as one JSON response). This replaces the previous per-document request (N documents = N requests), which is useful when a map has many documents or the backend is slow. The setting is opt-in and defaults to off; if the consolidated request fails, the client automatically falls back to the traditional per-document requests. A single document that cannot be loaded no longer fails the whole request: it is returned with `document: null` and a small structured `error` object (e.g. code `DOCUMENT_NOT_FOUND`), and opening that menu item shows an error in the viewer instead of taking down every other document. [#1905](https://github.com/hajkmap/Hajk/issues/1905)
- Client + Admin + Backend: Feedback ("Tyck till") - a simple way for users to send short feedback to admins. Client gets a new Feedback tool with a captcha ([ALTCHA](https://altcha.org), a self-hosted proof-of-work without third-party services). Backend saves feedback, together with a link to the map as the user saw it, as JSON Lines in `App_Data/feedback`, with size-based rotation and a free disk space check. It's rate limited per user (10/hour by default) and must be enabled with `FEEDBACK_ACTIVE=true` (see the other `FEEDBACK_*` settings in `.env`). The captcha lives in its own, reusable endpoint, `GET /api/v2/captcha/challenge`, so other public endpoints can use it too (set `CAPTCHA_HMAC_KEY` in `.env`). Admins can get the feedback from the new admin-only endpoint `GET /api/v2/feedback`, or view, download and delete it in Admin's new Feedback tab. [#1922](https://github.com/hajkmap/Hajk/issues/1922)
- Client + Admin: DocumentHandler - Added a "Direct Print" setting that prints the currently active document directly without showing the document selection dialog [#1773](https://github.com/hajkmap/Hajk/issues/1773)
- Client + Admin: DocumentHandler — Added support for embedding external content via iframes, such as Microsoft Power BI reports, directly in documents.
- Client + Admin: Dynamic labels - Admin can now select which WMS style to use as label style (useful when several layers share one style). Layers without a selected label style keep the old behaviour and request `<layer name>_labels`. [#1842](https://github.com/hajkmap/Hajk/issues/1842)
- Client + Admin: FloodSimulator — New tool that shows flooded land for a chosen water level. Elevation is read from Mapbox Terrain-RGB or Terrarium XYZ tiles, and every pixel at or below the selected level is drawn as water. The level can be dragged or animated without reloading tiles. Flooded areas can be shaded by depth (a smooth colour ramp or discrete depth classes), and the pointer can show elevation and water depth. This is a bathtub fill, not a flow model: inland basins with no path to the sea flood too. The elevation tiles must already be in the map projection. Configure the tool in Admin under Kartor → Verktyg → Översvämning; the overlay is only created when `elevationUrl` is set. [#1273](https://github.com/hajkmap/Hajk/issues/1273)
- Client + Admin: LayerSwitcher - Added a new admin setting "Visa teckenförklaring direkt" that forces the legend to be expanded by default in the layer details view, so users don't have to click the legend button. [#1838](https://github.com/hajkmap/Hajk/issues/1838)
- Client + Admin: LayerSwitcher - Added an optional vector-tile based OpenStreetMap background layer (`enableOSMVector`), rendered from OpenFreeMap by default. Unlike the existing raster OSM layer, it stays sharp on high-DPI displays since it isn't limited by a fixed-resolution tile server. Admins can point `osmVectorStyleUrl` at a different style instead of the public OpenFreeMap instance — note that in the MapLibre style spec the style JSON also declares its own tile source, so this overrides where tiles are fetched from too, not just the visual style. The tile layer's `renderMode` ("vector" or "hybrid") is also admin-configurable, since the best tradeoff between sharpness and performance depends on the chosen style and target hardware. PR [#1887](https://github.com/hajkmap/Hajk/pull/1887)
- Client + Admin: WMTS - Added a third request encoding, "KVP (URL-mall)". It generates a KVP `GetTile` query string where the per-tile parameters are left as `{TileMatrix}`/`{TileRow}`/`{TileCol}` placeholders, built from the `GetTile` endpoint advertised in `OperationsMetadata`. Some servers (e.g. GeoServer/GWC) only work with this form.
- Client + Admin: WMTS - Added support for high-DPI (retina) tiles. A layer can now declare one or more `highDpiVariants` — alternate TileMatrixSets, such as GeoServer/GWC's `xN` gridsets, each with its own resolutions/origins/sizes/dimensions — and Client automatically requests the highest tier whose `minPixelRatio` the viewer's screen (`devicePixelRatio`) satisfies, falling back to the standard grid otherwise. In Admin, once the standard `matrixSet` is set, any `<matrixSet>xN` sibling GetCapabilities advertises is auto-detected and can be added with one click; this also derives the correct `dpi:N` `FORMAT_OPTIONS` value for that tier (scaled from the base dimension and cross-checked against the server's advertised `Dimension`/`Value` list) rather than leaving the admin to copy and fix it by hand. A manual add-a-tier fallback covers servers whose high-DPI gridsets don't follow the `xN` naming convention. Builds on the GetCapabilities-driven WMTS form and ConfigMapper plumbing from [commit](https://github.com/hajkmap/Hajk/commit/3a018b0ae5cfdecff881def62e1e9e5ae1af9a97), and pairs with the layer-type-at-a-glance improvements to the layer/map admin views from [commit](https://github.com/hajkmap/Hajk/commit/078e211820c7f05fe6e44bcdbef9138d94be1acf) (see also its hotfix in [commit](https://github.com/hajkmap/Hajk/commit/bb6180dffbea881556fabf150861c59186ee0b5b)).
- Client + Admin: WMTS layers now support the `rotateMap` setting ("Uppåt i kartan är"), previously only available for WMS layers, for forcing map rotation when used as a base layer.
- Client: Add centralized LayerControlModel API (showLayer/hideLayer/toggleLayer/isLayerVisible) for toggling layers by id, exposed on the AppModel and `window.hajkPublicApi`, plus `useLayerVisibility`/`useLayerState` React hooks.
- Client: Better WMTS Support [#1795](https://github.com/hajkmap/Hajk/issues/1795)
- Client: Infoclick - Functionality to hide links that point to non-existing resources [#1804](https://github.com/hajkmap/Hajk/issues/1804)
- Client: LayerComparer - Added the long-awaited spy glass mode [#1808](https://github.com/hajkmap/Hajk/issues/1808)
- Client: LayerComparer - The Spy can now be resized and the transparency can be changed [#1812](https://github.com/hajkmap/Hajk/issues/1812)
- Client: LayerSwitcher - A group can now be set to be `exclusive`, meaning that its layers will be rendered as radio buttons and just one layer will be allowed to be visible at a given time. [#1848](https://github.com/hajkmap/Hajk/pull/1848)
- Client: LayerSwitcher - it is possible to add an additional style to WMS layers that contains feature labels. A button in the LayerSwitcher allows user to control labels' visibility for such a layer. [#1816](https://github.com/hajkmap/Hajk/issues/1816)
- Client: Measurer and Sketch can select real vector features (`ol/Feature`) from vector layers, including layers that are not queryable which was an annoying limitation. Vector-tile RenderFeatures are not included in this. [#1923](https://github.com/hajkmap/Hajk/issues/1923)
- Client: Measurer plugin - configurable number of decimals for point and length/area measurements, with a settings dialog. Settings are stored in localStorage (only when functional cookies are accepted). [#1907](https://github.com/hajkmap/Hajk/issues/1907)
- Client: Measurer/Sketch - Angle snapping can be repeated while Ctrl/Cmd is held. Clicking a green snap guide removes that guide and draws a new one from the clicked point. [#1923](https://github.com/hajkmap/Hajk/issues/1923)
- Client: Measurer/Sketch - Angle snapping guides no longer pull the cursor off drawn edges: real features (drawn or WFS) always win over the green guides, segment labels are no longer snap targets, and points where a guide crosses an edge are shown and snappable. [#1923](https://github.com/hajkmap/Hajk/issues/1923)
- Client: PropertyChecker - Added a `q_pc` URL parameter that programmatically triggers a property check from a property name or address. It reuses an existing WFS search source (configured via `propertyNameLookupWfsLayerId` and the optional `addressLookupWfsLayerId`) to resolve the value to a geometry, pans the map there, and is written back to the URL hash on map click so results are shareable. Closes [#1827](https://github.com/hajkmap/Hajk/issues/1827).
- Client: PropertyChecker - There's now a new option, `showToggleAllCheckLayers` that can add a toggle all button to the check layer results view, part of [#1760](https://github.com/hajkmap/Hajk/issues/1760).
- Client: Sketch plugin - added GeoJSON import and export. [#1909](https://github.com/hajkmap/Hajk/issues/1909)
- Client: Sketch plugin - added point precision setting (decimal places for point coordinates). [#1907](https://github.com/hajkmap/Hajk/issues/1907)

### Fixed

- Admin: Fixed a long-standing bug where changing between different map configs could lead to boolean values being reset to app state's last known value instead of the true default value.
- Admin: Fixed a long-standing bug where the algorithm used to determine if a layer is used in a map was faulty. Also, added a slight hover effect to some buttons. [commit](https://github.com/hajkmap/Hajk/commit/b0bcc56369d749e731d05344f92d7d8808bedf27)
- Admin: Map options can now be saved even when the map selector option is unchecked. [#1858](https://github.com/hajkmap/Hajk/issues/1858).
- Backend: Error responses that include request data (informative documents, settings, and FIR) are now sent as `text/plain` instead of HTML. [Code scanning alert #75](https://github.com/hajkmap/Hajk/security/code-scanning/75), [#71](https://github.com/hajkmap/Hajk/security/code-scanning/71), [#70](https://github.com/hajkmap/Hajk/security/code-scanning/70), [#69](https://github.com/hajkmap/Hajk/security/code-scanning/69), [#68](https://github.com/hajkmap/Hajk/security/code-scanning/68), [#67](https://github.com/hajkmap/Hajk/security/code-scanning/67)
- Backend: Fixed a startup race where the JSON/body parsers (registered asynchronously after the proxy setup) could be mounted _after_ the API routers. When this happened, `req.body` was `undefined` for every request with a body, causing failures such as a cryptic `Cannot read properties of undefined (reading 'id')` 500 when saving a layer (`PUT /settings/wmslayer`). The body parsers are now guaranteed to be registered before the API routers. The settings endpoint also returns a clear error and logs the relevant request headers if a body still fails to parse.
- Backend: Fixed path traversal in file operations of the informative (documents), mapconfig and settings endpoints (API v2). File and folder names from requests are now validated and resolved paths are confined to `App_Data` (or `App_Data/documents`); invalid names are rejected with HTTP 400. [Code scanning alert #93](https://github.com/hajkmap/Hajk/security/code-scanning/93), [#91](https://github.com/hajkmap/Hajk/security/code-scanning/91)
- Backend: Prevent path traversal in v2 map config loading by validating map names before reading files (`js/path-injection`, [code scanning alert #53](https://github.com/hajkmap/Hajk/security/code-scanning/53)).
- Backend: Removed unused dependencies (clf-date, ws, query-string and @babel/runtime).
- Backend: Removed/replaced two unnecessary dependencies, see [commit](https://github.com/hajkmap/Hajk/commit/138e8668326b19a643542330ffef2ec5e3d847a6).
- Backend: Send more info if parsing a JSON config fails. Closes [#1883](https://github.com/hajkmap/Hajk/issues/1883).
- Client + Admin: WMTS - High-DPI variants are now actually rendered at high resolution. The correct tiles were requested (e.g. GeoServer/GWC's `EPSG:3008x2` gridset with `FORMAT_OPTIONS=dpi:180`), but OpenLayers' `tilePixelRatio` was never set, so the larger tiles were simply scaled back up and looked exactly as soft as standard ones. The tile grid is now expressed in CSS pixels with the extra density declared separately, which requires no configuration change — the pixel density is derived from the variant's tile size relative to the standard matrix set's. Admin shows the resulting density per configured level. Note that if the high-DPI matrix set has fewer levels than the standard one, the innermost zoom level still renders at standard sharpness.
- Client: Attribution - The © control in the footer can be collapsed again, while still showing attribution text on load on desktop (collapsed on mobile). OpenLayers was hiding the toggle whenever any source on the map (typically a non-visible OSM background) had `attributionsCollapsible: false`. Clicks on the control were also blocked by the full-width breadcrumbs overlay. [#1896](https://github.com/hajkmap/Hajk/issues/1896)
- Client: Crashes when activating Snap-enabled tools (e.g. PropertyChecker) with nested GeometryCollection features in the map. [#1860](https://github.com/hajkmap/Hajk/issues/1860).
- Client: Display the filename of imported draw objects along with the time, see issue [#1782](https://github.com/hajkmap/Hajk/issues/1782).
- Client: DocumentHandler - Fixed maplink and link not being triggered when opening a document via search results. [#1833](https://github.com/hajkmap/Hajk/issues/1833)
- Client: DocumentHandler - Fixed subscription accumulation in Contents.jsx that caused duplicate print headers [#1773](https://github.com/hajkmap/Hajk/issues/1773)
- Client: DocumentHandler - Mobile UI - Removed double padding and forced images to fit width instead of breaking the layout. [commit](https://github.com/hajkmap/Hajk/commit/458437ad98184d2ef049a3915c83ac75d8675fff)
- Client: DocumentHandler - Mobile UI etc - Stop cutting text in accordion and keep expansion stable. [commit](https://github.com/hajkmap/Hajk/commit/7af45edb2b692853dfc71bff1c617aef01786d1a)
- Client: DocumentHandler - On mobile, chapter jumps scroll the bottom sheet so the chapter lines up. [#1933](https://github.com/hajkmap/Hajk/issues/1933)
- Client: DocumentHandler - The scroll-to-top button stays half transparent until hover or focus, and document text can scroll clear of it. [#1933](https://github.com/hajkmap/Hajk/issues/1933)
- Client: DocumentHandler - TOC chapter jumps no longer misalign the window header.
- Client: Ensure the Quick Access function respects the cookie setting [Issue #1798](https://github.com/hajkmap/Hajk/issues/1798)
- Client: Feature info property filters (`date`, `datetime`, `time`, `formatNumber`, `roundToDecimals`) and DrawModel measurement/point labels now pass the browser language list to locale formatters so Chrome/Edge respects the UI language instead of the OS locale.
- Client: FIR - Fixed a crash when activating "add by map click" if `wmsRealEstateLayer` is missing from the map config.
- Client: FME Server - Failed requests (order, parameters, job status, unreachable FME API) are now reported to the user instead of being ignored, the drawn geometry is no longer sent twice, selecting a point or line no longer reports the area as too large, and the plugin works when Hajk is served over plain HTTP. [#1814](https://github.com/hajkmap/Hajk/issues/1814)
- Client: FME Server - The data-download order body is now encoded, so attribute values and emails containing &, +, = or % are no longer truncated or altered. [#1886](https://github.com/hajkmap/Hajk/issues/1886)
- Client: LayerSwitcher - Fix an issue where loading a saved favorite in some cases caused the layer to show a warning icon ([commit](https://github.com/hajkmap/Hajk/commit/11142352f0a4130c0292a7298dc6f73f0cda3c99)).
- Client: LayerSwitcher - Fix an issue where loading saved favorites and presets did not hide previously visible group layers ([commit](https://github.com/hajkmap/Hajk/commit/bc49dc4fa73c820546b90f97870a17d0a6cb1a00)).
- Client: LayerSwitcher - Fixed vertical alignment of list items when using icons in the layer details view. [#1838](https://github.com/hajkmap/Hajk/issues/1838)
- Client: LayerSwitcher - Removed redundant (i) icon next to the "Info" label in the layer details view. [#1838](https://github.com/hajkmap/Hajk/issues/1838)
- Client: LayerSwitcher - The "Inställningar" heading is no longer shown when there are no settings available for a layer. [#1838](https://github.com/hajkmap/Hajk/issues/1838)
- Client: LayerSwitcher - The "Visa endast Min/Max varningsruta vid klick" option (per layer and map-wide) is now respected, so the zoom-limit banner no longer appears when merely zooming. [#1898](https://github.com/hajkmap/Hajk/issues/1898)
- Client: Location - Added a auto-rotate toggle that will rotate the map so that user's current heading direction always points up.
- Client: Location - The red flashing ring rendered around the blue geolocation dot does not move along when user moves, even during an ongoing flash animation.
- Client: MapSwitcher can now be configured to show as a larger dropdown element next to the search box (in addition to the traditional Control button). [#1858](https://github.com/hajkmap/Hajk/issues/1858).
- Client: Measurer - Measurements added with "Välj på kartan" get the same delete-hover highlight as drawn lines, polygons, and circles. [#1923](https://github.com/hajkmap/Hajk/issues/1923)
- Client: Measurer/Sketch - Select-from-map ("Välj på kartan") now measures MultiPolygon, MultiLineString and GeometryCollection without throwing, so the clone and labels show again. [#1911](https://github.com/hajkmap/Hajk/issues/1911)
- Client: Mobile UI - Reset the WindowSheet's scroll position when its content changes (opening the sheet, switching documents in DocumentHandler, navigating between feature collections/features in Infoclick) so new content always starts at the top. [commit](https://github.com/hajkmap/Hajk/commit/d6073ce901d117efd296a53f17654ab6e3b849d5)
- Client: Prevent search bar from overflowing on certain mobile screens. [#1877](https://github.com/hajkmap/Hajk/issues/1877)
- Client: Print - Fixed map title and subtitle (print comment) so they are always horizontally centered, wrap correctly on long text, and the subtitle is always positioned directly below the title regardless of how many lines the title spans.
- Client: Print - Restored the admin "include image border" frame around the map image, which was dropped in the libPDF rewrite.
- Client: Search - `"` in search phrase could lead to endless re-searches when `enableAppStateInHash` was active. Closes [#1880](https://github.com/hajkmap/Hajk/issues/1880).
- Client: Search - Search phrases containing "." (e.g. "Kv.") or "!" now return results. Only the characters that are special in WFS IsLike filters are escaped now, and "." is no longer the single-char wildcard. [#1844](https://github.com/hajkmap/Hajk/issues/1844)
- Client: Search - User's limit of search sources (made in search settings) was not respected in Safari. [#1852](https://github.com/hajkmap/Hajk/issues/1852).
- Client: Sketch - The tab for choosing an editable layer to save to, including the "Öppna Attributredigerare" button, is now hidden when AttributeEditor isn't available in the map, or when the user has no access to any of its editing services. [#1919](https://github.com/hajkmap/Hajk/issues/1919)
- Client: The `_l` suffix in the `l` URL param (and in bookmarks) now activates the label style for layers where "Has label style" option is set per sublayer in Admin. Previously the layer was shown without labels and the suffix was dropped from the URL.
- Client: The label style is now applied when a layer is shown with the `_l` suffix through a DocumentHandler map link, a hash change or `LayerControlModel`. Previously the style only switched if the layer's group was expanded in LayerSwitcher.
- Client: WMS 1.3.0 layers on an east/north CRS (`EPSG:3857`, `EPSG:900913`, `CRS:84`) are no longer requested with a swapped BBOX. WMS 1.3.0 layers whose CRS differs from the map's projection are now requested at all, as they no longer get the map's extent as their projection extent. SWEREF99 and other north/east CRSs are unaffected. [#1888](https://github.com/hajkmap/Hajk/issues/1888)
- Client: WMTS - `requestEncoding` was never copied from the layer config into the OpenLayers source, so every WMTS layer was rendered using REST encoding no matter what was configured, and layers saved as KVP requested the bare service URL for every tile. The value is now passed through. Note that layers already saved with KVP will change behaviour — from silently REST to actually KVP. Layers with no `requestEncoding` at all keep working exactly as before, since REST is used as the default.
- Client: WMTS - A layer's own `crossOrigin` setting from the admin UI is now respected; it was previously always overridden by the map-level value.
- Client: WMTS - Dimensions are now passed to the OpenLayers source. Without them, a `{FORMAT_OPTIONS}` placeholder in a server's own `ResourceURL` template (standard in GeoServer/GWC) was substituted with the literal string `undefined`, breaking every tile request.

### Changed

- Backend: Actually removed the `/api/v1` files. The v1 API was officially removed (by removing `1` from `ALLOWED_APIS`) back in Hajk [3.14.0], released September 1, 2024. None of the files were loaded into the runtime ever since. So it's about time we actually get rid of these files.
- Backend: Bumped the [API Explorer](https://github.com/swagger-api/swagger-ui) to v5.32.6.
- Backend: Enhance detailed request logger with structured output and file logging configuration [#1836](https://github.com/hajkmap/Hajk/pull/1836)
- Backend: Refactored `handleStandardResponse` and custom error classes to standardize API error outputs as JSON and move status code logic into the error classes.
- Backend: Upgraded `write-excel-file` from 3.x to 4.x.
- Client + Admin: Bumped `x2js` from 3.4.4 to 3.4.5
- Client + Backend: Upgraded to ESLint 10. In Client, `eslint-plugin-react` was replaced by [`@eslint-react/eslint-plugin`](https://www.npmjs.com/package/@eslint-react/eslint-plugin) and `eslint-plugin-jsx-a11y` by [`eslint-plugin-jsx-a11y-x`](https://www.npmjs.com/package/eslint-plugin-jsx-a11y-x), as neither of the old plugins supports ESLint 10. [#1846](https://github.com/hajkmap/Hajk/issues/1846)
- Client: Added a second example config, `map_3857.json`, showcasing the new OSM vector tile layer as well as a couple of global open WMSes.
- Client: Anchor plugin refactored from class to function components with hooks, replacing `document.execCommand("copy")` with the Clipboard API and the `withSnackbar` HOC with notistack's `useSnackbar`. The "Öppna länk" button is always shown, including when the Clipboard API is unavailable (e.g. insecure contexts). No other behavior change.
- Client: AppModel refactored — split the 1444-line class into 8 focused modules under `appModel/` (urlParamsMerger, configTranslator, backgroundLayers, clickBindings, mapFactory, layerLoader, layerVisibility, pluginManager). No behavior change; all public methods preserved. [#1826](https://github.com/hajkmap/Hajk/pull/1826)
- Client: Bumped Vite from 7.3.2 to 7.3.6.
- Client: FIR/KIR - Converted class components to hooks and extracted shared code. Also fixed KIR's delete button expanding the row.
- Client: KmlModel and GpxModel unified — the near-identical import/export flows now live in a shared base class (`VectorImportModel`), with each model reduced to a format-specific profile and small overrides (KML keeps its style round-trip pipeline, GPX keeps its geometry filtering). No behavior change; all public methods preserved.
- Client: LayerControlModel now enforces exclusive-group (radio) semantics — showing a direct child (including Hajk group layers and sublayer activation) auto-hides its siblings, and showGroup() on an exclusive folder shows only the first child. [#1848](https://github.com/hajkmap/Hajk/pull/1848)
- Client: Location plugin now has an optional follow location toggle. Enabling it will re-center the map on user's location when location changes. [#1875](https://github.com/hajkmap/Hajk/issues/1875)
- Client: New CQL filter UI, PR [#1756](https://github.com/hajkmap/Hajk/pull/1756).
- Client: New Mobile UI etc, see [#1778](https://github.com/hajkmap/Hajk/issues/1778).
- Client: Print plugin refactored — split PrintModel into modules under `options/`, `layout/`, `layers/`, and `utils/`; named pipeline steps and explicit layout context replace in-model mutation. No behavior change; public PrintModel API preserved.
- Client: TypeScript is now supported, see [#1824.](https://github.com/hajkmap/Hajk/pull/1824)
- Client: Upgraded MUI packages to v9. Completed the migration steps not covered by the codemods — Autocomplete `renderInput` now reads `params.slotProps` (fixes a startup crash in the search bar), `PopperComponent`/`PaperComponent` moved to `slots`, Dialog `PaperComponent`/`PaperProps`/`BackdropProps`/`onBackdropClick` and Tooltip `TransitionProps` moved to `slots`/`slotProps`, remaining `InputProps` on TextField moved to `slotProps.input`, `SpeedDialAction` tooltip props moved to `slotProps.tooltip`, and CSS props inside `ListItemText` Typography slots moved into `sx` (silences DOM prop warnings and restores layer-name truncation).

## [4.3.0] - 2026-04-20

### Changed

- The Node build script is not officially obsolete, but kept in the repo for reference, [commit](https://github.com/hajkmap/Hajk/commit/8fbc7f4c27298ac1c8e69450a183f4614d3dafcd).
- Add referrer meta tag (strict-origin-when-cross-origin), [#1799](https://github.com/hajkmap/Hajk/pull/1799).

### Fixed

- Solved a bug where plugin buttons could disappear in certain configurations, [#1788](https://github.com/hajkmap/hajk/issues/1788).
- Breadcrumbs (a LayerSwitcher option) are now back, [#1785](https://github.com/hajkmap/hajk/issues/1785).
- Multiple regressions introduced in the Print plugin during [#1757](https://github.com/hajkmap/Hajk/issues/1757) have been fixed in [#1786](https://github.com/hajkmap/Hajk/issues/1786).
- Draw order is now always shown when enabled by admin, [#1792](https://github.com/hajkmap/hajk/issues/1792).
- Allow visibility toggling for layers coming from imported files, [#1797](https://github.com/hajkmap/Hajk/pull/1797).
- Added optional property chain to rule out possible runtime crash with certain misconfigured layers, [commit](https://github.com/hajkmap/Hajk/commit/3a0c6cd5294c1f1faca5ff9ff5c7caad2307222e).
- DocumentHandler: Ensure that all menu entries that have documents connected to them show up in the print window too, [commit](https://github.com/hajkmap/Hajk/commit/63878937eadfa5da992aa4bc4992dca15aa2d47f).
- Print: Ensure libPDF respects the colors selected in the ColorPicker. Closes [#1801](https://github.com/hajkmap/Hajk/pull/1801).

### Security

- The official Docker image now uses Node 24 and the "slim" image variant, with less vulnerabilities, [commit](https://github.com/hajkmap/Hajk/commit/adb8036d2833feb62a1095d257a49bad7ff217a5).
- Updated Hajk's dependencies, bringing down the CVE count to zero, [commit](https://github.com/hajkmap/Hajk/commit/9676ce69299c8eb34dcdc74d148e15c9de5f2e75).

## [4.3.0-rc.1] - 2026-03-16

### Breaking

- Client: As part of migration the to Vite (see below and [PR #1754](https://github.com/hajkmap/Hajk/pull/1754)), support for some legacy browsers, including iOS <=12, has been removed. See [commit](https://github.com/hajkmap/Hajk/commit/3fc95ba9b565503af499909eb2cdb521e061c706) for more details.
- Client: Another implication of the Vite migration is that `buildConfig.json` is no longer used. Instead, we rely on Vite's dynamic chuck loading to decide which "plugins" (i.e. Hajk tools) are loaded. This is now done in runtime and administrators can change this behavior by editing the `availableTools` array in `appConfig.json`. If the array is missing or empty, we fall back to load all tools. Please note that whatever is visible to the end user has not changed: it is still up to the map configuration to decide which tools really are shown in a specific map.

### Added

- Backend: Added support for `X-Forwarded-*` headers and `X-Qgis-Service-Url` header in proxy middleware (the one activated by the use of `PROXY_*` variables in `.env`). See issue [issue #1774](https://github.com/hajkmap/Hajk/issues/1774) for more info.

### Changed

- Client: Migrated from Create React App to Vite. See [issue #1253](https://github.com/hajkmap/Hajk/issues/1253) and [PR #1754](https://github.com/hajkmap/Hajk/pull/1754) for more details.
- Client/Print: Print tool's components changed. We managed to replace two large, rather old, dependencies with one modern PDF library + native rendering of the PNG files, see issue [#1757](https://github.com/hajkmap/Hajk/issues/1757).
- Backend: Refactored and consolidated logging. All log messages are now automatically decorated with username (if AD lookup is active, else "-"). As a result of this, the default log level for most messages has changed from `TRACE` to `DEBUG`. If you see too much info in the production log, ensure not to use `TRACE` there (which isn't a good idea for production anyway, except for hunting down runtime issues). See [issue #1764](https://github.com/hajkmap/Hajk/issues/1764) and [PR #1765](https://github.com/hajkmap/Hajk/pull/1765) for more details.
- Client: LayerSwitcher's search box now has the same styling as the app's regular search box. See issue [#1645](https://github.com/hajkmap/Hajk/issues/1645) and PR [#1768](https://github.com/hajkmap/Hajk/pull/1768).
- Backend: The proxy mechanism now properly sets X-Forwarded headers, see ([commit](https://github.com/hajkmap/Hajk/commit/c38339b5a0675911d2625c4b29b107c9ea802ac4)).

### Fixed

- Font size and weight for Print's text output can now be correctly set in Admin, see issue [#1752](https://github.com/hajkmap/Hajk/issues/1752).
- Backend: Attempt to load the process with a missing or empty `.env` results in an error being thrown early. See [commit](https://github.com/hajkmap/Hajk/commit/6e0d39a1c1347a8c75a626b6f219b09117ac5d5b).
- DocumentHandler/Print: Fix styling to correctly position images that use float positioning ([commit](https://github.com/hajkmap/Hajk/commit/f0a44d0249110d4b4965c15c2c5c09878775d41c)).
- DocumentHandler/Print: Include blockquote background colors ([commit](https://github.com/hajkmap/Hajk/commit/bbd726d3be8062a3173773f72fb86b7420ea2fd5)).
- LayerSwitcher: Expand Quick Access automatically when loading theme presets ([commit](https://github.com/hajkmap/Hajk/commit/29405a36bb54eedf98ec9c72119c771e5e984784)).
- LayerSwitcher: Save loaded favorites to `localStorage` ([commit](https://github.com/hajkmap/Hajk/commit/b4741f25f9ca6bd633276ce16707fac22335e993)).

## [4.2.0] - 2026-01-23

### Fixed

- Added more info about the OpenStreetMap background, hidden CQL filters for background layers. [commit](https://github.com/hajkmap/Hajk/commit/b4824ef9f22ac60aa85aa70cfbf2cd2e816d748d)
- Integrated sphere-based calculations for area and length in DrawModel using `getArea` and `getLength` from `ol/sphere`. [issue](https://github.com/hajkmap/Hajk/issues/1750)

## [4.2.0-rc.1] - 2025-11-26

### Added

- It's now possible to use Matomo tracking without cookies. [PR#1691](https://github.com/hajkmap/Hajk/pull/1691)
- OpenStreetMap can optionally be selected as default background layer in map config. See commits [here](https://github.com/hajkmap/Hajk/commit/e1b5f59c69b8985a498efee27aa76ea11ca4afbb) and [here](https://github.com/hajkmap/Hajk/commit/4040c7c11367620040efc7609a56e1b3b436cc67). In addition, the Admin UI option has been added in [this commit](https://github.com/hajkmap/Hajk/commit/06c52b0cd863022f7c9a58e5103168627ac41172).
- Changed Hajk's default projection (in `simpleMapConfig.json` and `map_1.json`) to EPSG:3857. This makes our new default OSM background look way better. [commit](https://github.com/hajkmap/Hajk/commit/6f5a5dc89a5c18d49f5af2d26353036d35945b82)

### Changed

- Select Tool in FmeServer plugin can now select/deselect several features. [PR#1708](https://github.com/hajkmap/Hajk/pull/1708)
- MUI upgraded to v7. [PR#1658](https://github.com/hajkmap/Hajk/pull/1658)
- The OpenStreetMap background (as well as the white and black backgrounds) are now first-class citizens in LayerSwitcher, enabling e.g. loading the app with these layers visible. [PR#1680](https://github.com/hajkmap/Hajk/pull/1680)
- The legacy `react-smooth-dnd` have been replaced with `dnd-kit`, [PR#1689](https://github.com/hajkmap/Hajk/pull/1689)
- The introduction module has been updated to support Hajk 4. Two tour modes have been implemented (full tour and new layerswitcher tour). [PR#1664](https://github.com/hajkmap/Hajk/pull/1664)
- The Anchor tool is now a dialog component. [PR#1711](https://github.com/hajkmap/Hajk/pull/1711)
- QuickAccess: LayerGroups are now shown as breadcrumbs, with each group’s layers displayed beneath it. [PR#1726](https://github.com/hajkmap/Hajk/pull/1726)

### Deprecated

### Removed

### Fixed

- Bookmarks: Fixed button state. [PR#1609](https://github.com/hajkmap/Hajk/pull/1609)
- WFS layers: Fixed how different ways of writing the WFS service URL were affecting Client's ability to load layers from that service. [PR#1677](https://github.com/hajkmap/Hajk/pull/1677)
- DialogWindowPlugin-based tools: Fixed disappearing toolbar button when toolbar state was toggled. [issue](https://github.com/hajkmap/Hajk/issues/1687)
- LayerSwitcher: Don't show multiple legend graphics for a layer group if Admin specified one legend image. [issue](https://github.com/hajkmap/Hajk/issues/1644)
- LayerSwitcher: Don't render Quick Access Presets if the functionality has been disabled in Admin. [PR](https://github.com/hajkmap/Hajk/pull/1693)
- LayerSwitcher: Info for groups now shows the same button as info for regular layers and group layers. This solution is compatible with existing configurations. [PR](https://github.com/hajkmap/Hajk/pull/1699)
- Infoclick: Fix bug where true/false values could be switched if certain conditions in the underlying database were met. [issue](https://github.com/hajkmap/Hajk/issues/1698)
- Client: Show an Access Denied message if Backend returns 403. Closes [issue](https://github.com/hajkmap/Hajk/issues/1705)
- LayerSwitcher: It is now possible to search on a LayerGroup name. GroupLayer search now supports expanding and showing sublayers, which was not possible before. Closes [issue](https://github.com/hajkmap/Hajk/issues/1722)
- The add button in Bookmark is now only enabled when user has entered text in input. [PR#1657](https://github.com/hajkmap/Hajk/pull/1657)
- QuickAccess: Sublayers inside a GroupLayer are now toggled correctly when using the “Ladda” button in QuickAccess. [PR#1726](https://github.com/hajkmap/Hajk/pull/1726)

### Security

- Upgraded dependencies in Client and Backend. [commit](https://github.com/hajkmap/Hajk/commit/2bee79696a66413749fb70c32b5c0b1cb7d4835f) and [commit](https://github.com/hajkmap/Hajk/commit/6f8f1741cfba6cb7eb57bf65943a8af192af7bc2)

## [4.1.0] - 2025-06-18

### Fixed

- LayerComparer: Corrected layer comparison logic in onClose handler. [commit](https://github.com/hajkmap/Hajk/commit/7f85c143055f1648a3033588a9462a902af4dea5)
- The `reinstall_modules.sh` script has been fixed to resolve install problems due to outdated peer dependency in one of our dependencies. [commit](https://github.com/hajkmap/Hajk/commit/ef4940b566f39b20190fe03726dc4a6ef33aa9db)

## [4.1.0-rc.1] - 2025-04-25

### Added

- Sketch: Added GPX import and export. [PR#1641](https://github.com/hajkmap/Hajk/pull/1641)
- Sketch/Measurer: Disable snapping temporarily on keyDown (Space) ([issue](https://github.com/hajkmap/Hajk/issues/1616))
- DocumentHandler: Now possible to add map-link that opens corresponding plugin (with/without enableAppStatInHash) ([issue](https://github.com/hajkmap/Hajk/issues/1613))

### Removed

- Backend: Packages related to testing were never really used. [commit](https://github.com/hajkmap/Hajk/commit/934ba9780d2e57e60cde19f8341db49bcc6103e7) and [commit](https://github.com/hajkmap/Hajk/commit/8029c0b45dd38107acca3a47607f48d504dfd716)

### Fixed

- LayerSwitcher: UX Improvements ([issue](https://github.com/hajkmap/Hajk/issues/1637))
- LayerSwitcher: Now possible to render special layers at the bottom [PR#1648](https://github.com/hajkmap/Hajk/pull/1648)
- Core: Fixed a bug where the application would crash and leave user with a blank screen in the unlikely condition of a vector layer being configured in such a way that the URL for fetching SLD for styling that layer would become unavailable. [commit](https://github.com/hajkmap/Hajk/commit/af17bc7e8e0af618d306b6c3ce4dfad660531e0a)

### Security

- Backend: Major upgrades of dependencies, e.g. the latest Express, HTTP Proxy Middleware, ESlint. [commit](https://github.com/hajkmap/Hajk/commit/64877fb4ed70d4a8829babc8ea126da4aee8d062)

## [4.0.0] - 2025-04-04

### Fixed

- Client: Hotfix for [Window management fix](https://github.com/hajkmap/Hajk/pull/1629), see
  [commit](https://github.com/hajkmap/Hajk/commit/d96bda0091358c25164918e4f14a159aad543d41).
- Docker: Minor fixes to the Dockerfile, [commit](https://github.com/hajkmap/Hajk/commit/2cc601008296edbbedaa985b7411334d2766fe32).
- Config: fixes in naming of the demo config's DocumentHandler section, [commit](https://github.com/hajkmap/Hajk/commit/d2109c5dc6a68e2fa4018123fae50cdd4e02c132).
- Client: Hotfix for loading with malformed coordinates. [commit](https://github.com/hajkmap/Hajk/commit/1ab25f09d23aee1608ba240be3888d3450cb9735)
- LayerSwitcher: Fix to ensure consistent labeling. [PR#1632](https://github.com/hajkmap/Hajk/pull/1632)
- LayerSwitcher: Hotfix for tooltip getting stuck. [commit](https://github.com/hajkmap/Hajk/commit/dd220226d238a428562a1fb4b808a9e96b259994)
- Client: Enable hash control over individual sub-layers. [PR#1635](https://github.com/hajkmap/Hajk/pull/1635)

## [4.0.0-rc.2] - 2025-03-26

### Fixed

- LayerSwitcher: Multiple hotfixes:
  ([commit](https://github.com/hajkmap/Hajk/commit/4d9b0ace9cbf029423e4ac836316a5272acfcf84))
  ([commit](https://github.com/hajkmap/Hajk/commit/5371fa8fda0bba13191bccfbaf5f78a2f2c502b3))
  ([commit](https://github.com/hajkmap/Hajk/commit/7576d013852a2e9850ee6b4f05477a742a331be8))
  ([commit](https://github.com/hajkmap/Hajk/commit/46d1034b01a060dc5c2efc512de9b6c30d005198))
  ([commit](https://github.com/hajkmap/Hajk/commit/4d9b0ace9cbf029423e4ac836316a5272acfcf84))
  ([commit](https://github.com/hajkmap/Hajk/commit/337b950fcf82e55bfa181fb379a0bb1e1ce2cd69))
- LayerSwitcher: Dialog click-and-drags moves LayerSwitcher's window below. ([issue](https://github.com/hajkmap/Hajk/issues/1600))
- Updates to RHEL Dockerfile. ([commit](https://github.com/hajkmap/Hajk/commit/afe44edd51452035d660d9f3ae99a298550ccabb))
- Presets: Bugfix ([commit](https://github.com/hajkmap/Hajk/commit/e296c10fca9383819ac5b46810ce55db25c8ff6a))
- LayerSwitcher: Sublayers in hash (app state). ([issue](https://github.com/hajkmap/Hajk/issues/1603))
- LayerSwitcher: Fixed scrolling issue. ([issue](https://github.com/hajkmap/Hajk/issues/1604))
- LayerSwitcher: Sublayers visible among Quick Access layers. ([issue](https://github.com/hajkmap/Hajk/issues/1605))
- Admin: Bugfix for warning when editing in Document Handler editor. ([issue](https://github.com/hajkmap/Hajk/issues/1606))
- LayerSwitcher: Fix for missing sublayers' legend. ([issue](https://github.com/hajkmap/Hajk/issues/1607))
- LayerSwitcher: Restored automatic layer rotation functionality. ([issue](https://github.com/hajkmap/Hajk/issues/1614))
- LayerSwitcher: ensure to respect the `hideExpandArrow` setting. ([issue](https://github.com/hajkmap/Hajk/issues/1617))
- Buffer and Measurer bug fixes. ([commit](https://github.com/hajkmap/Hajk/commit/44ea3549b9f79c47baf3d6be41036d5f8435ce82) and [commit](https://github.com/hajkmap/Hajk/commit/c4e1827b7dffe5f93d554670a2751ef10bc883d8))
- LayerSwitcher: hotfix to synchronize key naming between Admin and Client, effectively enabling the Quick Access Presets functionality. ([PR](https://github.com/hajkmap/Hajk/pull/1621))
- LayerSwitcher: Toggle sublayers when loading Quick Access presets. ([PR](https://github.com/hajkmap/Hajk/pull/1623))
- LayerSwitcher: Fix for fitting the legend graphics. ([commit](https://github.com/hajkmap/Hajk/commit/432fe3ba528154f553d771527aab301d0666dfe9)
- LayerSwitcher: Fix for storing the Theme Presets in LocalStorage. ([PR](https://github.com/hajkmap/Hajk/pull/1625))
- Client/General: Refinement of Window management. ([PR](https://github.com/hajkmap/Hajk/pull/1629))
- DocumentHandler/Admin: Now possible to edit TOC on document level. ([PR](https://github.com/hajkmap/Hajk/pull/1626))

## [4.0.0-rc.1] - 2025-02-19

### Added

- Search: Added possibility to set default search options via admin UI. PR: [#1496](https://github.com/hajkmap/Hajk/pull/1496)
- LayerComparer: It is now possible for to select specific layers (in Admin) that will be visible in the tool. Previously only all background layer and/or all regular layers could be selected. [#1570](https://github.com/hajkmap/Hajk/issues/1570)

#### Major LayerSwitcher changes

- 🚀 Filter functionality in LayerSwitcher.
- Enhanced layer visibility indicators in LayerSwitcher.
- Quick Access grouping in LayerSwitcher for access to frequently used layers.
  With support for saving/recall of sets of "QuickAccess layers" to
  LocalStorage.
- Quick Access Layer Presets/Themes/Packages
  Choose from ready made sets of Layers to load into the Quick Access
  section. The Presets/Themes/Packages are set up in the map config. See
  example in `simpleMapConfig.json`.
- Improved DrawOrder tab functionality for managing layer drawing order.
- LayerSwitcher Actions Menu (including scrolling actions).

For details see the following issues:

- [#1237](https://github.com/hajkmap/Hajk/issues/1237)
- [#1275](https://github.com/hajkmap/Hajk/issues/1275)
- [#1284](https://github.com/hajkmap/Hajk/issues/1284)
- [#1296](https://github.com/hajkmap/Hajk/issues/1296)
- [#1300](https://github.com/hajkmap/Hajk/issues/1300)
- [#1347](https://github.com/hajkmap/Hajk/issues/1347)
- [#1365](https://github.com/hajkmap/Hajk/issues/1365)
- [#1380](https://github.com/hajkmap/Hajk/issues/1380)
- [#1594](https://github.com/hajkmap/Hajk/pull/1594)

### Fixed

- Improved how overlapping plugins are handled. PR: [#1546](https://github.com/hajkmap/Hajk/pull/1546)
- Several accessability improvements. PRs: [#1561](https://github.com/hajkmap/Hajk/pull/1561), [#1562](https://github.com/hajkmap/Hajk/pull/1562), [#1563](https://github.com/hajkmap/Hajk/pull/1563), [#1565](https://github.com/hajkmap/Hajk/pull/1565), [#1566](https://github.com/hajkmap/Hajk/pull/1566), [#1567](https://github.com/hajkmap/Hajk/pull/1567), [#1569](https://github.com/hajkmap/Hajk/pull/1569)
- Admin: Fixed issue with naming of the FME Server configuration property ([commit](https://github.com/hajkmap/Hajk/commit/98b9280b56a05eaa2a037359341329ed5fc46f8e)

### Removed

- In accordance with [the roadmap](https://github.com/hajkmap/Hajk/blob/master/ROADMAP.md) the .NET backend was removed in the 4.0 release. ([commit](https://github.com/hajkmap/Hajk/commit/5c50105cc3fa957967196f7fc321bf5827772e7c))

## [3.14.1] - 2024-10-09

### BREAKING

- PropertyChecker: The configuration field `digitalPlanItemDescriptionAttribute` has been renamed to `digitalPlanItemDescriptionAttributes` and holds now an array of objects rather than a string. For details, refer to [example configuration in the plugin's README](https://github.com/hajkmap/Hajk/blob/master/apps/client/src/plugins/PropertyChecker/readme.md#example-configuration).

### Added

- Backend (Node): Added (very) limited userDetails to response when using the AD Header approach (for example NodeHoster). [#1534](https://github.com/hajkmap/Hajk/pull/1534)
- LayerComparer: Made it easier to change which layers are being compared. [#1543](https://github.com/hajkmap/Hajk/pull/1543)
- Measurer: The measurer now allows for selecting objects by clicking them to get measurement information (area and circumference). PR: [#1532](https://github.com/hajkmap/Hajk/pull/1532).

### Fixed

- Bug fix associated to the issue #1310 and PR #1460. [#1536](https://github.com/hajkmap/Hajk/pull/1536)

### Changed

- Replaced the module used by the Plausible tracker in order to support some new features and fix bugs with the official tracker. See discussion in [#1535](https://github.com/hajkmap/Hajk/issues/1535).

## [3.14.0] - 2024-09-01

### BREAKING

- This release marks the removal of the legacy V1 API (`/api/v1`) in both the NodeJS backend and the old .NET 4.5 backend (refer to the _Removed_ section below). Client UI is now V2-compatible only, as it requires the consolidated loading method. This means that you need to review and update your configuration, both regarding Client and Admin. Please refer to `docs/migrate-to-v2-api.md` for details.
- This release marks deprecation of some plugins that either became replaced by a new solution or transformed into a community plugin. Refer to `docs/deprecated-plugins.md` for details.
- Although not exactly a _breaking_ change, but it fits well here: **the repo has been restructured**. All apps can now be found in the `apps/` directory. The `new-` prefix has been removed from apps' names. Some shell scripts now live in `scripts/` while the majority of Docker-related files, except for the official Dockerfile, have been moved into the `Docker/` directory. PR: [#1488](https://github.com/hajkmap/Hajk/pull/1488)

### Added

- Cookie: It's now possible to revisit the cookie notice and change your preference [#1125](https://github.com/hajkmap/Hajk/issue/1125)
- Sketch: It is now possible to buffer from the Sketch plugin. [#1310](https://github.com/hajkmap/Hajk/issues/1310)
- Sketch: The user now has the option to reset to default styling and choose from a wider range of colors in the color picker; additionally, black and white options have been added. [#1372](https://github.com/hajkmap/Hajk/issues/1372)
- Core, Admin: Added support for stand-alone GeoWebCache WMS Server. Issue: [#1469](https://github.com/hajkmap/Hajk/issues/1469), PR: [#1493](https://github.com/hajkmap/Hajk/pull/1493).
- Print/Anchor: It's now possible to generate QR codes in Share and Print. [#1482](https://github.com/hajkmap/Hajk/issues/1482)
- Sketch: It's now possible to disable stroke for polygons and circles [#1177](https://github.com/hajkmap/Hajk/issues/1177)
- Backend: The new .NET 6 backend. Issue: [#1210](https://github.com/hajkmap/Hajk/issues/1210). PR: [#1395](https://github.com/hajkmap/Hajk/pull/1395).
- Core: Allow to specify map config by using `m` query parameter, even when no backend is active. [commit](https://github.com/hajkmap/Hajk/commit/eb5be276437994c86c2edd5abef3ea21cd6071b4)
- Deployment: Added Dockerfile making it possible to deploy "Hajk-simple" on OpenShift using S2I. PR: [#1487](https://github.com/hajkmap/Hajk/pull/1487).
- TimeSlider: It's now possible to print images of the content generated in the TimeSlider plugin. PR: [#1492](https://github.com/hajkmap/Hajk/pull/1492).
- Core: CSS classes added for certain elements, allows for more granular custom styling. See also this [discussion](https://github.com/hajkmap/Hajk/discussions/1481). PR: [#1497](https://github.com/hajkmap/Hajk/pull/1497).
- Coordinates: in addition to changing the icon's name (URL), it is now also possible to set icon's scale and anchor values. PR: [#1499](https://github.com/hajkmap/Hajk/pull/1499).
- Admin UI: It is now possible to easily duplicate map configurations using the UI. [#1502](https://github.com/hajkmap/Hajk/issues/1502).
- Coordinates: It's now possible to copy and paste coordinates from/to both coordinate inputs (N & E, longitude & latitude). PR: [#1506](https://github.com/hajkmap/Hajk/pull/1506).
- LayerSwitcher(Client)/Groups(Admin): It's now possible to add and show information about a layer group. [#400](https://github.com/hajkmap/Hajk/issues/400).
- LayerSwitcher: Some text field inputs for layer groups now allows HTML code. [#1518](https://github.com/hajkmap/Hajk/pull/1518).
- CookieNotice: The cookie notice dialog now appears at the top of other dialogs and pop up windows. PR: [#1521](https://github.com/hajkmap/Hajk/pull/1521).
- Backend (Node): Added possibility to use Authorization token in FME Server proxy. [#1530](https://github.com/hajkmap/Hajk/pull/1530).

### Fixed

- Add conditional rendering for Control button. [Commit.](https://github.com/hajkmap/Hajk/commit/b34def3249b368de336a5c4eadd86318103e78fb)
- Restore cross-platform build for NodeJS backend. [#1484](https://github.com/hajkmap/Hajk/pull/1484)
- Bug fix associated to #1468. [#1485](https://github.com/hajkmap/Hajk/pull/1485)
- Admin UI is now compatible with the correct HTTP verbs (`DELETE` and `PUT`). [#1501](https://github.com/hajkmap/Hajk/pull/1501)
- Cookie: Cookie Notice updated after browser refresh. Fix to PR: [#1509](https://github.com/hajkmap/Hajk/pull/1509)
- FIR plugin - Pagination now remembers page after delete. [#1514](https://github.com/hajkmap/Hajk/pull/1514)
- Fix collapsed InfoClick in Iframe [#1508](https://github.com/hajkmap/Hajk/pull/1508)
- Prevent multiple animations in Location plugin [#1525](https://github.com/hajkmap/Hajk/pull/1525)

### Security

- Bumped dependencies in Client.
- The official Dockerfile build on an image based on current Node LTS (v20).

### Removed

- The legacy .NET 4.5 backend. For reference, check out the [legacy-dotnet-4.5-backend branch](https://github.com/hajkmap/Hajk/tree/legacy-dotnet-4.5-backend).
- V1 API from NodeJS Backend.

## [3.13.25] - 2024-02-13

### Added

- Sketch: Rotate drawn objects. [#1455](https://github.com/hajkmap/Hajk/issues/1455)
- Sketch: Allow changing point size. [#1373](https://github.com/hajkmap/Hajk/issues/1373)
- FIR: Allow comma-separated search and multiline search. [#1461](https://github.com/hajkmap/Hajk/issues/1461)
- Infoclick: Highlight in collection view. [#1472](https://github.com/hajkmap/Hajk/issues/1472)

### Fixed

- Sketch: Solved save error with arrow object. [#1450](https://github.com/hajkmap/Hajk/issues/1450)
- DocumentHandler: Fixed Blockquote and Accordion issues in dark mode. [#1457](https://github.com/hajkmap/Hajk/issues/1457)
- KIR: Now checks if export is allowed. [#1441](https://github.com/hajkmap/Hajk/issues/1441)
- Infoclick: Resize breaks scroll. [#1428](https://github.com/hajkmap/Hajk/issues/1428)

### Changed

- Infoclick: Enhance `roundToDecimals` filter. [#1445](https://github.com/hajkmap/Hajk/issues/1445)

## [3.13.24] - 2024-01-17

### Added

- LayerSwitcher: It is now possible to auto-rotate the Map to a admin-specified value. Useful for layers with photos taken in different directions. [#1451](https://github.com/hajkmap/Hajk/issues/1451)

## [3.13.23] - 2024-01-17

_A quick follow-up to 3.13.22, that had some issues with certain map configurations._

### Fixed

- Backend: Solved an issue that could stop certain maps from loading if a tool's option's property value was `null`. Introduced in [#1438](https://github.com/hajkmap/Hajk/issues/1438), fixed in [77503ee](https://github.com/hajkmap/Hajk/commit/77503ee617b1579970cb2ea95c7b95143d024df0).

### Added

- FeatureInfo: New filters. [#1443](https://github.com/hajkmap/Hajk/issues/1443)

### Changed

- Backend: show 403 Forbidden rather than 500 if access was not allowed. [98b9280](https://github.com/hajkmap/Hajk/commit/98b9280b56a05eaa2a037359341329ed5fc46f8e)

## [3.13.22] - 2024-01-16

### Added

- DocumentHandler - possible to save documents inside subfolders. [#1402](https://github.com/hajkmap/Hajk/pull/1402)
- Backend: Another method of gaining AD groups has been added. It's possible to circumvent the current solution (where Backend talks to the LDAP server) if one's setup allows for getting the AD groups elsewhere (i.e. from a proxy if setup on IIS). [#1439](https://github.com/hajkmap/Hajk/issues/1439)
- Backend: Respect nested `visibleForGroups` within tool options. [#1438](https://github.com/hajkmap/Hajk/issues/1438)
- Backend: show 403 Forbidden rather than 500 if access was not allowed. [90b1725](https://github.com/hajkmap/Hajk/commit/90b172595c16078053c2d03130971e89091511aa)
- Edit: Allow setting a `geometryField` for edit layers with no features. [#1447](https://github.com/hajkmap/Hajk/issues/1447)
- PropertyChecker: Expanded the plugin to also utilize _Digital Plans_ by adding a second tab with an own list as well as another report.

### Fixed

- Client core: Fix layout issue with hidden DrawerToggleButtons [#1436](https://github.com/hajkmap/Hajk/pull/1436)
- PropertyChecker: Better sorting and layer loading failed indicator in layers list. [8df1b92](https://github.com/hajkmap/Hajk/commit/8df1b9253aae06c8b42a37b36100a595e4e7c74b)
- PropertyChecker: Don't allow clicking on points that'd result in response from multiple properties. User is informed when such a click occurs and told to click further away from the property border.
- Bookmark: Fixed removal issue. [0f1172f](https://github.com/hajkmap/Hajk/commit/0f1172f108d57575dbe8e8ecabb20aa8b8a15c4e)
- Print: Print tool does not print WMS layers that requires credentials[#1442](https://github.com/hajkmap/Hajk/issues/1442)

## [3.13.21] - 2023-11-17

### Fixed

- The tools list in Admin is now refreshed: only current tools are available, sorting is alphabetical.

## [3.13.20] - 2023-11-14

### Added

- Support for the EPSG:5847 in Admin UI. Keep in mind that you still need to add appropriate projection definitions to each map config.
- It is now possible to disable unused tabs in LayerSwitcher, e.g. only show the Background layers tab. [#1431](https://github.com/hajkmap/Hajk/issues/1431)

### Fixed

- Upgraded deps, among those `react-markdown`, which required some work. See [#1425](https://github.com/hajkmap/Hajk/issues/1425).

## [3.13.19] - 2023-10-29

### Added

- Client: LayerSwitcher now indicates which groups have enabled layers by styling those groups with a bold font. [#1257](https://github.com/hajkmap/Hajk/issues/1257)

## [3.13.18] - 2023-10-27

### Added

- Client/Admin: it's now possible to configure the Search tool so that it starts with the search field in focus. [#1424](https://github.com/hajkmap/Hajk/issues/1424)

### Fixed

- Client: avoid long floating values for the `z` parameter in URL hash. [#1422](https://github.com/hajkmap/Hajk/issues/1422)

## [3.13.17] - 2023-10-25

### Security

- Backend: Tightened security: if AD_LOOKUP_ACTIVE is 'false' but RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS has a value, access to admin-only endpoints will be restricted (to everyone).

## [3.13.16] - 2023-10-25

### Added

- Backend: More logging options in `.env`. Also, we now save 14 old log files by default (was 1 before). [#1421](https://github.com/hajkmap/Hajk/issues/1421)

### Fixed

- Client: Drawer Toggle Button could sometimes disappear in certain map configurations. Fixed in #1414. [#1414](https://github.com/hajkmap/Hajk/issues/1414)

## [3.13.15] - 2023-10-24

### Added

- New plugin: **this release marks the first Public Beta of _PropertyChecker_.** See [#1360](https://github.com/hajkmap/Hajk/issues/1360). There's also a README included in the plugin's directory, make sure to read it in order to successfully setup this plugin.
- Backend: added `/fir` endpoints. This functionality requires the _myCarta FR Direkt_ service. [#1416](https://github.com/hajkmap/Hajk/issues/1416)

## [3.13.14] - 2023-10-06

### Fixed

- The `/ad/findCommonADGroupsForUsers` endpoint works again. [#1415](https://github.com/hajkmap/Hajk/issues/1415)

## [3.13.13] - 2023-10-05

### Added

- Admins can configure a link for each layer. The link will be visible in LayerSwitcher's metadata part. [#1387](https://github.com/hajkmap/Hajk/issues/1387)

### Fixed

- It's now possible to have other target than `_blank` for links in infoclick. [#1388](https://github.com/hajkmap/Hajk/issues/1388)
- Removed the 360px width limit in MapClickViewer lists. [#1411](https://github.com/hajkmap/Hajk/issues/1411)
- Minor bug in DocumentHandler [#1404](https://github.com/hajkmap/Hajk/issues/1404)

## [3.13.12] - 2023-09-22

### Added

- Added CHANGELOG.md to the project
- Added a confirmation dialog that shows on window close. It informs the user about unsaved changes (in e.g. Measurer or Sketch) that will be lost. [#1403](https://github.com/hajkmap/Hajk/issues/1403)

### Fixed

- Support for relative URLs [#1399](https://github.com/hajkmap/Hajk/issues/1399)

### Security

- Upgraded Client dependencies. The main change here is OpenLayer 8.0.0.
- Upgraded Backend dependencies.

## [3.13.11] - 2023-09-05

### Added

- Client UI: It is now possible for admins to make the side drawer permanent (i.e. not hidable by user). [#1316](https://github.com/hajkmap/Hajk/issues/1316), [#1367](https://github.com/hajkmap/Hajk/issues/1367).

## [3.13.10] - 2023-09-05

### Added

- Measurer plugin: It is now possible to perform perpendicular measurements by using a modifier key (Ctrl or Cmd, depending on the OS) [#1361](https://github.com/hajkmap/Hajk/issues/1361)
- The HTML `target` attribute is now accepted and rendered correctly if specified, [#1389](https://github.com/hajkmap/Hajk/pull/1389)
- Added the possibility to change icon background in feature list, [#1385](https://github.com/hajkmap/Hajk/issues/1385)

### Fixed

- Admin UI: correct attribute is used when configuring Edit, [#1317](https://github.com/hajkmap/Hajk/issues/1317)
- Fix for incorrect font size in LayerSwitcher's metadata link. [Commit](https://github.com/hajkmap/Hajk/commit/92fbf3fed23cf8f6417cce0285fe2ca074eef1d3)
- Fixes to erroneous warning messages about missing plugins in current configuration. See [#1390](https://github.com/hajkmap/Hajk/issues/1390) and [#1391](https://github.com/hajkmap/Hajk/issues/1391).

## [3.13.9] - 2023-08-22

### Fixed

- Bug fix for the Simple Edit Workflow added in 3.13.8

## [3.13.8] - 2023-08-21

### Added

- Edit plugin: the Simple Edit Workflow, as described in [#1377](https://github.com/hajkmap/Hajk/issues/1377)

### Changed

- Swagger UI API Explorer now defaults to the V2 path

## [3.13.7] - 2023-08-18

### Changed

- Layout fixes to the Error page added in 3.13.6
- Made some `appConfig.json` keys optional by not expecting any values for them in `index.js`

## [3.13.6] - 2023-08-17

### Added

- A new error page is displayed if Hajk fails on the initial load. The new page also shows a _Reset_ button, which may fix common loading errors by cleaning up the client's state. [Commit](https://github.com/hajkmap/Hajk/commit/f2201fc2c63988175172315313344a8992a17c4d)

### Changed

- The consolidated loading approach, first added in [#682](https://github.com/hajkmap/Hajk/issues/682) is now the only way of loading Client UI. This fact allows for a lot of cleanups in the start-up code.

### Removed

- BREAKING: Client UI does not support V1 API anymore. The only supported way of loading the application is the new approach, introduced in #682.
- Since the change above, there is no more use for `experimentalNewApi` in `appConfig.json`. It has now been removed.

### Security

- A number of Client's dependencies have been upgraded.

## [3.13.5] - 2023-08-14

### Changed

- Fix to list sorting when toggling layers in a group layer ([#1362](https://github.com/hajkmap/Hajk/issues/1362))
- Added missing dependencies in Client's [package.json](https://github.com/hajkmap/Hajk/commit/eadc703d9d90b9a3f793b6be422544251ec9a3f6)
- Imports are now made using relative paths. [Commit](https://github.com/hajkmap/Hajk/commit/413d40a081bfe1b1f9f3d436f07b918219375aa5)

### Removed

- Removed all references to the unused `shortcodes` feature in `FeatureInfo`. Also, removed unused dependencies from Client's package.json. [Commit](https://github.com/hajkmap/Hajk/commit/436afad8d9dd37caec8cb4fe9dabeb4c03b67ff7)
- Legacy plugins removed in this release are:
  - `Draw` (use `Sketch` instead)
  - `Measure` (use `Measurer` instead)
- Also `VTSearch` was removed as it is to be transformed into a _community plugin_ (i.e. not included in the main build)

## [3.13.4] - 2023-08-14

### Fixed

- Restored the missing `.material-icons` class in our CSS. This disappeared in a recent MUI bump and has now to be added manually for font icons.

## [3.13.3] - 2023-08-11

## [3.12.0-rc.2] - 2023-06-19

[unreleased]: https://github.com/hajkmap/Hajk/compare/v4.4.0...develop
[4.4.0-rc.1]: https://github.com/hajkmap/Hajk/compare/v4.3.0...v4.4.0-rc.1
[4.3.0]: https://github.com/hajkmap/Hajk/compare/v4.3.0-rc1...v4.3.0
[4.3.0-rc.1]: https://github.com/hajkmap/Hajk/compare/v4.2.0...v4.3.0-rc1
[4.2.0]: https://github.com/hajkmap/Hajk/compare/v4.2.0-rc.1...v4.2.0
[4.2.0-rc.1]: https://github.com/hajkmap/Hajk/compare/v4.1.0...v4.2.0-rc.1
[4.1.0]: https://github.com/hajkmap/Hajk/compare/v4.1.0-rc.1...v4.1.0
[4.1.0-rc.1]: https://github.com/hajkmap/Hajk/compare/v4.0.0...v4.1.0-rc.1
[4.0.0]: https://github.com/hajkmap/Hajk/compare/v4.0.0-rc.2...v4.0.0
[4.0.0-rc.2]: https://github.com/hajkmap/Hajk/compare/v4.0.0-rc.1...v4.0.0-rc.2
[4.0.0-rc.1]: https://github.com/hajkmap/Hajk/compare/v3.14.1...v4.0.0-rc.1
[3.14.1]: https://github.com/hajkmap/Hajk/compare/v3.14.0...v3.14.1
[3.14.0]: https://github.com/hajkmap/Hajk/compare/v3.13.25...v3.14.0
[3.13.25]: https://github.com/hajkmap/Hajk/compare/v3.13.24...v3.13.25
[3.13.24]: https://github.com/hajkmap/Hajk/compare/v3.13.23...v3.13.24
[3.13.23]: https://github.com/hajkmap/Hajk/compare/v3.13.22...v3.13.23
[3.13.22]: https://github.com/hajkmap/Hajk/compare/v3.13.21...v3.13.22
[3.13.21]: https://github.com/hajkmap/Hajk/compare/v3.13.20...v3.13.21
[3.13.20]: https://github.com/hajkmap/Hajk/compare/v3.13.19...v3.13.20
[3.13.19]: https://github.com/hajkmap/Hajk/compare/v3.13.18...v3.13.19
[3.13.18]: https://github.com/hajkmap/Hajk/compare/v3.13.17...v3.13.18
[3.13.17]: https://github.com/hajkmap/Hajk/compare/v3.13.16...v3.13.17
[3.13.16]: https://github.com/hajkmap/Hajk/compare/v3.13.15...v3.13.16
[3.13.15]: https://github.com/hajkmap/Hajk/compare/v3.13.14...v3.13.15
[3.13.14]: https://github.com/hajkmap/Hajk/compare/v3.13.13...v3.13.14
[3.13.13]: https://github.com/hajkmap/Hajk/compare/v3.13.12...v3.13.13
[3.13.12]: https://github.com/hajkmap/Hajk/compare/v3.13.11...v3.13.12
[3.13.11]: https://github.com/hajkmap/Hajk/compare/v3.13.10...v3.13.11
[3.13.10]: https://github.com/hajkmap/Hajk/compare/v3.13.9...v3.13.10
[3.13.9]: https://github.com/hajkmap/Hajk/compare/v3.13.8...v3.13.9
[3.13.8]: https://github.com/hajkmap/Hajk/compare/v3.13.7...v3.13.8
[3.13.7]: https://github.com/hajkmap/Hajk/compare/v3.13.6...v3.13.7
[3.13.6]: https://github.com/hajkmap/Hajk/compare/v3.13.5...v3.13.6
[3.13.5]: https://github.com/hajkmap/Hajk/compare/v3.13.4...v3.13.5
[3.13.4]: https://github.com/hajkmap/Hajk/compare/v3.13.3...v3.13.4
[3.13.3]: https://github.com/hajkmap/Hajk/compare/v3.12.0-rc.2...v3.13.3
[3.12.0-rc.2]: https://github.com/hajkmap/Hajk/releases/tag/v3.12.0-rc.2

---

## Editor's help

Types of changes:

- `Added` for new features.
- `Changed` for changes in existing functionality.
- `Deprecated` for soon-to-be removed features.
- `Removed` for now removed features.
- `Fixed` for any bug fixes.
- `Security` in case of vulnerabilities.
