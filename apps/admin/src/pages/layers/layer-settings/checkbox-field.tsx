import { Checkbox, FormControlLabel } from "@mui/material";
import { Controller, type Control, type FieldValues } from "react-hook-form";
import { useLayerFieldLabels } from "../use-layer-field-labels";

interface CheckboxFieldProps {
  name: string;
  control: Control<FieldValues>;
  labelKey: string;
  helpKey: string;
}

export default function CheckboxField({
  name,
  control,
  labelKey,
  helpKey,
}: CheckboxFieldProps) {
  const { fieldLabel } = useLayerFieldLabels();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <FormControlLabel
          control={
            <Checkbox
              checked={Boolean(field.value as boolean)}
              onChange={(e) => field.onChange(e.target.checked)}
            />
          }
          label={fieldLabel(labelKey, helpKey)}
        />
      )}
    />
  );
}
