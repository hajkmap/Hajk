import { useMemo, useState } from "react";
import { Link as RouterLink } from "react-router";
import { Box, Button, Card, Chip, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  SERVICE_STATUS,
  useRecheckService,
  useServices,
  type Service,
} from "../../../api/services";
import { useMaps } from "../../../api/maps/hooks";
import type { Map as MapRecord } from "../../../api/maps/types";
import { useGroups, type Group } from "../../../api/groups";
import IssueRow from "./issue-row";
import ServiceIssueRow from "./service-issue-row";
import { errorChipSx, warningChipSx } from "./chip-styles";

const MAX_ISSUES = 5;

type Issue =
  | { kind: "service"; service: Service }
  | { kind: "map"; map: MapRecord }
  | { kind: "group"; group: Group };

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, "sv");
}

export default function IssuesPanel() {
  const { t } = useTranslation();
  const { data: services = [], isLoading: servicesLoading } = useServices();
  const { data: maps = [], isLoading: mapsLoading } = useMaps();
  const { data: groups = [], isLoading: groupsLoading } = useGroups();
  const { recheck, checking } = useRecheckService();
  const [showAll, setShowAll] = useState(false);
  const loading = servicesLoading || mapsLoading || groupsLoading;

  const errors = useMemo<Issue[]>(
    () =>
      services
        .filter((service) => service.status === SERVICE_STATUS.UNHEALTHY)
        .sort(byName)
        .map((service) => ({ kind: "service", service })),
    [services],
  );

  const warnings = useMemo<Issue[]>(
    () => [
      ...maps
        .filter((map) => map.toolCount === 0)
        .sort(byName)
        .map((map) => ({ kind: "map" as const, map })),
      ...groups
        .filter(
          (group) =>
            group.layerCount === 0 && (group.nestedGroupCount ?? 0) === 0,
        )
        .sort(byName)
        .map((group) => ({ kind: "group" as const, group })),
    ],
    [maps, groups],
  );

  const issues = [...errors, ...warnings];
  const shownIssues = showAll ? issues : issues.slice(0, MAX_ISSUES);

  if (loading || issues.length === 0) {
    return null;
  }

  const renderIssue = (issue: Issue) => {
    switch (issue.kind) {
      case "service":
        return (
          <ServiceIssueRow
            key={`service-${issue.service.id}`}
            service={issue.service}
            checking={checking.has(issue.service.id)}
            onRecheck={(service) => void recheck(service)}
          />
        );
      case "map":
        return (
          <IssueRow
            key={`map-${issue.map.id}`}
            severity="warning"
            title={t("home.issues.mapNoTools", { name: issue.map.name })}
            description={t("home.issues.mapNoToolsDescription")}
            actions={
              <Button
                component={RouterLink}
                to={`/maps/${issue.map.id}?tab=tools`}
                variant="outlined"
                size="small"
              >
                {t("home.issues.addTools")}
              </Button>
            }
          />
        );
      case "group":
        return (
          <IssueRow
            key={`group-${issue.group.id}`}
            severity="warning"
            title={t("home.issues.groupNoLayers", { name: issue.group.name })}
            description={t("home.issues.groupNoLayersDescription")}
            actions={
              <Button
                component={RouterLink}
                to={`/groups/${issue.group.id}`}
                variant="outlined"
                size="small"
              >
                {t("home.issues.addLayers")}
              </Button>
            }
          />
        );
    }
  };

  return (
    <Card
      component="section"
      variant="outlined"
      aria-labelledby="home-issues-title"
    >
      <Stack
        direction="row"
        sx={{ alignItems: "center", flexWrap: "wrap", gap: 1, px: 2, py: 1.5 }}
      >
        <Typography id="home-issues-title" variant="h6" component="h2">
          {t("home.issues.title")}
        </Typography>
        {errors.length > 0 && (
          <Chip
            size="small"
            label={t("home.issues.errorCount", { count: errors.length })}
            sx={errorChipSx}
          />
        )}
        {warnings.length > 0 && (
          <Chip
            size="small"
            label={t("home.issues.warningCount", { count: warnings.length })}
            sx={warningChipSx}
          />
        )}
      </Stack>

      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {shownIssues.map(renderIssue)}
      </Box>
      {issues.length > MAX_ISSUES && (
        <Box sx={{ px: 1, py: 0.5, borderTop: 1, borderColor: "divider" }}>
          <Button size="small" onClick={() => setShowAll((value) => !value)}>
            {showAll
              ? t("home.issues.showFewer")
              : t("home.issues.showAll", { count: issues.length })}
          </Button>
        </Box>
      )}
    </Card>
  );
}
