import { useMemo } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useGroups } from "../../../api/groups";
import { CREATE_DIALOG_REQUEST_STATE } from "../../../hooks/use-create-dialog-request";
import { favoriteRank, useFavorites } from "../../../hooks/use-favorites";
import SummaryPanel, { MAX_ITEMS } from "./summary-panel";
import GroupCard from "./group-card";
import { savedTime } from "./saved-time";

export default function GroupsPanel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: groups = [], isLoading } = useGroups();
  const { isFavorite } = useFavorites("groups");

  const shownGroups = useMemo(
    () =>
      [...groups]
        .sort(
          (a, b) =>
            favoriteRank(a, isFavorite) - favoriteRank(b, isFavorite) ||
            savedTime(b) - savedTime(a),
        )
        .slice(0, MAX_ITEMS),
    [groups, isFavorite],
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
      createLabel={t("groups.create")}
      onCreate={() =>
        void navigate("/groups", { state: CREATE_DIALOG_REQUEST_STATE })
      }
    />
  );
}
