import { useMemo } from "react";
import {
  useQuery,
  UseQueryResult,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Layer,
  DeletedLayer,
  LayersApiResponse,
  LayerTypesApiResponse,
  LayerUpdateInput,
  RoleOnLayer,
  LayerUsage,
  LayerUsageSummaryEntry,
} from "./types";
import {
  getLayers,
  getLayerById,
  getLayerTypes,
  getLayersByType,
  createLayer,
  deleteLayer,
  getDeletedLayers,
  restoreLayer,
  updateLayer,
  getServiceByLayerId,
  createAndUpdateRoleOnLayer,
  getRoleOnLayerByLayerId,
  getLayerUsage,
  getLayersUsageSummary,
} from "./requests";
import { Service, useServiceCapabilities, SERVICE_TYPE } from "../services";
import { markSavedHere } from "../saved-here";

// A React Query hook to fetch all layers
// This hook uses the `getLayers` function from the layers `requests` module
export const useLayers = (): UseQueryResult<Layer[]> => {
  return useQuery({
    queryKey: ["layers"],
    queryFn: getLayers,
  });
};

export const useDeletedLayers = (): UseQueryResult<DeletedLayer[]> => {
  return useQuery({
    queryKey: ["deletedLayers"],
    queryFn: getDeletedLayers,
  });
};

// A React Query hook to fetch a layer by its ID
// This hook uses the `getLayerById` function from the layers `requests` module
export const useLayerById = (layerId: string): UseQueryResult<Layer> => {
  return useQuery({
    queryKey: ["layers", layerId],
    queryFn: () => getLayerById(layerId),
  });
};

// A React Query hook to fetch all layers by their type
// This hook uses the `getLayersByType` function from the layers `requests` module
export const useLayersByType = (
  type: string
): UseQueryResult<LayersApiResponse[]> => {
  return useQuery({
    queryKey: ["layersByType", type],
    queryFn: () => getLayersByType(type),
  });
};

// A React Query hook to fetch all layer types
// This hook uses the `getLayerTypes` function from the layers `requests` module
export const useLayerTypes = (): UseQueryResult<LayerTypesApiResponse[]> => {
  return useQuery({
    queryKey: ["layerTypes"],
    queryFn: getLayerTypes,
  });
};

// A React Query hook to fetch a service by its layer ID
// This hook uses the `getServiceByLayerId` function from the layers `requests` module
export const useServiceByLayerId = (
  layerId: string,
  enabled: boolean
): UseQueryResult<Service> => {
  return useQuery({
    queryKey: ["serviceByLayerId", layerId],
    queryFn: () => getServiceByLayerId(layerId),
    enabled: enabled && Boolean(layerId),
  });
};

// React mutation hook to create a layer
// This hook uses the `createLayer` function from the layers `requests` module
export const useCreateLayer = (serviceId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createLayer,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["layers"] });
      void queryClient.invalidateQueries({ queryKey: ["layersUsageSummary"] });
      void queryClient.invalidateQueries({
        queryKey: ["services", "layers", serviceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["services", "layers", serviceId, "count"],
      });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

// React mutation hook to update a layer
// This hook uses the `updateLayer` function from the layers `requests` module
export const useUpdateLayer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      layerId,
      data,
    }: {
      layerId: string;
      data: LayerUpdateInput;
    }) => updateLayer(layerId, data),
    onSuccess: (data, { layerId }) => {
      // Before the layer shows, so the page knows the save is its own.
      markSavedHere(`layer:${layerId}`, data.lastSavedDate);
      queryClient.setQueryData(["layers", layerId], data);
      void queryClient.invalidateQueries({ queryKey: ["layers"] });
      void queryClient.invalidateQueries({ queryKey: ["layersUsageSummary"] });
      void queryClient.invalidateQueries({ queryKey: ["services", "layers"] });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

// React mutation hook to delete a layer
// This hook uses the `deleteLayer` function from the layers `requests` module
export const useDeleteLayer = (serviceId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (layerId: string) => deleteLayer(layerId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["layers"] });
      void queryClient.invalidateQueries({ queryKey: ["deletedLayers"] });
      void queryClient.invalidateQueries({ queryKey: ["layersUsageSummary"] });
      void queryClient.invalidateQueries({
        queryKey: ["services", "layers", serviceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["services", "layers", serviceId, "count"],
      });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

export const useRestoreLayer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (layerId: string) => restoreLayer(layerId),
    onSuccess: (_data, layerId) => {
      void queryClient.invalidateQueries({ queryKey: ["deletedLayers"] });
      void queryClient.invalidateQueries({ queryKey: ["layers"] });
      void queryClient.invalidateQueries({ queryKey: ["layers", layerId] });
      void queryClient.invalidateQueries({ queryKey: ["layersUsageSummary"] });
      void queryClient.invalidateQueries({ queryKey: ["services", "layers"] });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

export const useLayerUsage = (layerId: string): UseQueryResult<LayerUsage[]> => {
  return useQuery({
    queryKey: ["layerUsage", layerId],
    queryFn: () => getLayerUsage(layerId),
    enabled: Boolean(layerId),
  });
};

export const useLayersUsageSummary = (): UseQueryResult<
  Record<string, LayerUsageSummaryEntry>
> => {
  return useQuery({
    queryKey: ["layersUsageSummary"],
    queryFn: getLayersUsageSummary,
  });
};

export const useGetRoleOnLayerByLayerId = (
  layerId: string
): UseQueryResult<RoleOnLayer> => {
  return useQuery({
    queryKey: ["roleOnLayer", layerId],
    queryFn: () => getRoleOnLayerByLayerId(layerId),
  });
};

export const useCreateAndUpdateRoleOnLayer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAndUpdateRoleOnLayer,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["roleOnLayer"] });
    },
    onError: (error) => {
      console.error(error);
    },
  });
};

export const useLayersLegends = ({
  baseUrl,
  layers,
  styles = {},
  type,
  format,
  version,
  geoServerLegendOptions,
}: {
  baseUrl: string;
  layers: string[];
  styles?: Record<string, string>;
  type: SERVICE_TYPE;
  format: string;
  version: string;
  geoServerLegendOptions: string;
}) => {
  const {
    layers: availableLayers,
    styles: availableStyles,
    isLoading,
    isError,
  } = useServiceCapabilities({
    baseUrl,
    type,
  });

  const legendUrls = useMemo(() => {
    if (!Array.isArray(availableLayers) || availableLayers.length === 0)
      return [];

    return layers.map((layer) => {
      const style = styles[layer] || "";
      const foundStyle = availableStyles[layer]?.find((s) => s.name === style);

      if (foundStyle?.legendUrl) {
        return { layer, legendUrl: foundStyle.legendUrl };
      }

      return {
        layer,
        legendUrl: `${baseUrl}?SERVICE=${type}&REQUEST=GetLegendGraphic&VERSION=${version}&FORMAT=${format}&LAYER=${encodeURIComponent(
          layer
        )}&STYLE=${encodeURIComponent(style) || ""}&LEGEND_OPTIONS=${
          geoServerLegendOptions || ""
        }`,
      };
    });
  }, [
    layers,
    styles,
    availableLayers,
    availableStyles,
    baseUrl,
    geoServerLegendOptions,
    format,
    type,
    version,
  ]);

  return { legendUrls, isLoading, isError };
};
