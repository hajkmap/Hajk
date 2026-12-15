import { useState, useEffect } from "react";
import { useSnackbar } from "notistack";

import LayerItemOptions from "./LayerItemOptions";
import VectorFilter from "./VectorFilter";
import CQLFilter from "./CQLFilter";
import { useLayerSwitcherDispatch } from "../LayerSwitcherProvider";

import { Button, Box, Divider, Slider, Typography, Stack } from "@mui/material";

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import FormatListBulletedOutlinedIcon from "@mui/icons-material/FormatListBulletedOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import StarOutlineOutlinedIcon from "@mui/icons-material/StarOutlineOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import LayerItemInfo from "./LayerItemInfo";
import LegendImage from "./LegendImage";
import HajkToolTip from "components/HajkToolTip";
import LsIconButton from "./LsIconButton";
import { functionalOk } from "../../../models/Cookie";

function LayerItemDetails({
  display,
  layerItemDetails,
  chapters,
  app,
  showOpacitySlider,
  showQuickAccess,
}) {
  const { enqueueSnackbar } = useSnackbar();

  const layerSwitcherConfig = app.config.mapConfig.tools.find(
    (tool) => tool.type === "layerswitcher"
  );
  const showLegendByDefault =
    layerSwitcherConfig?.options?.showLegendByDefault ?? false;
  // State that toggles legend collapse — defaults to true if admin has enabled showLegendByDefault
  const [legendIsActive, setLegendIsActive] = useState(showLegendByDefault);
  // Keep the layer opacity in state
  const [opacity, setOpacity] = useState(0);
  // Keep the layer quickAccess property in state
  const [quickAccess, setQuickAccess] = useState(false);

  // Reset the state each time a new layer is shown. Done while rendering, not in an
  // effect, see https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [shownLayerItemDetails, setShownLayerItemDetails] = useState(null);
  if (layerItemDetails !== shownLayerItemDetails) {
    setShownLayerItemDetails(layerItemDetails);
    setLegendIsActive(showLegendByDefault);
    // Not applicable for fakeMapLayers
    const layer = layerItemDetails?.layer;
    if (layer && !layer.isFakeMapLayer) {
      setOpacity(layer.get("opacity"));
      setQuickAccess(layer.get("quickAccess"));
    }
  }

  // Because of a warning in dev console, we need special handling of tooltip for backbutton.
  // When a user clicks back, the tooltip of the button needs to be closed before this view hides.
  // TODO: Needs a better way to handle this
  const [tooltipOpen, setTooltipOpen] = useState(false);

  const layerSwitcherDispatch = useLayerSwitcherDispatch();

  const cqlFilterVisible =
    layerSwitcherConfig?.options.cqlFilterVisible || false;
  const cqlFilterDownloadVisible =
    layerSwitcherConfig?.options.cqlFilterDownloadVisible || false;
  const subLayerIndex =
    layerItemDetails?.subLayerIndex === undefined
      ? null
      : layerItemDetails?.subLayerIndex;
  const showOpacity = subLayerIndex !== null ? false : true;

  const layerInfo = layerItemDetails?.layer?.get("layerInfo");

  // Only show legend for actual OL layers.
  // This check is probably not needed but LayerItemDetails can be passed
  // several different things and we don't want to crash in any case.
  // Proper typing of the props would remove the need for this check.
  const showLegend = layerItemDetails?.layer?.get("layerType");

  const legendInfo = layerInfo?.legend;
  // A sublayer's own legend (if any) wins over the layer's legend when we show
  // details for that sublayer.
  const subLayerName = layerItemDetails?.layer?.subLayers?.[subLayerIndex];
  const subLayerInfo = layerItemDetails?.layer?.layersInfo?.[subLayerName];
  // A legendIcon only replaces the legend in the compact sublayer row (SubLayerItem).
  // The details view always shows the full legend image.
  // Only for WMS: an ArcGIS sublayer legend is Admin's raw string (several data URLs,
  // see splitLegend), not an image URL. ArcGIS uses the already split layerInfo.legend.
  const isArcGIS = layerItemDetails?.layer?.get("arcgis") === true;
  const subLayerLegend = isArcGIS ? undefined : subLayerInfo?.legend;
  // Keep only unique urls for the whole layer, the same way LayerItem does (see #1644).
  const legendUrl =
    showLegend && subLayerIndex === null
      ? (Array.isArray(legendInfo) ? legendInfo : [])
          .map((l) => l?.url)
          .filter((url, index, self) => url && self.indexOf(url) === index)
      : // For WMS, mapLayersInfo() always fills subLayerLegend (own legend, else the
        // layer's, else automatic). The fallback is only for ArcGIS and configs
        // without layersInfo, so change WMS precedence in mapLayersInfo(), not here.
        subLayerLegend ||
        (Array.isArray(legendInfo) && legendInfo[subLayerIndex]?.url);

  // Handle opacity slider changes
  const handleOpacitySliderChange = (_, newValue) => {
    const { layer } = layerItemDetails;
    const layerControl = app.layerControl;
    // Route via LayerControlModel; unnamed (system) layers aren't indexed there.
    if (layerControl?.getLayer(layer.get("name")) === layer) {
      layerControl.setOpacity(layer.get("name"), newValue);
    } else {
      layer.setOpacity(newValue);
    }
  };

  // Callback for change:opacity listeners
  const setOpacityCallback = (e) => {
    setOpacity(e.target.get("opacity"));
  };

  // Setup listeners when component is mounted
  useEffect(() => {
    // Register a listener: when layer's opacity changes make sure
    // to update opacity state. Not applicable for fakeMapLayers
    if (layerItemDetails?.layer && !layerItemDetails.layer.isFakeMapLayer) {
      layerItemDetails.layer.on("change:opacity", setOpacityCallback);
    }
    return function () {
      layerItemDetails?.layer?.un("change:opacity", setOpacityCallback);
    };
  }, [layerItemDetails]);

  // Format slider label
  const valueLabelFormat = (value) => {
    return `${Math.trunc(value * 100)} %`;
  };

  // Handles click on back button in header
  const handleBackButtonClick = () => {
    setTooltipOpen(false);
    setLegendIsActive(false);
    setTimeout(() => {
      app.globalObserver.publish("setLayerDetails", null);
    }, 100);
  };

  // Handles backbutton tooltip close event
  const handleClose = () => {
    setTooltipOpen(false);
  };

  // Handles backbutton tooltip open event
  const handleOpen = () => {
    setTooltipOpen(true);
  };

  // Checks if layer is enabled for options
  const hasListItemOptions = () => {
    return (
      layerItemDetails?.layer?.get("layerType") !== "system" &&
      layerItemDetails?.layer?.isFakeMapLayer !== true
    );
  };

  // Check that layer is elligible for quickAccess option
  const isQuickAccessEnabled = () => {
    return (
      layerItemDetails?.layer?.get("layerType") !== "base" &&
      layerItemDetails?.layer?.get("layerType") !== "system" && // Exclude system layers
      subLayerIndex === null &&
      showQuickAccess
    );
  };

  // Add a check for CQL filter visibility and exclude system and background layers
  const isCqlFilterEnabled = () => {
    return (
      cqlFilterVisible &&
      // Exclude system layers
      layerItemDetails?.layer?.get("layerType") !== "system" &&
      // Exclude background layers
      layerItemDetails?.layer?.get("layerType") !== "base"
    );
  };

  const hasSettings = () => {
    return (showOpacitySlider !== false && showOpacity) || isCqlFilterEnabled();
  };

  // Handle quickacces action
  const handleQuickAccess = () => {
    if (!functionalOk()) {
      enqueueSnackbar(
        "Du har inte tillåtit funktionella kakor. För att använda snabbåtkomst så måste du tillåta funktionella kakor.",
        {
          variant: "warning",
          anchorOrigin: { vertical: "bottom", horizontal: "center" },
        }
      );
      return;
    }

    const snackbarMessage = quickAccess
      ? `${renderDetailTitle()} har nu tagits bort från snabbåtkomst.`
      : `${renderDetailTitle()} har nu lagts till i snabbåtkomst.`;
    enqueueSnackbar(snackbarMessage, {
      variant: "success",
      anchorOrigin: { vertical: "bottom", horizontal: "center" },
    });
    setQuickAccess(!quickAccess);

    // Set quicklayer access flag
    const layerId = layerItemDetails?.layer?.get("name");
    layerSwitcherDispatch.setLayerQuickAccess(layerId, !quickAccess);
  };

  // Render title
  const renderDetailTitle = () => {
    if (subLayerIndex !== null) {
      return layerItemDetails.layer.layersInfo[
        layerItemDetails.layer.subLayers[subLayerIndex]
      ].caption;
    } else {
      return layerItemDetails?.layer?.get("caption");
    }
  };

  return (
    <>
      {layerItemDetails && display && (
        <Box
          sx={(theme) => ({
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "#fff",
            position: "relative",
            overflowY: "auto",
            height: "inherit",
            minHeight: "15em",
            maxHeight: "inherit",
            ...theme.applyStyles("dark", {
              backgroundColor: "rgb(18,18,18)",
            }),
          })}
        >
          <Box
            sx={(theme) => ({
              p: 1,
              backgroundColor: theme.palette.grey[100],
              borderBottom: `${theme.spacing(0.2)} solid ${theme.palette.divider}`,
              ...theme.applyStyles("dark", {
                backgroundColor: "#373737",
              }),
            })}
          >
            <Stack
              direction="row"
              sx={{
                alignItems: "center",
              }}
            >
              <HajkToolTip
                open={tooltipOpen}
                onClose={handleClose}
                onOpen={handleOpen}
                title="Tillbaka"
                slotProps={{ transition: { timeout: 0 } }}
              >
                <LsIconButton
                  id="layer-item-details-back-button"
                  onClick={handleBackButtonClick}
                >
                  <ArrowBackIcon />
                </LsIconButton>
              </HajkToolTip>
              <Box sx={{ flexGrow: 1, textAlign: "center" }}>
                <Typography variant="subtitle1">
                  {renderDetailTitle()}
                </Typography>
              </Box>
              {hasListItemOptions() && (
                <LayerItemOptions
                  layer={layerItemDetails.layer}
                  app={app}
                  subLayerIndex={subLayerIndex}
                  enqueueSnackbar={enqueueSnackbar}
                />
              )}
            </Stack>
          </Box>
          <Box
            sx={{
              p: 1,
            }}
          >
            <Stack direction="row" alignItems="center">
              <Box sx={{ flexGrow: 1, ml: 1 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>
                  Info
                </Typography>
              </Box>
              {showLegend && (
                <HajkToolTip
                  title={
                    legendIsActive
                      ? "Dölj teckenförklaring"
                      : "Visa teckenförklaring"
                  }
                >
                  <LsIconButton
                    id="toggle-legend-icon"
                    onClick={() => setLegendIsActive(!legendIsActive)}
                  >
                    <FormatListBulletedOutlinedIcon fontSize="small" />
                  </LsIconButton>
                </HajkToolTip>
              )}
            </Stack>
            <Box
              sx={(theme) => ({
                py: 1,
                ...(hasSettings() && {
                  borderBottom: `${theme.spacing(0.2)} solid ${theme.palette.divider}`,
                }),
              })}
            >
              <Box
                sx={{
                  ml: 1,
                  mr: 1,
                  "& .MuiCollapse-root": {
                    ml: "-1px",
                  },
                }}
              >
                <LayerItemInfo
                  chapters={chapters}
                  app={app}
                  layer={layerItemDetails.layer}
                ></LayerItemInfo>
                <LegendImage
                  src={legendUrl}
                  open={legendIsActive}
                ></LegendImage>
              </Box>
            </Box>
            {hasSettings() && (
              <Stack direction="row" alignItems="center">
                <LsIconButton
                  sx={{ cursor: "default" }}
                  disableFocusRipple
                  disableRipple
                >
                  <SettingsOutlinedIcon />
                </LsIconButton>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="subtitle1">Inställningar</Typography>
                </Box>
              </Stack>
            )}
            {showOpacitySlider !== false && showOpacity ? (
              <Box
                id="layer-details-opacity-slider"
                sx={{
                  px: 2,
                  pr: 3,
                  pb: 2,
                }}
              >
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{
                    alignItems: "center",
                  }}
                >
                  <Typography
                    variant="subtitle2"
                    sx={{ flexGrow: 1, flexBasis: "25%" }}
                  >
                    Opacitet
                  </Typography>
                  <Slider
                    aria-label="Layer opacity"
                    value={opacity}
                    onChange={handleOpacitySliderChange}
                    getAriaValueText={valueLabelFormat}
                    valueLabelFormat={valueLabelFormat}
                    min={0}
                    max={1}
                    step={0.01}
                    valueLabelDisplay="auto"
                  />
                </Stack>
              </Box>
            ) : null}
            {isCqlFilterEnabled() && (
              <Box
                sx={{
                  px: 2,
                  pr: 2,
                  pb: 2,
                }}
              >
                <CQLFilter
                  layer={layerItemDetails.layer}
                  downloadEnabled={cqlFilterDownloadVisible}
                />
              </Box>
            )}
            {layerItemDetails?.layer?.getProperties().filterable && (
              <>
                <Divider />
                <Stack
                  direction="row"
                  sx={{
                    alignItems: "center",
                  }}
                >
                  <LsIconButton
                    sx={{ cursor: "default" }}
                    disableFocusRipple
                    disableRipple
                  >
                    <FilterAltOutlinedIcon />
                  </LsIconButton>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="subtitle1">Filter</Typography>
                  </Box>
                </Stack>
                <Box
                  sx={{
                    px: 2,
                    pr: 2,
                    pb: 2,
                  }}
                >
                  <VectorFilter layer={layerItemDetails.layer} />
                </Box>
              </>
            )}
            {isQuickAccessEnabled() && (
              <Box
                sx={(theme) => ({
                  borderTop: `${theme.spacing(0.2)} solid ${theme.palette.divider}`,
                  p: 2,
                })}
              >
                <Button
                  id="layer-details-quick-access-button"
                  fullWidth
                  variant="outlined"
                  onClick={handleQuickAccess}
                >
                  {!quickAccess ? (
                    <>
                      <StarOutlineOutlinedIcon sx={{ marginRight: 1 }} />
                      Lägg till i snabbåtkomst
                    </>
                  ) : (
                    <>
                      <DeleteOutlinedIcon sx={{ marginRight: 1 }} />
                      Ta bort från snabbåtkomst
                    </>
                  )}
                </Button>
              </Box>
            )}
          </Box>
        </Box>
      )}
    </>
  );
}

export default LayerItemDetails;
