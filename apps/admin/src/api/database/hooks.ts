import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getDatabaseStatus,
  exportDatabase,
  downloadDatabaseExport,
  deleteDatabaseExport,
} from "./requests";

export const useDatabaseStatus = () => {
  return useQuery({
    queryKey: ["database-status"],
    queryFn: getDatabaseStatus,
  });
};

export const useExportDatabase = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: exportDatabase,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["database-status"] });
    },
  });
};

export const useDownloadDatabaseExport = () => {
  return useMutation({ mutationFn: downloadDatabaseExport });
};

export const useDeleteDatabaseExport = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteDatabaseExport,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["database-status"] });
    },
  });
};
