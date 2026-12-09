import { getApiClient, InternalApiError } from "../../lib/internal-api-client";
import type { FeedbackEntry, FeedbackStats } from "./types";

function toError(error: unknown, message: string): Error {
  const axiosError = error as InternalApiError;
  return new Error(
    axiosError.response
      ? `${message}. ErrorId: ${axiosError.response.data.errorId}.`
      : message,
  );
}

export const getFeedback = async (): Promise<FeedbackEntry[]> => {
  try {
    const response = await getApiClient().get<FeedbackEntry[]>("/feedback");
    return response.data ?? [];
  } catch (error) {
    throw toError(error, "Failed to fetch feedback");
  }
};

export const getFeedbackStats = async (): Promise<FeedbackStats> => {
  try {
    const response = await getApiClient().get<FeedbackStats>("/feedback/stats");
    if (!response.data) {
      throw new Error("No feedback stats data found");
    }
    return response.data;
  } catch (error) {
    throw toError(error, "Failed to fetch feedback stats");
  }
};

export const setFeedbackAnswered = async ({
  id,
  answered,
}: {
  id: string;
  answered: boolean;
}): Promise<FeedbackEntry> => {
  try {
    const response = await getApiClient().patch<FeedbackEntry>(
      `/feedback/${encodeURIComponent(id)}`,
      { answered },
    );
    return response.data;
  } catch (error) {
    throw toError(error, "Failed to update feedback");
  }
};

export const deleteAllFeedback = async (): Promise<{
  deletedCount: number;
}> => {
  try {
    const response = await getApiClient().delete<{ deletedCount: number }>(
      "/feedback",
    );
    return response.data;
  } catch (error) {
    throw toError(error, "Failed to delete feedback");
  }
};
