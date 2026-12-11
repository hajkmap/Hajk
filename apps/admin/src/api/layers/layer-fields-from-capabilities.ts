import type { CapabilitiesLayerInfo } from "../services/types";
import type { LayerCreateInput } from "./types";

/**
 * A new layer's name and info (title, and the abstract as the info text) from
 * its own part of the service's GetCapabilities. Without a title the source
 * layer's name is the name, and an abstract that only repeats the title is
 * left out.
 */
export function layerFieldsFromCapabilities(
  layerName: string,
  info: CapabilitiesLayerInfo | undefined,
): Pick<LayerCreateInput, "name" | "metadata"> {
  const { title, abstract } = info ?? {};
  const metadata = {
    ...(title ? { title } : {}),
    ...(abstract && abstract !== title ? { description: abstract } : {}),
  };
  return {
    name: title ?? layerName,
    ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
  };
}
