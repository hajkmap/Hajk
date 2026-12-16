import { Chip } from "@mui/material";
import CollectionsIcon from "@mui/icons-material/Collections";
import { useTranslation } from "react-i18next";
import { GroupType, type Group } from "../../../api/groups";
import AvailabilityChip from "../../../components/availability/availability-chip";
import { isAvailableNow } from "../../../lib/availability";
import FavoriteButton from "../../../components/favorite-button";
import SummaryCard from "./summary-card";
import { warningChipSx } from "./chip-styles";

interface GroupCardProps {
  group: Group;
}

export default function GroupCard({ group }: GroupCardProps) {
  const { t } = useTranslation();
  const layerCount = group.layerCount ?? 0;
  const typeKey = group.type === GroupType.SEARCH ? "SEARCH" : "LAYER";

  const counts = [
    { label: t("common.layers"), value: layerCount },
    { label: t("common.groups"), value: group.nestedGroupCount ?? 0 },
  ];

  const links = [{ label: t("common.settings"), to: `/groups/${group.id}` }];

  const chip =
    group.type === GroupType.LAYER && !isAvailableNow(group.options) ? (
      <AvailabilityChip options={group.options} />
    ) : (
      layerCount === 0 && (
        <Chip size="small" label={t("home.noLayers")} sx={warningChipSx} />
      )
    );

  return (
    <SummaryCard
      icon={<CollectionsIcon />}
      title={group.name}
      subtitle={`${t("groups.type")}: ${t(`groupType.${typeKey}`)}`}
      chip={chip}
      favorite={<FavoriteButton type="groups" id={group.id} />}
      counts={counts}
      lastSavedBy={group.lastSavedBy}
      lastSavedDate={group.lastSavedDate}
      links={links}
    />
  );
}
