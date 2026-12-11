import { Prisma } from "@prisma/client";
import log4js from "log4js";

import prisma from "../../../common/prisma.ts";
import getAnalyticsOptionsFromDotEnv from "../utils/get-analytics-options-from-dotenv.ts";
import { buildLegacyLayersConfigForMap } from "../utils/build-legacy-layers-config.ts";
import { buildClientLayerTreeForMap } from "../utils/build-client-layer-tree.ts";
import {
  buildClientMapForMap,
  buildClientProjectionsForMap,
  buildClientToolsForMap,
} from "../utils/build-client-map-config.ts";
import { washClientTools } from "../utils/group-visibility.ts";
import { layerIdsNamedByTools } from "../utils/tool-layer-refs.ts";
import { onlyAvailable, requireAvailableMap } from "../utils/availability.ts";
import { grabBoolean } from "../../../common/utils/dot-env-helpers.ts";

const logger = log4js.getLogger("service.v3.public");

class PublicService {
  // In order to ensure compatibility with existing Hajk v4 Client we default
  // to legacy config mode.
  #useLegacyConfig = grabBoolean("USE_LEGACY_MAP_CONFIG", true);

  constructor() {
    logger.debug("Initiating Public Service");
  }

  async #getAllMaps(adUser: string | undefined) {
    const maps = await prisma.map.findMany({
      where: { deletedAt: null },
      select: {
        name: true,
        options: true, // Can't drill further down as `options` is a scalar object (JSON field)
        visibleForGroups: true,
      },
    });

    // Now let's iterate and drop everything but name and title. Also, if we're set to
    // legacy mode, we must follow the old key names.
    // The maps listed in the map selector, as v2 listed those whose
    // layerswitcher had dropdownThemeMaps. The admin saves flags as text.
    const listed = maps.filter((map) => {
      const flag = (map.options as Prisma.JsonObject)?.showInMapSelector;
      return flag === true || flag === "true";
    });
    const available = await onlyAvailable(
      listed,
      adUser,
      (map) => `map ${map.name}`
    );
    const formattedMaps = available.map((map) => ({
      [this.#useLegacyConfig ? "mapConfigurationName" : "name"]: map.name,
      [this.#useLegacyConfig ? "mapConfigurationTitle" : "title"]:
        (map.options as Prisma.JsonObject)?.title || `Untitled map ${map.name}`,
    }));

    return formattedMaps;
  }

  /** `adUser` is the AD account extractUserContext found; visibleForGroups is checked against it. */
  async getClientConfigForMap(
    mapName: string,
    user?: Express.User,
    adUser?: string
  ) {
    logger.debug(
      `Fetching public client config for map "${mapName}", user: ${user?.id || "anonymous"}`
    );

    logger.debug(`USE_LEGACY_MAP_CONFIG is set to ${this.#useLegacyConfig}`);

    await requireAvailableMap(mapName, adUser);

    // For the legacy config, we want 3 top-level properties:
    // - layersConfig
    // - mapConfig (with its own sub-properties)
    // - userSpecificMaps

    // The map's layers come from its layer tree, built once
    // for both the layer definitions and the layerswitcher.
    const layerTree = await buildClientLayerTreeForMap(mapName, adUser);

    const toolsPromise = buildClientToolsForMap(
      mapName,
      layerTree,
      adUser
    ).then((tools) => washClientTools(tools, adUser));

    const [
      { layersConfig, legacyLayerIds },
      analytics,
      theMap,
      projections,
      tools,
      userSpecificMaps,
    ] = await Promise.all([
      // The map's search and editing layers are those its tools name.
      toolsPromise.then((tools) =>
        buildLegacyLayersConfigForMap(
          mapName,
          layerTree,
          layerIdsNamedByTools(tools),
          adUser
        )
      ),
      Promise.resolve(
        ["plausible", "matomo"].includes(process.env.ANALYTICS_TYPE as string)
          ? getAnalyticsOptionsFromDotEnv()
          : []
      ),
      buildClientMapForMap(mapName),
      buildClientProjectionsForMap(mapName),
      toolsPromise,
      this.#getAllMaps(adUser),
    ]);

    return this.#useLegacyConfig
      ? {
          layersConfig,
          mapConfig: {
            analytics,
            map: theMap,
            projections,
            tools,
            // Old layer ids (v2 layers.json) -> ids, for links, bookmarks and
            // documents made before v3. Client translates them.
            legacyLayerIds,
          },
          userSpecificMaps,
        }
      : {
          notYetImplemented: true,
          message:
            "Non-legacy map config is not yet implemented. The format of the response is subject to changes.",
        };
  }
}

export default new PublicService();
