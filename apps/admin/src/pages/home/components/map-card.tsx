import { Chip, IconButton, Tooltip } from "@mui/material";
import MapIcon from "@mui/icons-material/Map";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useTranslation } from "react-i18next";
import type { Map as MapRecord } from "../../../api/maps/types";
import FavoriteButton from "../../../components/favorite-button";
import SummaryCard from "./summary-card";
import { primaryChipSx, warningChipSx } from "./chip-styles";

interface MapCardProps {
  map: MapRecord;
  isDefault: boolean;
  onDuplicate: (map: MapRecord) => void;
}

export default function MapCard({ map, isDefault, onDuplicate }: MapCardProps) {
  const { t } = useTranslation();
  const toolCount = map.toolCount ?? 0;

  const counts = [
    { label: t("common.layers"), value: map.layerCount ?? 0 },
    { label: t("common.tools"), value: toolCount },
    { label: t("common.groups"), value: map.groupCount ?? 0 },
  ];

  const links = [
    { label: t("common.settings"), to: `/maps/${map.id}` },
    { label: t("common.layers"), to: `/maps/${map.id}?tab=menu` },
    { label: t("common.tools"), to: `/maps/${map.id}?tab=tools` },
  ];

  const chip = isDefault ? (
    <Chip size="small" label={t("common.defaultMap")} sx={primaryChipSx} />
  ) : (
    toolCount === 0 && (
      <Chip size="small" label={t("home.noTools")} sx={warningChipSx} />
    )
  );

  return (
    <SummaryCard
      icon={<MapIcon />}
      title={map.name}
      subtitle={map.projection?.code}
      chip={chip}
      favorite={<FavoriteButton type="maps" id={map.id} />}
      counts={counts}
      lastSavedBy={map.lastSavedBy}
      lastSavedDate={map.lastSavedDate}
      links={links}
      action={
        <Tooltip title={t("common.duplicate")}>
          <IconButton
            aria-label={t("common.duplicate")}
            size="small"
            onClick={() => onDuplicate(map)}
            sx={{ ml: "auto" }}
          >
            <ContentCopyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      }
    />
  );
}
