import { Chip } from "@mui/material";
import LayersIcon from "@mui/icons-material/Layers";
import { useTranslation } from "react-i18next";
import type { Layer } from "../../../api/layers";
import type { Service } from "../../../api/services";
import AvailabilityChip from "../../../components/availability/availability-chip";
import { isAvailableNow } from "../../../lib/availability";
import {
  getLayerSettingsPath,
  LAYER_CATEGORY_I18N_KEYS,
  normalizeLayerCategory,
} from "../../layers/layer-category";
import FavoriteButton from "../../../components/favorite-button";
import SummaryCard from "./summary-card";
import { warningChipSx } from "./chip-styles";

interface LayerCardProps {
  layer: Layer;
  service?: Service;
  mapCount: number;
}

export default function LayerCard({
  layer,
  service,
  mapCount,
}: LayerCardProps) {
  const { t } = useTranslation();
  const layerKind = normalizeLayerCategory(layer.layerKind);

  const counts = [
    { label: t("common.maps"), value: mapCount },
    { label: t("common.layers"), value: layer.selectedLayers.length },
  ];

  const links = [
    {
      label: t("common.settings"),
      to: getLayerSettingsPath(layerKind, layer.id),
    },
    { label: t("common.service"), to: `/services/${layer.serviceId}` },
  ];

  const chip = !isAvailableNow(layer.options) ? (
    <AvailabilityChip options={layer.options} />
  ) : (
    mapCount === 0 && (
      <Chip size="small" label={t("home.noMaps")} sx={warningChipSx} />
    )
  );

  return (
    <SummaryCard
      icon={<LayersIcon />}
      title={layer.name}
      subtitle={[t(LAYER_CATEGORY_I18N_KEYS[layerKind]), service?.type]
        .filter(Boolean)
        .join(" · ")}
      chip={chip}
      favorite={<FavoriteButton type="layers" id={layer.id} />}
      counts={counts}
      lastSavedBy={layer.lastSavedBy}
      lastSavedDate={layer.lastSavedDate}
      links={links}
    />
  );
}
