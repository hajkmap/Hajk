import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
  useTheme,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import Page from "../../layouts/root/components/page";
import { SettingsPageTabs } from "../../components/settings-page-tabs";
import DialogWrapper from "../../components/flexible-dialog";
import {
  useDeleteAllFeedback,
  useFeedback,
  useFeedbackStats,
} from "../../api/feedback";
import FeedbackList from "./components/feedback-list";

type FeedbackTab = "unanswered" | "answered";

function TabLabel({
  text,
  count,
  selected,
}: {
  text: string;
  count: number;
  selected: boolean;
}) {
  return (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}
    >
      <span>{text}</span>
      <Chip
        size="small"
        label={count}
        sx={{
          height: 20,
          minWidth: 20,
          typography: "caption",
          fontWeight: 600,
          bgcolor: selected ? "primary.light" : "action.hover",
          color: selected ? "primary.dark" : "text.primary",
          "& .MuiChip-label": { px: 0.75, py: 0 },
        }}
      />
    </Box>
  );
}

export default function FeedbackPage() {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const [activeTab, setActiveTab] = useState<FeedbackTab>("unanswered");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const feedback = useFeedback();
  const stats = useFeedbackStats();
  const { mutate: deleteAll, isPending: deleting } = useDeleteAllFeedback();

  const { answered, unanswered } = useMemo(() => {
    const entries = feedback.data ?? [];
    return {
      answered: entries.filter((entry) => entry.answered),
      unanswered: entries.filter((entry) => !entry.answered),
    };
  }, [feedback.data]);

  const tabs = (
    [
      {
        key: "unanswered",
        text: t("feedbackPage.unanswered"),
        count: unanswered.length,
      },
      {
        key: "answered",
        text: t("feedbackPage.answered"),
        count: answered.length,
      },
    ] as const
  ).map((tab) => ({
    key: tab.key,
    label: (
      <TabLabel
        text={tab.text}
        count={tab.count}
        selected={activeTab === tab.key}
      />
    ),
  }));

  const refresh = () => {
    void feedback.refetch();
    void stats.refetch();
  };

  const handleDeleteAll = () =>
    deleteAll(undefined, {
      onSuccess: ({ deletedCount }) => {
        setConfirmDelete(false);
        toast.success(
          t("feedbackPage.deleteAllSuccess", { count: deletedCount }),
          {
            position: "bottom-left",
            theme: palette.mode,
            hideProgressBar: true,
          },
        );
      },
      onError: () =>
        toast.error(t("feedbackPage.deleteAllFailed"), {
          position: "bottom-left",
          theme: palette.mode,
          hideProgressBar: true,
        }),
    });

  const total = feedback.data?.length ?? 0;

  return (
    <Page title={t("feedbackPage.title")}>
      <Stack spacing={2} sx={{ width: "100%" }}>
        {stats.data && !stats.data.active && (
          <Alert severity="warning">{t("feedbackPage.notActive")}</Alert>
        )}
        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
          <Button
            startIcon={<RefreshIcon />}
            onClick={refresh}
            disabled={feedback.isFetching}
          >
            {t("feedbackPage.refresh")}
          </Button>
          <Button
            color="error"
            startIcon={<DeleteSweepIcon />}
            onClick={() => setConfirmDelete(true)}
            disabled={total === 0 || deleting}
          >
            {t("feedbackPage.deleteAll")}
          </Button>
        </Stack>

        {feedback.isLoading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress size={32} />
          </Box>
        ) : feedback.isError ? (
          <Typography color="error" sx={{ py: 2 }}>
            {t("feedbackPage.loadFailed")}
          </Typography>
        ) : (
          <Box>
            <SettingsPageTabs
              value={activeTab}
              onChange={setActiveTab}
              variant="section"
              tabs={tabs}
            />
            <FeedbackList
              answered={activeTab === "answered"}
              entries={activeTab === "answered" ? answered : unanswered}
            />
          </Box>
        )}
      </Stack>

      <DialogWrapper
        fullWidth
        open={confirmDelete}
        title={t("feedbackPage.deleteAllTitle")}
        onClose={() => {
          if (!deleting) setConfirmDelete(false);
        }}
        actions={
          <>
            <Button
              variant="text"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="contained"
              color="error"
              onClick={handleDeleteAll}
              disabled={deleting}
              startIcon={
                deleting ? (
                  <CircularProgress color="inherit" size={18} />
                ) : (
                  <DeleteSweepIcon />
                )
              }
            >
              {t("feedbackPage.deleteAll")}
            </Button>
          </>
        }
      >
        <Alert severity="warning">
          {t("feedbackPage.deleteAllConfirm", { count: total })}
        </Alert>
      </DialogWrapper>
    </Page>
  );
}
