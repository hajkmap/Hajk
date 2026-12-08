import { Box, Checkbox, IconButton, Tooltip, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import StyledDataGrid from "../../../components/data-grid";
import {
  useSetFeedbackAnswered,
  type FeedbackEntry,
} from "../../../api/feedback";

const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString("sv-SE") : "";

const isHttpUrl = (url: string | null): url is string =>
  typeof url === "string" && /^https?:\/\//i.test(url);

interface FeedbackListProps {
  entries: FeedbackEntry[];
  /** True on the answered tab, which also shows when and by whom */
  answered: boolean;
}

export default function FeedbackList({ entries, answered }: FeedbackListProps) {
  const { t } = useTranslation();
  const { palette } = useTheme();
  const {
    mutate: setAnswered,
    isPending,
    variables,
  } = useSetFeedbackAnswered();

  const toggle = (entry: FeedbackEntry) =>
    setAnswered(
      { id: entry.id, answered: !entry.answered },
      {
        onError: () =>
          toast.error(t("feedbackPage.updateFailed"), {
            position: "bottom-left",
            theme: palette.mode,
            hideProgressBar: true,
          }),
      },
    );

  if (entries.length === 0) {
    return (
      <Box sx={{ py: 6, px: 2, textAlign: "center", color: "text.secondary" }}>
        <Typography variant="body1">
          {answered
            ? t("feedbackPage.emptyAnswered")
            : t("feedbackPage.emptyUnanswered")}
        </Typography>
      </Box>
    );
  }

  const toggleLabel = answered
    ? t("feedbackPage.markUnanswered")
    : t("feedbackPage.markAnswered");

  return (
    <StyledDataGrid<FeedbackEntry>
      storageKey={answered ? "feedback-answered" : "feedback-unanswered"}
      rows={entries}
      getRowId={(row) => row.id}
      getRowHeight={() => "auto"}
      customSx={{
        height: "calc(100vh - 320px)",
        minHeight: 320,
        "& .MuiDataGrid-cell": { py: 1, alignItems: "center", display: "flex" },
      }}
      columns={[
        {
          field: "answered",
          headerName: "",
          width: 60,
          sortable: false,
          filterable: false,
          renderCell: (params) => (
            <Tooltip title={toggleLabel}>
              <span>
                <Checkbox
                  size="small"
                  checked={params.row.answered}
                  disabled={isPending && variables?.id === params.row.id}
                  onClick={(event) => event.stopPropagation()}
                  onChange={() => toggle(params.row)}
                  slotProps={{ input: { "aria-label": toggleLabel } }}
                />
              </span>
            </Tooltip>
          ),
        },
        {
          field: "timestamp",
          headerName: t("feedbackPage.sent"),
          width: 170,
          valueFormatter: formatDate,
        },
        {
          field: "map",
          headerName: t("common.map"),
          width: 150,
        },
        {
          field: "message",
          headerName: t("feedbackPage.message"),
          flex: 1,
          minWidth: 260,
          renderCell: (params) => (
            // Plain text only: the message is user input
            <Typography
              variant="body2"
              sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            >
              {params.row.message}
            </Typography>
          ),
        },
        {
          field: "link",
          headerName: t("feedbackPage.link"),
          width: 70,
          sortable: false,
          filterable: false,
          valueGetter: (_value, row) => row.context.anchorUrl,
          renderCell: (params) =>
            isHttpUrl(params.row.context.anchorUrl) ? (
              <Tooltip title={t("feedbackPage.openMap")}>
                <IconButton
                  size="small"
                  href={params.row.context.anchorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(event) => event.stopPropagation()}
                >
                  <OpenInNewIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : null,
        },
        {
          field: "user",
          headerName: t("feedbackPage.user"),
          width: 150,
        },
        ...(answered
          ? [
              {
                field: "answeredAt",
                headerName: t("feedbackPage.answeredAt"),
                width: 190,
                renderCell: (params: { row: FeedbackEntry }) => (
                  <Box>
                    <Typography variant="body2">
                      {formatDate(params.row.answeredAt)}
                    </Typography>
                    {params.row.answeredBy && (
                      <Typography variant="caption" color="text.secondary">
                        {params.row.answeredBy}
                      </Typography>
                    )}
                  </Box>
                ),
              },
            ]
          : []),
      ]}
    />
  );
}
