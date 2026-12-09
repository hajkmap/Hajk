import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteAllFeedback,
  getFeedback,
  getFeedbackStats,
  setFeedbackAnswered,
} from "./requests";
import type { FeedbackEntry } from "./types";

const FEEDBACK_KEY = ["feedback"] as const;
const FEEDBACK_STATS_KEY = ["feedback-stats"] as const;

export const useFeedback = () =>
  useQuery({ queryKey: FEEDBACK_KEY, queryFn: getFeedback });

export const useFeedbackStats = () =>
  useQuery({ queryKey: FEEDBACK_STATS_KEY, queryFn: getFeedbackStats });

/**
 * Marks feedback as answered or not answered. The list is updated right away
 * and rolled back if the request fails.
 */
export const useSetFeedbackAnswered = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setFeedbackAnswered,
    onMutate: async ({ id, answered }) => {
      await queryClient.cancelQueries({ queryKey: FEEDBACK_KEY });
      const previous = queryClient.getQueryData<FeedbackEntry[]>(FEEDBACK_KEY);
      queryClient.setQueryData<FeedbackEntry[]>(FEEDBACK_KEY, (entries) =>
        entries?.map((entry) =>
          entry.id === id ? { ...entry, answered } : entry,
        ),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(FEEDBACK_KEY, context.previous);
      }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<FeedbackEntry[]>(FEEDBACK_KEY, (entries) =>
        entries?.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: FEEDBACK_STATS_KEY });
    },
  });
};

export const useDeleteAllFeedback = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteAllFeedback,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: FEEDBACK_KEY });
      void queryClient.invalidateQueries({ queryKey: FEEDBACK_STATS_KEY });
    },
  });
};
