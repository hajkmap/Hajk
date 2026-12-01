import InfoClickRenderer from "./render-infoclick";
import PrintRenderer from "./render-print";
import AnchorRenderer from "./render-anchor";
import SketchRenderer from "./render-sketch";
import MeasurerRenderer from "./render-measurer";
import StreetViewRenderer from "./render-streetview";
import SearchRenderer from "./render-search";
import LayerSwitcherRenderer from "./render-layerswitcher";
import DocumentHandlerRenderer from "./render-documenthandler";
import LocationRenderer from "./render-location";
import BookmarksRenderer from "./render-bookmarks";
import RoutingRenderer from "./render-routing";
import InformationRenderer from "./render-information";
import PresetRenderer from "./render-preset";
import CoordinatesRenderer from "./render-coordinates";
import BufferRenderer from "./render-buffer";
import FmeServerRenderer from "./render-fmeserver";
import ExternalLinksRenderer from "./render-externallinks";
import CommandPaletteRenderer from "./render-commandpalette";
import FeedbackRenderer from "./render-feedback";
import FloodSimulatorRenderer from "./render-floodsimulator";
import AttributeEditorRenderer from "./render-attributeeditor";
import DummyRenderer from "./render-dummy";
import LayerComparerRenderer from "./render-layercomparer";
import EditRenderer from "./render-edit";
import TimeSliderRenderer from "./render-timeslider";
import CollectorRenderer from "./render-collector";
import ToolNameField from "./tool-name-field";
import React from "react";
import { Control, FieldValues, UseFormSetValue } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormPanel from "../../../components/form-components/form-panel";
import FormFieldGrid from "../../../components/form-components/form-field-grid";
import { Tool } from "../../../api/tools";

/** These renderers show the name field in their own information panel. */
const TYPES_WITH_INFORMATION_PANEL = new Set([
  "coordinates",
  "documenthandler",
  "externalLinks",
  "fmeserver",
  "infoclick",
  "information",
  "layerswitcher",
  "location",
  "measurer",
  "preset",
  "print",
  "sketch",
]);

interface ToolRendererProps {
  tool: Tool;
  control?: Control<FieldValues>;
  setValue?: UseFormSetValue<FieldValues>;
  /** The renderer's own tab, kept by the tool page so undo can show it. */
  section?: string;
  onSectionChange?: (section: string) => void;
}

const toolRenderers: Record<string, React.ComponentType<ToolRendererProps>> = {
  print: PrintRenderer as React.ComponentType<ToolRendererProps>,
  infoclick: InfoClickRenderer as React.ComponentType<ToolRendererProps>,
  anchor: AnchorRenderer as React.ComponentType<ToolRendererProps>,
  sketch: SketchRenderer as React.ComponentType<ToolRendererProps>,
  measurer: MeasurerRenderer as React.ComponentType<ToolRendererProps>,
  streetview: StreetViewRenderer as React.ComponentType<ToolRendererProps>,
  search: SearchRenderer as React.ComponentType<ToolRendererProps>,
  layerswitcher:
    LayerSwitcherRenderer as React.ComponentType<ToolRendererProps>,
  documenthandler:
    DocumentHandlerRenderer as React.ComponentType<ToolRendererProps>,
  location: LocationRenderer as React.ComponentType<ToolRendererProps>,
  bookmarks: BookmarksRenderer as React.ComponentType<ToolRendererProps>,
  routing: RoutingRenderer as React.ComponentType<ToolRendererProps>,
  information: InformationRenderer as React.ComponentType<ToolRendererProps>,
  preset: PresetRenderer as React.ComponentType<ToolRendererProps>,
  coordinates: CoordinatesRenderer as React.ComponentType<ToolRendererProps>,
  buffer: BufferRenderer as React.ComponentType<ToolRendererProps>,
  fmeserver: FmeServerRenderer as React.ComponentType<ToolRendererProps>,
  externalLinks:
    ExternalLinksRenderer as React.ComponentType<ToolRendererProps>,
  commandpalette:
    CommandPaletteRenderer as React.ComponentType<ToolRendererProps>,
  feedback: FeedbackRenderer as React.ComponentType<ToolRendererProps>,
  floodsimulator:
    FloodSimulatorRenderer as React.ComponentType<ToolRendererProps>,
  attributeeditor:
    AttributeEditorRenderer as React.ComponentType<ToolRendererProps>,
  dummy: DummyRenderer as React.ComponentType<ToolRendererProps>,
  layercomparer:
    LayerComparerRenderer as React.ComponentType<ToolRendererProps>,
  edit: EditRenderer as React.ComponentType<ToolRendererProps>,
  timeslider: TimeSliderRenderer as React.ComponentType<ToolRendererProps>,
  collector: CollectorRenderer as React.ComponentType<ToolRendererProps>,
};

interface RenderToolProps {
  tool: Tool;
  control: Control<FieldValues>;
  setValue: UseFormSetValue<FieldValues>;
  section: string | undefined;
  onSectionChange: (section: string) => void;
}

export default function RenderTool({
  tool,
  control,
  setValue,
  section,
  onSectionChange,
}: RenderToolProps) {
  const { t } = useTranslation();
  const Renderer = toolRenderers[tool?.type];

  if (!Renderer) {
    return <div> Not rendering from render function: {tool?.type}</div>;
  }

  return (
    <>
      {TYPES_WITH_INFORMATION_PANEL.has(tool.type) ? null : (
        <FormPanel title={t("common.information")}>
          <FormFieldGrid>
            <ToolNameField control={control} />
          </FormFieldGrid>
        </FormPanel>
      )}
      <Renderer
        tool={tool}
        control={control}
        setValue={setValue}
        section={section}
        onSectionChange={onSectionChange}
      />
    </>
  );
}
