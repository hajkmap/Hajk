import React, { useRef, useMemo } from "react";
import { useState, useCallback } from "react";
import BaseWindowPlugin from "../BaseWindowPlugin";

import MeasurerView from "./MeasurerView";
import Observer from "react-event-observer";

import { MeasurerIcon } from "./MeasurerIcons";

import { DEFAULT_MEASUREMENT_SETTINGS, STORAGE_KEY } from "./constants";
import DrawModel from "../../models/DrawModel";
import LocalStorageHelper from "../../utils/LocalStorageHelper";
import useCookieStatus from "../../hooks/useCookieStatus";
import { Circle, Fill, RegularShape, Stroke, Style } from "ol/style";
import HelpIcon from "@mui/icons-material/HelpOutlineOutlined";
import AngleSnapping from "./AngleSnapping";
import Segment from "./Segment";

function Measurer(props) {
  const { map, app } = props;
  const [state] = React.useState({});
  const currentHoverFeature = useRef(null);
  const [segmentsEnabled, setSegmentsEnabled] = useState(false);
  const [localObserver] = React.useState(Observer());
  const [drawType, setDrawType] = useState("LineString"); // default to LineString as previous Measure tool
  const [pluginShown, setPluginShown] = React.useState(
    props.options.visibleAtStart ?? false
  );

  // We're gonna need to keep track of if we're allowed to save stuff in LS.
  const { functionalCookiesOk } = useCookieStatus(props.app.globalObserver);

  // Returns the measurement-settings from LS if they exist and can be read
  // (i.e. if functional cookies are accepted), otherwise the defaults.
  const getMeasurementSettings = () => {
    if (!functionalCookiesOk) {
      return DEFAULT_MEASUREMENT_SETTINGS;
    }
    const saved = LocalStorageHelper.get(STORAGE_KEY);
    return saved.measurementSettings || DEFAULT_MEASUREMENT_SETTINGS;
  };

  // We need to keep track of the measurement-settings so that the view can
  // change them (and the draw-model stays in sync via the effect below).
  const [measurementSettings, setMeasurementSettings] = React.useState(() => {
    return getMeasurementSettings();
  });

  const [drawModel] = React.useState(
    () =>
      new DrawModel({
        layerName: "pluginMeasure",
        layerCaption: "Measure layer",
        map: map,
        observer: localObserver,
        observerPrefix: "measure",
        measurementSettings: measurementSettings,
        customGetDrawImageStyle: () => {
          return new RegularShape({
            fill: new Fill({
              color: "rgba(255,255,255,1.0)",
            }),
            stroke: new Stroke({
              color: "#000000",
              width: 1,
            }),
            points: 4,
            radius: 10,
            radius2: 0,
            angle: 0,
          });
        },
        drawStyleSettings: {
          fillColor: "rgba(255, 255, 255, 0.3)",
          // we use dashes while drawing and then make the lines solid in handleDrawEnd
          lineDash: [10, 10],
        },
      })
  );

  const angleSnapping = useMemo(() => {
    return new AngleSnapping(drawModel, map);
  }, [drawModel, map]);

  const segments = useMemo(() => {
    return new Segment(drawModel, map);
  }, [drawModel, map]);

  // Load (or reset) the measurement-settings when the cookie-status changes,
  // since the LS can't be read until functional cookies have been accepted.
  React.useEffect(() => {
    // Must be read here and not inside the updater: the persist-effect below
    // runs in the same commit and would otherwise overwrite LS before the read.
    const settings = getMeasurementSettings();
    setMeasurementSettings((prev) => {
      return JSON.stringify(settings) === JSON.stringify(prev)
        ? prev
        : settings;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [functionalCookiesOk]);

  // An effect making sure to update the measurement-settings in the draw-model
  // (and in LS if that's OK) when they are changed.
  React.useEffect(() => {
    if (functionalCookiesOk) {
      LocalStorageHelper.set(STORAGE_KEY, {
        ...LocalStorageHelper.get(STORAGE_KEY),
        measurementSettings: measurementSettings,
      });
    }
    drawModel.setMeasurementSettings(measurementSettings);
  }, [functionalCookiesOk, drawModel, measurementSettings]);

  const onUpdateSettings = (partial) => {
    setMeasurementSettings({
      ...DEFAULT_MEASUREMENT_SETTINGS,
      ...measurementSettings,
      ...partial,
    });
  };

  angleSnapping.setActive(true);
  segments.setEnabled(segmentsEnabled);

  const handleDrawStart = useCallback(
    (e) => {
      // Forward drawstart event etc. to angle snapper.
      angleSnapping.handleDrawStartEvent(e, map, drawModel);
      // And forward events to segments
      segments.handleDrawStartEvent(e, map, drawModel);
    },
    [angleSnapping, segments, map, drawModel]
  );

  const handleAddFeature = useCallback(
    (e) => {
      // This is used to clean up measurements that results in 0 (zero).
      // We should not allow measurements with zero.
      // The old Measure tool does not address this issue.

      if (!e.feature) {
        return;
      }
      const feature = e.feature;
      const geom = feature.getGeometry();
      const type = geom.getType();

      let remove = false;

      if (type === "LineString") {
        remove = geom.getLength() === 0;
      } else if (type === "Polygon") {
        remove = geom.getArea() === 0;
      }

      if (remove) {
        drawModel.removeFeature(feature);
        return;
      }

      // If the measurer creates a LineString or a polygon give it an ID so we can
      // check in the drawmodel later if it's being removed, and remove the segment points aswell
      if (type === "LineString" || type === "Polygon") {
        const addedFeatureId = Math.random().toString(36).substring(2, 15);
        feature.set("MEASUREMENT_ID", addedFeatureId);
        // Indicate that this feature is a parent to the measurement points
        feature.set("MEASUREMENT_PARENT", true);
        // Update the Segment instance tracker of this id
        segments.setLastPlacedFeatureId(addedFeatureId);
      }
    },
    [drawModel, segments]
  );

  const handleDrawEnd = useCallback(
    (e) => {
      angleSnapping.handleDrawEndEvent();
      if (!e.feature) return;
      const feature = e.feature;
      const type = feature.getGeometry().getType();

      feature.set("USER_MEASUREMENT", true);
      let style = feature.getStyle();

      if (!style) return;

      if (type === "Point") {
        style = new Style({
          image: new Circle({
            radius: 6,
            stroke: new Stroke({
              color: "#000000",
              width: 1,
              lineDash: null,
            }),
            fill: new Fill({
              color: "rgba(255,255,255,0.05)",
            }),
          }),
        });
      } else {
        let stroke = style.getStroke();
        // remove the line dash, we only want that while measuring.
        stroke.setLineDash(null);
        style.setStroke(stroke);
      }

      feature.setStyle(style);
      segments.handleDrawEndEvent(e, map, drawModel);
    },
    [drawModel, map, angleSnapping, segments]
  );

  const handleDrawAbort = useCallback(() => {
    angleSnapping.handleDrawEndEvent();
    segments.handleDrawAbortEvent();
  }, [angleSnapping, segments]);

  const startInteractionWithDrawType = useCallback(
    (type) => {
      setDrawType(type);
      drawModel.toggleDrawInteraction(type, {
        handleDrawEnd: handleDrawEnd,
        handleDrawStart: handleDrawStart,
        handleDrawAbort: handleDrawAbort,
        handleAddFeature: handleAddFeature,
        drawStyleSettings: { strokeStyle: { dash: null } },
      });
    },
    [
      drawModel,
      handleAddFeature,
      handleDrawAbort,
      handleDrawEnd,
      handleDrawStart,
    ]
  );

  const handleDrawTypeChange = (e, value) => {
    if (value) {
      // Only update if we get a new value
      // We always want one selection
      startInteractionWithDrawType(value);
    }
  };

  const restoreHoveredFeature = () => {
    if (currentHoverFeature.current) {
      // Restore previous hovered feature style
      let style = currentHoverFeature.current.getStyle();
      let stroke = style.getStroke();
      if (stroke) {
        stroke.setColor("#000000");
        stroke.setWidth(1);
        style.setStroke(stroke);
      }
      let imageStroke = style.getImage()?.getStroke();
      if (imageStroke) {
        // handle Point feature
        imageStroke.setWidth(1);
        imageStroke.setColor("#000000");
        style.getImage().setStroke(imageStroke);
      }
      currentHoverFeature.current.setStyle(style);
      currentHoverFeature.current = null;
    }
  };

  // Handle hover effect for DrawType Delete.
  // We'll set the currently hovered features line to red to make selection visible.
  // Otherwise you would need to guess what will be deleted.
  const handlePointerMove = useCallback(
    (e) => {
      if (!pluginShown) {
        return;
      }

      restoreHoveredFeature();

      if (drawType !== "Delete") {
        return;
      }

      map.forEachFeatureAtPixel(e.pixel, function (f) {
        if (
          f.get("USER_DRAWN") === true &&
          f.get("USER_MEASUREMENT") === true
        ) {
          // Make feature stroke-color red to better visualize what will be deleted.
          let style = f.getStyle();
          let stroke = style.getStroke();
          if (stroke) {
            stroke.setColor("#ff0000");
            stroke.setWidth(2);
            style.setStroke(stroke);
          }

          let imageStroke = style.getImage()?.getStroke();
          if (imageStroke) {
            // handle Point feature
            imageStroke.setWidth(2);
            imageStroke.setColor("#ff0000");
            style.getImage().setStroke(imageStroke);
          }

          f.setStyle(style);
          currentHoverFeature.current = f;
          return true;
        }
      });
    },
    [drawType, currentHoverFeature, pluginShown, map]
  );

  // "Välj på kartan" adds a copy without going through drawend. Finish it the
  // same way a completed draw is finished so delete-hover can turn the stroke red.
  React.useEffect(() => {
    const finishSelectedMeasurement = (feature) => {
      if (!feature || feature.get("USER_MEASUREMENT") === true) {
        return;
      }
      handleDrawEnd({ feature });
      handleAddFeature({ feature });
    };
    localObserver.subscribe(
      "measure.drawModel.select.added",
      finishSelectedMeasurement
    );
    return () => {
      localObserver.unsubscribe(
        "measure.drawModel.select.added",
        finishSelectedMeasurement
      );
    };
  }, [localObserver, handleDrawEnd, handleAddFeature]);

  React.useEffect(() => {
    map.on("pointermove", handlePointerMove);

    return () => {
      map.un("pointermove", handlePointerMove);
    };
  }, [map, handlePointerMove, drawModel]);

  React.useEffect(() => {
    if (!pluginShown) {
      drawModel.toggleDrawInteraction("");
      return;
    }

    startInteractionWithDrawType(drawType);
  }, [pluginShown, drawType, drawModel, startInteractionWithDrawType]);

  const onWindowHide = () => {
    restoreHoveredFeature();
    angleSnapping.handleDrawEndEvent();
    angleSnapping.setActive(false);
    angleSnapping.clearSnapGuides();
    setPluginShown(false);
  };

  const onWindowShow = () => {
    angleSnapping.setActive(true);
    setPluginShown(true);
  };

  const customHeaderButtons = [
    {
      icon: <HelpIcon />,
      description: "Hjälp",
      onClickCallback: () => {
        localObserver.publish("show-help");
      },
    },
  ];

  const toggleSegmentsEnabled = (enabled) => {
    setSegmentsEnabled(enabled);
  };

  return (
    <BaseWindowPlugin
      {...props}
      type="Measurer"
      custom={{
        icon: <MeasurerIcon />,
        title: state.title || "Mät",
        description: "Mät längder och ytor",
        height: "dynamic",
        width: 500,
        customPanelHeaderButtons: customHeaderButtons,

        onWindowHide: onWindowHide,
        onWindowShow: onWindowShow,
      }}
    >
      <MeasurerView
        app={app}
        localObserver={localObserver}
        drawType={drawType}
        drawModel={drawModel}
        segmentsEnabled={segmentsEnabled}
        toggleSegmentsEnabled={(enabled) => toggleSegmentsEnabled(enabled)}
        measurementSettings={measurementSettings}
        onUpdateMeasurementSettings={onUpdateSettings}
        handleDrawTypeChange={handleDrawTypeChange}
      />
    </BaseWindowPlugin>
  );
}

export default Measurer;
