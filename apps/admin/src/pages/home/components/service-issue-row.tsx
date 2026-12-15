import { Fragment } from "react";
import { Link as RouterLink } from "react-router";
import { Button, CircularProgress, Link } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useTranslation } from "react-i18next";
import { useMapsByServiceId, type Service } from "../../../api/services";
import IssueRow from "./issue-row";

interface ServiceIssueRowProps {
  service: Service;
  checking: boolean;
  onRecheck: (service: Service) => void;
}

export default function ServiceIssueRow({
  service,
  checking,
  onRecheck,
}: ServiceIssueRowProps) {
  const { t } = useTranslation();
  const { data: maps = [] } = useMapsByServiceId(service.id);
  const layerCount =
    (service._count?.displayLayers ?? 0) +
    (service._count?.searchLayers ?? 0) +
    (service._count?.editingLayers ?? 0);

  const description = (
    <>
      {layerCount === 0
        ? t("home.issues.serviceUnused")
        : t("home.issues.serviceLayerCount", { count: layerCount })}
      {maps.length > 0 && (
        <>
          {" "}
          {t("services.affectedMaps")}:{" "}
          {maps.map((map, index) => (
            <Fragment key={map.id}>
              {index > 0 && ", "}
              <Link component={RouterLink} to={`/maps/${map.id}`}>
                {map.name}
              </Link>
            </Fragment>
          ))}
          .
        </>
      )}
    </>
  );

  const meta = service.lastChecked
    ? `${t("services.status.lastChecked")}: ${new Date(
        service.lastChecked,
      ).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })}`
    : undefined;

  return (
    <IssueRow
      severity="error"
      title={t("home.issues.serviceNotResponding", { name: service.name })}
      description={description}
      meta={meta}
      actions={
        <>
          <Button
            variant="outlined"
            size="small"
            disabled={checking}
            startIcon={
              checking ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <RefreshIcon />
              )
            }
            onClick={() => onRecheck(service)}
          >
            {t("services.status.recheck")}
          </Button>
          <Button
            component={RouterLink}
            to={`/services/${service.id}`}
            size="small"
          >
            {t("home.issues.openService")}
          </Button>
        </>
      }
    />
  );
}
