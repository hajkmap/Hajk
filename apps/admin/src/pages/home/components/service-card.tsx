import { Chip } from "@mui/material";
import NetworkPingIcon from "@mui/icons-material/NetworkPing";
import { useTranslation } from "react-i18next";
import { SERVICE_STATUS, type Service } from "../../../api/services";
import FavoriteButton from "../../../components/favorite-button";
import SummaryCard from "./summary-card";
import { warningChipSx } from "./chip-styles";

interface ServiceCardProps {
  service: Service;
}

export default function ServiceCard({ service }: ServiceCardProps) {
  const { t } = useTranslation();

  const counts = [
    {
      label: t("common.display-layers"),
      value: service._count?.displayLayers ?? 0,
    },
    {
      label: t("common.search-layers"),
      value: service._count?.searchLayers ?? 0,
    },
    {
      label: t("common.editing-layers"),
      value: service._count?.editingLayers ?? 0,
    },
  ];

  const links = [
    { label: t("common.settings"), to: `/services/${service.id}` },
    { label: t("common.layers"), to: `/services/${service.id}?tab=layers` },
  ];

  const chip = service.status === SERVICE_STATUS.UNHEALTHY && (
    <Chip size="small" label={t("common.brokenService")} sx={warningChipSx} />
  );

  return (
    <SummaryCard
      icon={<NetworkPingIcon />}
      title={service.name}
      subtitle={[service.type, service.serverType].filter(Boolean).join(" · ")}
      chip={chip}
      favorite={<FavoriteButton type="services" id={service.id} />}
      counts={counts}
      lastSavedBy={service.lastSavedBy}
      lastSavedDate={service.lastSavedDate}
      links={links}
    />
  );
}
