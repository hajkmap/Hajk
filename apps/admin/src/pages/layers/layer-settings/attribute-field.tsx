import { Controller, type Control, type FieldValues } from "react-hook-form";
import AttributeMultiSelect from "../feature-info/attribute-multi-select";

interface AttributeFieldProps {
  name: string;
  control: Control<FieldValues>;
  labelKey: string;
  helpKey: string;
  serviceUrl: string;
  typeNames: string[];
}

export default function AttributeField({
  name,
  control,
  labelKey,
  helpKey,
  serviceUrl,
  typeNames,
}: AttributeFieldProps) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <AttributeMultiSelect
          labelKey={labelKey}
          helpKey={helpKey}
          serviceUrl={serviceUrl}
          typeNames={typeNames}
          value={typeof field.value === "string" ? field.value : ""}
          onChange={field.onChange}
        />
      )}
    />
  );
}
