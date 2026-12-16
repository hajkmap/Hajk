import { useMemo } from "react";
import { SERVICE_STATUS, useServices, type Service } from "../api/services";
import { useMaps } from "../api/maps/hooks";
import type { Map as MapRecord } from "../api/maps/types";
import { useGroups, type Group } from "../api/groups";

export type Issue =
  | { kind: "service"; service: Service }
  | { kind: "map"; map: MapRecord }
  | { kind: "group"; group: Group };

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, "sv");
}

export function useIssues() {
  const { data: services = [], isLoading: servicesLoading } = useServices();
  const { data: maps = [], isLoading: mapsLoading } = useMaps();
  const { data: groups = [], isLoading: groupsLoading } = useGroups();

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

  return {
    errors,
    warnings,
    loading: servicesLoading || mapsLoading || groupsLoading,
  };
}
