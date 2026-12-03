import { useId } from "react";
import {
  Autocomplete,
  Checkbox,
  createFilterOptions,
  TextField,
} from "@mui/material";
import { useQueries } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { fetchDescribeFeatureType } from "../../../api/services/describe-feature-type";
import { FieldLabelAbove } from "../../../components/form-components/field-label-with-help";
import { isGeometryAttribute } from "./sample-data";

interface AttributeMultiSelectProps {
  labelKey: string;
  helpKey: string;
  serviceUrl: string;
  typeNames: string[];
  value: string;
  onChange: (value: string) => void;
}

const splitList = (value: string) =>
  value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

const filterAttributes = createFilterOptions<string>();

/**
 * Picks one or more of the layer's attributes. The stored value stays a
 * comma-separated list, which is what the map client reads. A name can also be
 * typed, since the attribute list needs WFS and the map does not.
 */
export default function AttributeMultiSelect({
  labelKey,
  helpKey,
  serviceUrl,
  typeNames,
  value,
  onChange,
}: AttributeMultiSelectProps) {
  const { t } = useTranslation();
  const id = useId();
  const names = [...new Set(typeNames.filter(Boolean))];
  const queries = useQueries({
    queries: names.map((typeName) => ({
      queryKey: ["describeFeatureType", serviceUrl, typeName],
      queryFn: () => fetchDescribeFeatureType(serviceUrl, typeName),
      enabled: Boolean(serviceUrl && typeName),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const selected = splitList(value);
  const schema = new Set<string>();
  for (const query of queries) {
    for (const attribute of query.data ?? []) {
      if (!isGeometryAttribute(attribute)) schema.add(attribute.name);
    }
  }
  const options = [...new Set([...schema, ...selected])];

  const loading = names.length > 0 && queries.some((query) => query.isLoading);
  const failed =
    names.length > 0 &&
    schema.size === 0 &&
    queries.some((query) => query.isError);

  return (
    <div>
      <FieldLabelAbove
        htmlFor={id}
        label={String(t(labelKey as never))}
        help={String(t(helpKey as never))}
      />
      <Autocomplete<string, true, false, false>
        id={id}
        multiple
        disableCloseOnSelect
        autoHighlight
        size="small"
        options={options}
        value={selected}
        loading={loading}
        loadingText={t("common.loading")}
        noOptionsText={t(
          failed
            ? "layers.featureInfo.attributesUnavailable"
            : "layers.featureInfo.attributesEmpty",
        )}
        filterOptions={(list, state) => {
          const filtered = filterAttributes(list, state);
          const typed = state.inputValue.trim();
          if (typed && !list.includes(typed)) filtered.push(typed);
          return filtered;
        }}
        onChange={(_, next) =>
          onChange([...new Set(next.flatMap(splitList))].join(", "))
        }
        onKeyDown={(event) => {
          // The layer form saves on submit.
          if (event.key === "Enter") event.preventDefault();
        }}
        renderOption={({ key, ...props }, option, { selected: checked }) => (
          <li key={key} {...props}>
            <Checkbox size="small" checked={checked} sx={{ mr: 1, p: 0.5 }} />
            {options.includes(option)
              ? option
              : t("layers.featureInfo.addAttribute", { name: option })}
          </li>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            helperText={
              failed ? t("layers.featureInfo.attributesFailed") : undefined
            }
          />
        )}
      />
    </div>
  );
}
