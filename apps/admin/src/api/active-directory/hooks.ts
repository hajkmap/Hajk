import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  flushActiveDirectoryCache,
  getActiveDirectoryStatus,
} from "./requests";
import type { ActiveDirectoryStatus } from "./types";

/** Whether the backend looks users up in AD, so that the AD groups apply. */
export const useActiveDirectoryStatus =
  (): UseQueryResult<ActiveDirectoryStatus> =>
    useQuery({
      queryKey: ["activeDirectoryStatus"],
      queryFn: getActiveDirectoryStatus,
    });

export const useFlushActiveDirectoryCache = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: flushActiveDirectoryCache,
    onSuccess: ({ lastFlush }) =>
      queryClient.setQueryData<ActiveDirectoryStatus>(
        ["activeDirectoryStatus"],
        (status) => status && { ...status, lastFlush },
      ),
  });
};
