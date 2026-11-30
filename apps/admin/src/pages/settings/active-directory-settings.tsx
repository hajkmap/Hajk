import { Alert, Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import {
  useActiveDirectoryStatus,
  useFlushActiveDirectoryCache,
} from "../../api/active-directory";

/**
 * The backend keeps each user's AD groups once read from AD. Flushing makes
 * it read them again, e.g. after someone's membership changed. Shown also
 * while the lookup is off, disabled and saying how to turn it on.
 */
export default function ActiveDirectorySettings() {
  const { t } = useTranslation();
  const { data: status } = useActiveDirectoryStatus();
  const { mutate: flush, isPending } = useFlushActiveDirectoryCache();
  const lookupOff = status?.lookupActive === false;

  const handleFlush = () =>
    flush(undefined, {
      onSuccess: ({ flushed }) =>
        flushed
          ? toast.success(t("settings.activeDirectory.flushed"))
          : toast.info(t("availability.adLookupInactive")),
      onError: () => toast.error(t("settings.activeDirectory.flushFailed")),
    });

  return (
    <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
      <Typography variant="body2" color="text.secondary">
        {t("settings.activeDirectory.cacheHelp")}
      </Typography>
      {lookupOff ? (
        <Alert severity="info">{t("availability.adLookupInactive")}</Alert>
      ) : null}
      <Button
        variant="outlined"
        onClick={handleFlush}
        disabled={status?.lookupActive !== true || isPending}
      >
        {t("settings.activeDirectory.flush")}
      </Button>
    </Stack>
  );
}
