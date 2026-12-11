import { Control, Controller, FieldValues, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormAccordion from "../../../components/form-components/form-accordion";
import FormFieldGrid from "../../../components/form-components/form-field-grid";
import { Tool } from "../../../api/tools";
import ToolLayersPicker from "../components/tool-layers-picker";
import { toolLayersOf } from "./tool-option-parsers";
import { editDefaults } from "./tool-option-defaults";
import {
  CheckboxOption,
  GroupsOption,
  InstructionOption,
} from "./tool-option-fields";

interface EditRendererProps {
  tool: Tool;
  control?: Control<FieldValues>;
}

/** The client builds the WFS sources from these services. Placement is per map. */
export default function EditRenderer({
  tool,
  control: parentControl,
}: EditRendererProps) {
  const { t } = useTranslation();
  const { control: localControl } = useForm<FieldValues>({
    defaultValues: {
      type: tool?.type ?? "edit",
      options: { ...editDefaults, ...tool?.options },
    },
  });
  const control = parentControl ?? localControl;

  return (
    <>
      <FormAccordion title={t("tools.generalSettings")} defaultExpanded>
        <FormFieldGrid>
          <CheckboxOption
            control={control}
            name="options.visibleAtStart"
            labelKey="tools.visibleAtStart"
          />
          <InstructionOption control={control} />
          <GroupsOption control={control} />
        </FormFieldGrid>
      </FormAccordion>
      <FormAccordion title={t("tools.edit.services")} defaultExpanded>
        <Controller
          name="options.activeServices"
          control={control}
          render={({ field }) => (
            <ToolLayersPicker
              layerKind="editing"
              value={toolLayersOf(field.value)}
              onChange={field.onChange}
              hint={t("tools.edit.servicesHint")}
              emptyText={t("tools.edit.noServices")}
              loadFailedText={t("tools.edit.layersLoadFailed")}
            />
          )}
        />
      </FormAccordion>
    </>
  );
}
