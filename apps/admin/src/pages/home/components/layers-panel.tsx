import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useLayers, useLayersUsageSummary } from "../../../api/layers";
import { useServices } from "../../../api/services";
import SummaryPanel, { MAX_ITEMS } from "./summary-panel";
import LayerCard from "./layer-card";
import { savedTime } from "./saved-time";

export default function LayersPanel() {
  const { t } = useTranslation();
  const { data: layers = [], isLoading } = useLayers();
  const { data: usageSummary, isLoading: usageSummaryLoading } =
    useLayersUsageSummary();
  const { data: services = [] } = useServices();

  const shownLayers = useMemo(
    () =>
      [...layers]
        .sort((a, b) => savedTime(b) - savedTime(a))
        .slice(0, MAX_ITEMS),
    [layers],
  );

  return (
    <SummaryPanel
      id="layers"
      title={t("common.layers")}
      allLabel={t("home.allLayers")}
      allTo="/search-layers"
      loading={isLoading || usageSummaryLoading}
      items={shownLayers}
      getKey={(layer) => layer.id}
      renderItem={(layer) => (
        <LayerCard
          layer={layer}
          service={services.find((service) => service.id === layer.serviceId)}
          mapCount={usageSummary?.[layer.id]?.mapCount ?? 0}
        />
      )}
    />
  );
}
