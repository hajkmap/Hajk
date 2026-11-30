import { getApiClient } from "../../lib/internal-api-client";
import type { ActiveDirectoryFlush, ActiveDirectoryStatus } from "./types";

export const getActiveDirectoryStatus =
  async (): Promise<ActiveDirectoryStatus> => {
    const response =
      await getApiClient().get<ActiveDirectoryStatus>("/active-directory");
    return response.data;
  };

/** Makes the backend read users' AD groups from AD again. */
export const flushActiveDirectoryCache =
  async (): Promise<ActiveDirectoryFlush> => {
    const response = await getApiClient().post<ActiveDirectoryFlush>(
      "/active-directory/flush",
    );
    return response.data;
  };
