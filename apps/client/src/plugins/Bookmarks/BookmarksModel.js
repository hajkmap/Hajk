/**
 * @summary Handles the users bookmarks in localStorage
 * @description  Read/Writes bookmarks
 *
 * @class BookmarksModel
 */

/**
 * Store bookmarks using a key with version.
 * In future we might want to create backwardcompatibility if we add functionality.
 */

import { isValidLayerId } from "../../utils/Validator";
import LocalStorageHelper from "../../utils/LocalStorageHelper";
import { resolveLayersParam } from "../../utils/legacyLayerIds";

class BookmarksModel {
  #storageKey;

  constructor(settings) {
    this.map = settings.map;
    this.app = settings.app;
    this.globalObserver = settings.app.globalObserver;
    this.bookmarks = this.readFromStorage() || {};
    this.#storageKey = settings.storageKey || "bookmarks";
  }

  getVisibleLayers() {
    const layers = this.map
      .getLayers()
      .getArray()
      .filter(
        (layer) =>
          layer.getVisible() &&
          layer.getProperties().name &&
          isValidLayerId(layer.getProperties().name)
      );

    const result = layers
      .map((layer) => {
        const layerId = layer.getProperties().name;
        const useLabelStyle = layer.get("useLabelStyle");
        const hasLabelStyle = layer.get("hasLabelStyle");

        // Add _l suffix if label layer is active and supported
        if (useLabelStyle && hasLabelStyle) {
          return `${layerId}_l`;
        }
        return layerId;
      })
      .join(",");

    return result;
  }

  setVisibleLayers(strLayers) {
    // Bookmarks saved before API v3 hold old layer ids.
    let layers = resolveLayersParam(strLayers).split(",");
    this.map
      .getLayers()
      .getArray()
      .filter(
        (layer) =>
          layer.getProperties().name &&
          isValidLayerId(layer.getProperties().name)
      )
      .forEach((layer) => {
        layer.setVisible(layers.indexOf(layer.getProperties().name) > -1);
      });
  }

  getPartlyToggledGroupLayers() {
    const partlyToggledGroupLayers = {};

    const allLayers =
      typeof this.map.getAllLayers === "function"
        ? this.map.getAllLayers()
        : this.map.getLayers().getArray();

    allLayers
      .filter((layer) => {
        const layerId = layer.getProperties().name;
        if (!layer.getVisible() || !layerId || !isValidLayerId(layerId)) {
          return false;
        }
        if (layer.getProperties().layerType !== "group") {
          return false;
        }

        const allSubLayers = layer.get("allSubLayers");
        const visibleSubLayers = layer.get("subLayers");

        return (
          Array.isArray(allSubLayers) &&
          Array.isArray(visibleSubLayers) &&
          visibleSubLayers.length > 0 &&
          visibleSubLayers.length !== allSubLayers.length
        );
      })
      .forEach((layer) => {
        partlyToggledGroupLayers[layer.getProperties().name] = layer
          .get("subLayers")
          .join(",");
      });

    return partlyToggledGroupLayers;
  }

  getMapState() {
    const view = this.map.getView();
    const viewCenter = view.getCenter();
    const pos = {
      x: viewCenter[0],
      y: viewCenter[1],
      z: view.getZoom(),
    };

    const partlyToggledGroupLayers = this.getPartlyToggledGroupLayers();
    const gl =
      Object.keys(partlyToggledGroupLayers).length > 0
        ? partlyToggledGroupLayers
        : undefined;

    return {
      m: this.app.config.activeMap,
      l: this.getVisibleLayers(),
      gl,
      ...pos,
    };
  }

  setMapState(bookmark) {
    if (!bookmark) {
      return;
    }
    bookmark = this.getDecodedBookmark(bookmark);
    const layers = bookmark?.settings?.l ?? "";
    const groupLayers = JSON.stringify(bookmark?.settings?.gl ?? {});

    this.app.setLayerVisibilityFromParams(layers, groupLayers);

    let view = this.map.getView();
    view.setCenter([bookmark.settings.x, bookmark.settings.y]);
    view.setZoom(bookmark.settings.z);
    bookmark = null;
  }

  readFromStorage() {
    // Check if we have legacy bookmarks in localStorage.
    if (localStorage.getItem("bookmarks_v1.0")) {
      // TODO: Describe in https://github.com/hajkmap/Hajk/wiki/Cookies-in-Hajk and add the functionalOk() hook
      const legacyBookmarks = JSON.parse(
        localStorage.getItem("bookmarks_v1.0")
      );
      const newBookmarks = {};
      legacyBookmarks.forEach((bookmark) => {
        const decodedBookmark = this.getDecodedBookmark(bookmark);
        if (!decodedBookmark) return;
        const keyName = decodedBookmark.settings.m || this.app.config.activeMap;
        try {
          LocalStorageHelper.setKeyName(keyName);
        } catch (error) {
          console.log(
            `An error occurred while trying to set the bookmarks in localStorage: ${error}`
          );
        }

        const inStorage = LocalStorageHelper.get(
          this.#storageKey || "bookmarks"
        );
        newBookmarks[keyName] = inStorage || {};
        newBookmarks[keyName][decodedBookmark.name] = {
          settings: bookmark.settings,
        };

        LocalStorageHelper.set(
          this.#storageKey || "bookmarks",
          newBookmarks[keyName]
        );
      });

      localStorage.removeItem("bookmarks_v1.0");

      // Change back to current map.
      LocalStorageHelper.setKeyName(this.app.config.activeMap);
    }

    const inStorage = LocalStorageHelper.get(this.#storageKey);
    this.bookmarks = inStorage || {};
  }

  writeToStorage() {
    // TODO: Describe in https://github.com/hajkmap/Hajk/wiki/Cookies-in-Hajk and add the functionalOk() hook
    LocalStorageHelper.set(this.#storageKey, this.bookmarks);
  }

  getDecodedBookmark(bookmark) {
    let decoded = null;
    if (bookmark) {
      decoded = { ...bookmark };
      decoded.settings = JSON.parse(atob(bookmark.settings));
    }
    return decoded;
  }

  bookmarkWithNameExists(name) {
    return Object.keys(this.bookmarks).includes(name);
  }

  replaceBookmark(bookmark) {
    if (bookmark) {
      bookmark.settings = btoa(JSON.stringify(this.getMapState()));
      this.writeToStorage();
    }
  }

  addBookmark(name, allowReplace = false) {
    // Check if bookmark exist and if we should replace it.
    const trimmedName = name.trim();
    if (this.bookmarkWithNameExists(trimmedName) && allowReplace) {
      this.replaceBookmark(this.bookmarks[trimmedName]);
      return;
    }

    this.bookmarks[trimmedName] = {
      settings: btoa(JSON.stringify(this.getMapState())),
    };
    this.writeToStorage();
  }

  deleteBookmark(name) {
    delete this.bookmarks[name];
    this.writeToStorage();
  }

  handleChangeCookieSettingsClick = () => {
    this.globalObserver.publish("core.showCookieBanner");
  };
}

export default BookmarksModel;
