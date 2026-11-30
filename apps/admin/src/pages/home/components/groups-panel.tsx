import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useGroups } from "../../../api/groups";
import SummaryPanel, { MAX_ITEMS } from "./summary-panel";
import GroupCard from "./group-card";
import { savedTime } from "./saved-time";

export default function GroupsPanel() {
  const { t } = useTranslation();
  const { data: groups = [], isLoading } = useGroups();

  const shownGroups = useMemo(
    () =>
      [...groups]
        .sort((a, b) => savedTime(b) - savedTime(a))
        .slice(0, MAX_ITEMS),
    [groups],
  );

  return (
    <SummaryPanel
      id="groups"
      title={t("common.layerGroups")}
      allLabel={t("home.allGroups")}
      allTo="/groups"
      loading={isLoading}
      items={shownGroups}
      getKey={(group) => group.id}
      renderItem={(group) => <GroupCard group={group} />}
    />
  );
}
