import { useEffect, useState } from "react";
import {
  Button,
  CircularProgress,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import HajkToolTip from "components/HajkToolTip";
import {
  DOWNLOAD_FORMATS,
  buildDownloadUrl,
  fetchHitCount,
} from "./wfsRequests";

const HIT_COUNT_DELAY_MS = 400;

const numberFormat = new Intl.NumberFormat("sv-SE");

function hitCountText(count) {
  if (count === null) return "Antal objekt kunde inte hämtas.";
  if (count === 1) return "1 objekt matchar filtret.";
  return `${numberFormat.format(count)} objekt matchar filtret.`;
}

export default function FilterResultBar({
  layer,
  cql,
  visibleVersion,
  downloadEnabled,
}) {
  const [hits, setHits] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);

  useEffect(() => {
    if (!layer) return undefined;
    let cancelled = false;
    const request = { layer, cql, visibleVersion };
    const timer = setTimeout(() => {
      fetchHitCount(layer, cql).then((count) => {
        if (!cancelled) setHits({ ...request, count });
      });
    }, HIT_COUNT_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [layer, cql, visibleVersion]);

  const loading =
    !hits ||
    hits.layer !== layer ||
    hits.cql !== cql ||
    hits.visibleVersion !== visibleVersion;

  const handleDownload = (format) => {
    setMenuAnchor(null);
    const url = buildDownloadUrl(layer, cql, format.outputFormat);
    if (url) window.open(url, "_blank", "noopener");
  };

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: "center", justifyContent: "space-between" }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        {loading ? (
          <CircularProgress
            size={14}
            sx={(theme) => ({
              color: theme.palette.mode === "dark" ? "#fff" : "#000",
            })}
          />
        ) : null}
        <Typography variant="body2" color="text.secondary" aria-live="polite">
          {loading ? "Räknar objekt..." : hitCountText(hits.count)}
        </Typography>
      </Stack>
      {downloadEnabled ? (
        <>
          <HajkToolTip title="Ladda ner de objekt som matchar filtret">
            <Button
              size="small"
              startIcon={<FileDownloadOutlinedIcon />}
              onClick={(event) => setMenuAnchor(event.currentTarget)}
            >
              Ladda ner
            </Button>
          </HajkToolTip>
          <Menu
            anchorEl={menuAnchor}
            open={Boolean(menuAnchor)}
            onClose={() => setMenuAnchor(null)}
          >
            {DOWNLOAD_FORMATS.map((format) => (
              <MenuItem key={format.id} onClick={() => handleDownload(format)}>
                {format.label}
              </MenuItem>
            ))}
          </Menu>
        </>
      ) : null}
    </Stack>
  );
}
