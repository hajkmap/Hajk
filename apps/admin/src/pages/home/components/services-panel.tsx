import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  SERVICE_STATUS,
  useServices,
  type Service,
} from "../../../api/services";
import SummaryPanel, { MAX_ITEMS } from "./summary-panel";
import ServiceCard from "./service-card";
import { savedTime } from "./saved-time";

function statusRank(service: Service): number {
  return service.status === SERVICE_STATUS.UNHEALTHY ? 0 : 1;
}

export default function ServicesPanel() {
  const { t } = useTranslation();
  const { data: services = [], isLoading } = useServices();

  const shownServices = useMemo(
    () =>
      [...services]
        .sort(
          (a, b) =>
            statusRank(a) - statusRank(b) || savedTime(b) - savedTime(a),
        )
        .slice(0, MAX_ITEMS),
    [services],
  );

  return (
    <SummaryPanel
      id="services"
      title={t("navBar.servicesAndLayers.serviceDefinitions")}
      allLabel={t("home.allServices")}
      allTo="/services"
      loading={isLoading}
      items={shownServices}
      getKey={(service) => service.id}
      renderItem={(service) => <ServiceCard service={service} />}
    />
  );
}
