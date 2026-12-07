import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import { useTranslation } from "react-i18next";

/** The GetLegendGraphic request the map client makes when no legend is set. */
export function automaticLegendUrl(
  serviceUrl: string,
  layer: string,
  style: string,
) {
  const glue = serviceUrl.includes("?") ? "&" : "?";
  return `${serviceUrl}${glue}SERVICE=WMS&REQUEST=GetLegendGraphic&VERSION=1.0.0&FORMAT=image/png&LAYER=${encodeURIComponent(layer)}&STYLE=${encodeURIComponent(style)}`;
}

export type LegendSource = "icon" | "custom" | "layer" | "automatic";

const LEGEND_PREVIEW_CAPTION: Record<LegendSource, string> = {
  icon: "layers.legendPreviewIcon",
  custom: "layers.legendPreviewCustom",
  layer: "layers.legendPreviewLayer",
  automatic: "layers.legendPreviewAutomatic",
};

export default function LegendPreview({
  src,
  source,
}: {
  src: string;
  source: LegendSource;
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<"loading" | "ok" | "failed">("loading");

  useEffect(() => {
    setStatus("loading");
  }, [src]);

  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p">
        {t(LEGEND_PREVIEW_CAPTION[source])}
      </Typography>
      <Box
        sx={{
          mt: 0.5,
          p: 1,
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          display: "inline-block",
          minWidth: 120,
          maxWidth: "100%",
          maxHeight: 240,
          overflow: "auto",
          bgcolor: "#fff",
        }}
      >
        {status === "failed" ? (
          <Box
            sx={{
              display: "flex",
              alignItems: "flex-start",
              gap: 1,
              maxWidth: 240,
              color: "warning.dark",
            }}
          >
            <WarningAmberOutlinedIcon fontSize="small" sx={{ mt: "1px" }} />
            <Typography variant="body2">
              {t(
                source === "automatic"
                  ? "layers.legendPreviewAutomaticFailed"
                  : "layers.legendPreviewFailed",
              )}
            </Typography>
          </Box>
        ) : (
          <img
            src={src}
            alt={t("layers.legend")}
            style={{
              display: status === "ok" ? "block" : "none",
              maxWidth: "100%",
            }}
            onLoad={() => setStatus("ok")}
            onError={() => setStatus("failed")}
          />
        )}
      </Box>
    </Box>
  );
}
