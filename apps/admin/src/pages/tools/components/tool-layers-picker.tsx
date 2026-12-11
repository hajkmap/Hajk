import { Typography } from "@mui/material";
import FormFieldGrid from "../../../components/form-components/form-field-grid";
import { useLayers } from "../../../api/layers";
import type { LayerKind } from "../../../api/layers/types";
import { useServices } from "../../../api/services";
import AvailabilityChip from "../../../components/availability/availability-chip";
import ServiceAvailabilityChip from "../../../components/availability/service-availability-chip";
import { VisibleForGroupsInput } from "../../../components/availability/visible-for-groups-field";
import LayerPicker from "./layer-picker";
import type { ToolLayer } from "../renderers/tool-option-parsers";

interface ToolLayersPickerProps {
  /** The kind of layer offered: search or editing layers. */
  layerKind: LayerKind;
  value: ToolLayer[];
  onChange: (layers: ToolLayer[]) => void;
  hint: string;
  emptyText: string;
  loadFailedText: string;
}

/**
 * Picks the layers a tool instance holds, each with the groups that may use
 * it. The maps the tool is on get these layers; nothing else adds them.
 */
export default function ToolLayersPicker({
  layerKind,
  value,
  onChange,
  hint,
  emptyText,
  loadFailedText,
}: ToolLayersPickerProps) {
  const { data: layers = [], isLoading, isError } = useLayers();
  const { data: services = [] } = useServices();
  const serviceOptions = new Map(
    services.map((service) => [service.id, service.options]),
  );

  const options = layers
    .filter((layer) => layer.layerKind === layerKind)
    .map((layer) => ({
      id: layer.id,
      name: layer.name,
      secondary: layer.internalName,
      adornment: (
        <>
          <AvailabilityChip options={layer.options} />
          <ServiceAvailabilityChip
            options={serviceOptions.get(layer.serviceId)}
          />
        </>
      ),
    }));
  const byId = new Map(value.map((layer) => [layer.id, layer]));

  const setGroups = (id: string, visibleForGroups: string[]) =>
    onChange(
      value.map((layer) =>
        layer.id === id ? { ...layer, visibleForGroups } : layer,
      ),
    );

  return (
    <FormFieldGrid>
      <Typography variant="body2" color="text.secondary">
        {hint}
      </Typography>
      <LayerPicker
        options={options}
        selectedIds={value.map((layer) => layer.id)}
        onChange={(ids) =>
          onChange(
            ids.map((id) => byId.get(id) ?? { id, visibleForGroups: [] }),
          )
        }
        isLoading={isLoading}
        error={isError ? loadFailedText : undefined}
        emptyText={emptyText}
        renderSelectedDetails={(id) => (
          <VisibleForGroupsInput
            size="small"
            value={byId.get(id)?.visibleForGroups}
            onChange={(groups) => setGroups(id, groups)}
          />
        )}
      />
    </FormFieldGrid>
  );
}
