import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useMaps } from "../../../api/maps/hooks";
import type { Map as MapRecord } from "../../../api/maps/types";
import { useDefaultMap } from "../../../hooks/use-default-map";
import { favoriteRank, useFavorites } from "../../../hooks/use-favorites";
import CreateMapDialog from "../../maps/components/create-map-dialog";
import DuplicateMapDialog from "../../maps/components/duplicate-map-dialog";
import SummaryPanel, { MAX_ITEMS } from "./summary-panel";
import MapCard from "./map-card";
import { savedTime } from "./saved-time";

export default function MapsPanel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: maps = [], isLoading } = useMaps();
  const { defaultMap } = useDefaultMap();
  const { isFavorite } = useFavorites("maps");
  const [createOpen, setCreateOpen] = useState(false);
  const [duplicateSource, setDuplicateSource] = useState<MapRecord | null>(
    null,
  );

  const shownMaps = useMemo(
    () =>
      [...maps]
        .sort((a, b) => {
          if (a.name === defaultMap) return -1;
          if (b.name === defaultMap) return 1;
          return (
            favoriteRank(a, isFavorite) - favoriteRank(b, isFavorite) ||
            savedTime(b) - savedTime(a)
          );
        })
        .slice(0, MAX_ITEMS),
    [maps, defaultMap, isFavorite],
  );

  return (
    <>
      <SummaryPanel
        id="maps"
        title={t("common.maps")}
        allLabel={t("home.allMaps")}
        allTo="/maps"
        loading={isLoading}
        items={shownMaps}
        getKey={(map) => map.id}
        renderItem={(map) => (
          <MapCard
            map={map}
            isDefault={map.name === defaultMap}
            onDuplicate={setDuplicateSource}
          />
        )}
        createLabel={t("map.createMap")}
        onCreate={() => setCreateOpen(true)}
      />

      <CreateMapDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        baseRoute="/maps"
        existingMaps={maps}
      />
      <DuplicateMapDialog
        open={duplicateSource !== null}
        sourceMap={duplicateSource}
        existingMaps={maps}
        onClose={() => setDuplicateSource(null)}
        onDuplicated={(map) => {
          if (map.id != null) {
            void navigate(`/maps/${map.id}`);
          }
        }}
      />
    </>
  );
}
