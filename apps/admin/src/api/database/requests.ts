import { getApiClient, InternalApiError } from "../../lib/internal-api-client";
import {
  DatabaseStatus,
  DatabaseExportRequest,
  DatabaseExportResponse,
} from "./types";

export const getDatabaseStatus = async (): Promise<DatabaseStatus> => {
  const internalApiClient = getApiClient();
  try {
    const response = await internalApiClient.get<{ status: DatabaseStatus }>(
      "/database/status"
    );
    if (!response.data) {
      throw new Error("No database status data found");
    }
    return response.data.status;
  } catch (error) {
    const axiosError = error as InternalApiError;
    if (axiosError.response) {
      throw new Error(
        `Failed to fetch database status. ErrorId: ${axiosError.response.data.errorId}.`
      );
    } else {
      throw new Error("Failed to fetch database status");
    }
  }
};

export const downloadDatabaseExport = async (fileName: string) => {
  const internalApiClient = getApiClient();
  try {
    const response = await internalApiClient.get<Blob>(
      `/database/exports/${encodeURIComponent(fileName)}`,
      { responseType: "blob" }
    );
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  } catch {
    throw new Error("Failed to download export");
  }
};

export const deleteDatabaseExport = async (fileName: string) => {
  const internalApiClient = getApiClient();
  try {
    await internalApiClient.delete(
      `/database/exports/${encodeURIComponent(fileName)}`
    );
  } catch {
    throw new Error("Failed to delete export");
  }
};

export const exportDatabase = async (
  exportOptions: DatabaseExportRequest
): Promise<DatabaseExportResponse> => {
  const internalApiClient = getApiClient();
  try {
    const response = await internalApiClient.post<DatabaseExportResponse>(
      "/database/export",
      exportOptions
    );
    if (!response.data) {
      throw new Error("No export response data found");
    }
    return response.data;
  } catch (error) {
    const axiosError = error as InternalApiError;
    if (axiosError.response) {
      throw new Error(
        `Failed to export database. ErrorId: ${axiosError.response.data.errorId}.`
      );
    } else {
      throw new Error("Failed to export database");
    }
  }
};
