import { Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import FormFieldGrid from "../../../components/form-components/form-field-grid";
import { useLayers } from "../../../api/layers";
import { useServices } from "../../../api/services";
import { SERVICE_TYPE } from "../../../api/services/types";
import AvailabilityChip from "../../../components/availability/availability-chip";
import LayerPicker from "./layer-picker";

/**
 * Picks WMS layers whose sublayers the search tool searches as well (the
 * search tool's `selectedSources`). Client searches a sublayer through its
 * search url and fields (the sublayer's settings), and only on maps that
 * have the layer.
 */
export default function SearchSourcesPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const { data: layers = [], isLoading, isError } = useLayers();
  const { data: services = [] } = useServices();
  const wmsServices = new Set(
    services
      .filter((service) => service.type === SERVICE_TYPE.WMS)
      .map((service) => service.id),
  );

  const options = layers
    .filter(
      (layer) =>
        layer.layerKind === "display" && wmsServices.has(layer.serviceId),
    )
    .map((layer) => ({
      id: layer.id,
      name: layer.name,
      secondary: layer.internalName,
      adornment: <AvailabilityChip options={layer.options} />,
    }));

  return (
    <FormFieldGrid>
      <Typography variant="body2" color="text.secondary">
        {t("tools.search.sourcesHint")}
      </Typography>
      <LayerPicker
        options={options}
        selectedIds={value}
        onChange={onChange}
        isLoading={isLoading}
        error={isError ? t("tools.search.layersLoadFailed") : undefined}
        emptyText={t("tools.search.noSources")}
      />
    </FormFieldGrid>
  );
}
