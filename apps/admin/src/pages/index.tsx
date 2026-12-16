import { useTranslation } from "react-i18next";
import Grid from "@mui/material/Grid";
import Page from "../layouts/root/components/page";
import { useMaps } from "../api/maps/hooks";
import { useServices } from "../api/services/hooks";
import { useLayers } from "../api/layers/hooks";
import { useGroups } from "../api/groups/hooks";
import { useTools } from "../api/tools/hooks";
import IssuesPanel from "./home/components/issues-panel";
import MapsPanel from "./home/components/maps-panel";
import ServicesPanel from "./home/components/services-panel";
import LayersPanel from "./home/components/layers-panel";
import GroupsPanel from "./home/components/groups-panel";
import OverviewPanel, {
  type OverviewItem,
} from "./home/components/overview-panel";

export default function IndexPage() {
  const { t } = useTranslation();

  const { data: maps, isLoading: mapsLoading } = useMaps();
  const { data: services, isLoading: servicesLoading } = useServices();
  const { data: layers, isLoading: layersLoading } = useLayers();
  const { data: groups, isLoading: groupsLoading } = useGroups();
  const { data: tools, isLoading: toolsLoading } = useTools();

  const overviewItems: OverviewItem[] = [
    {
      title: t("common.maps"),
      count: maps?.length ?? 0,
      to: "/maps",
      loading: mapsLoading,
    },
    {
      title: t("navBar.servicesAndLayers.serviceDefinitions"),
      count: services?.length ?? 0,
      to: "/services",
      loading: servicesLoading,
    },
    {
      title: t("common.layers"),
      count: layers?.length ?? 0,
      to: "/search-layers",
      loading: layersLoading,
    },
    {
      title: t("common.layerGroups"),
      count: groups?.length ?? 0,
      to: "/groups",
      loading: groupsLoading,
    },
    {
      title: t("common.tools"),
      count: tools?.length ?? 0,
      to: "/tools",
      loading: toolsLoading,
    },
  ];

  return (
    <Page title={t("common.home")}>
      <Grid component="div" container spacing={2}>
        <Grid component="div" size={12} sx={{ "&:empty": { display: "none" } }}>
          <IssuesPanel />
        </Grid>

        <Grid component="div" size={12}>
          <OverviewPanel items={overviewItems} />
        </Grid>

        <Grid component="div" size={12}>
          <MapsPanel />
        </Grid>

        <Grid component="div" size={12}>
          <ServicesPanel />
        </Grid>

        <Grid component="div" size={12}>
          <LayersPanel />
        </Grid>

        <Grid component="div" size={12}>
          <GroupsPanel />
        </Grid>
      </Grid>
    </Page>
  );
}
