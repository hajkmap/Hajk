import { useMemo } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import {
  SERVICE_STATUS,
  useServices,
  type Service,
} from "../../../api/services";
import { CREATE_DIALOG_REQUEST_STATE } from "../../../hooks/use-create-dialog-request";
import { favoriteRank, useFavorites } from "../../../hooks/use-favorites";
import SummaryPanel, { MAX_ITEMS } from "./summary-panel";
import ServiceCard from "./service-card";
import { savedTime } from "./saved-time";

function statusRank(service: Service): number {
  return service.status === SERVICE_STATUS.UNHEALTHY ? 0 : 1;
}

export default function ServicesPanel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: services = [], isLoading } = useServices();
  const { isFavorite } = useFavorites("services");

  const shownServices = useMemo(
    () =>
      [...services]
        .sort(
          (a, b) =>
            favoriteRank(a, isFavorite) - favoriteRank(b, isFavorite) ||
            statusRank(a) - statusRank(b) ||
            savedTime(b) - savedTime(a),
        )
        .slice(0, MAX_ITEMS),
    [services, isFavorite],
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
      createLabel={t("services.dialog.addBtn")}
      onCreate={() =>
        void navigate("/services", { state: CREATE_DIALOG_REQUEST_STATE })
      }
    />
  );
}
