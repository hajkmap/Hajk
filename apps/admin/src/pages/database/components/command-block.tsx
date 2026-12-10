import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import { ContentCopy as ContentCopyIcon } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

interface CommandBlockProps {
  title: string;
  description?: string;
  command: string;
}

export default function CommandBlock({
  title,
  description,
  command,
}: CommandBlockProps) {
  const { t } = useTranslation();

  const handleCopy = () => {
    navigator.clipboard
      .writeText(command)
      .then(() => toast.success(t("database.guide.copied")))
      .catch(() => toast.error(t("database.guide.copyError")));
  };

  return (
    <Box>
      <Typography variant="subtitle2">{title}</Typography>
      {description && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mb: 0.5 }}
        >
          {description}
        </Typography>
      )}
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-start",
          gap: 1,
          p: 1.5,
          borderRadius: 1,
          bgcolor: "action.hover",
        }}
      >
        <Typography
          component="code"
          variant="body2"
          sx={{
            flexGrow: 1,
            fontFamily: "monospace",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
          }}
        >
          {command}
        </Typography>
        <Tooltip title={t("database.guide.copy")}>
          <IconButton size="small" onClick={handleCopy}>
            <ContentCopyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}
