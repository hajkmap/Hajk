import { useState, useEffect, useRef } from "react";
import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import AddBoxIcon from "@mui/icons-material/AddBox";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import RemoveCircleIcon from "@mui/icons-material/RemoveCircle";
import HajkToolTip from "components/HajkToolTip";
import { combineCqlFilters, stripBaseCqlFilter } from "utils/cqlFilter";
import {
  KIND_LABELS,
  buildCql,
  cloneRows,
  createRow,
  operatorLabel,
  operatorsForKind,
  parseCql,
  parseValueList,
} from "./attributeFilter/cqlRows";
import {
  compareDisplayText,
  fetchFieldInfos,
} from "./attributeFilter/wfsRequests";
import {
  AUTO_LOAD_PAGES,
  EMPTY_VALUE_STATE,
  describeValueState,
  loadValuePages,
  valueList,
} from "./attributeFilter/valuePaging";
import ValueInput from "./attributeFilter/ValueInput";
import {
  ellipsisSelectSx,
  ellipsisTextSx,
  valueInputType,
} from "./attributeFilter/valueInputShared";
import SavedFilters from "./attributeFilter/SavedFilters";
import FilterResultBar from "./attributeFilter/FilterResultBar";

// The rows are kept on the layer so the panel can be reopened without having
// to parse the CQL back (which loses the field data types).
const FILTER_STATE_KEY = "cqlFilterState";

function getActiveCql(layer) {
  return layer?.getSource?.()?.getParams?.()?.CQL_FILTER || "";
}

function getBaseCql(layer) {
  return layer?.get?.("defaultCqlFilter") || "";
}

function getFieldConfig(layer) {
  const lower = (fields) => (fields || []).map((f) => String(f).toLowerCase());
  const list = lower(layer?.get?.("cqlFilterListFields"));
  const text = lower(layer?.get?.("cqlFilterTextFields"));
  return { list, text, configured: list.length + text.length > 0 };
}

function rowsFromLayer(layer) {
  const userCql = stripBaseCqlFilter(getActiveCql(layer), getBaseCql(layer));
  const stored = layer?.get?.(FILTER_STATE_KEY);
  if (stored?.userCql === userCql && stored.rows?.length) {
    return cloneRows(stored.rows);
  }
  if (!userCql) return [createRow()];
  try {
    const parsed = parseCql(userCql);
    return parsed.length ? parsed : [createRow()];
  } catch (err) {
    console.warn("Failed to parse CQL filter, using empty rows.", err);
    return [createRow()];
  }
}

export default function CQLFilter({ layer, downloadEnabled = false }) {
  const [fieldInfos, setFieldInfos] = useState(null);
  const [valuesByField, setValuesByField] = useState({});
  const [rows, setRows] = useState(() => rowsFromLayer(layer));
  const [activeCql, setActiveCql] = useState(() => getActiveCql(layer));
  const [rowsLayer, setRowsLayer] = useState(layer);
  const [useSelect, setUseSelect] = useState(true);
  const [visibleVersion, setVisibleVersion] = useState(0);
  const currentLayerRef = useRef(layer);
  const pendingFieldsRef = useRef(new Set());

  // The form mirrors a filter that already lives on the layer. Reset it while
  // rendering when the layer changes, instead of copying it in an effect.
  if (layer !== rowsLayer) {
    setRowsLayer(layer);
    setRows(rowsFromLayer(layer));
    setActiveCql(getActiveCql(layer));
    setFieldInfos(null);
    setValuesByField({});
  }

  const baseCql = getBaseCql(layer);
  const fieldConfig = getFieldConfig(layer);
  const disabled = !layer?.getVisible();
  const kindByField = Object.fromEntries(
    (fieldInfos || []).map((info) => [info.name, info.kind])
  );

  const fieldMode = (field) => {
    if (!fieldConfig.configured) return useSelect ? "list" : "text";
    return fieldConfig.text.includes(String(field).toLowerCase())
      ? "text"
      : "list";
  };

  const availableFields = (fieldInfos || [])
    .map((info) => info.name)
    .filter(
      (name) =>
        !fieldConfig.configured ||
        fieldConfig.list.includes(name.toLowerCase()) ||
        fieldConfig.text.includes(name.toLowerCase())
    )
    .sort(compareDisplayText);

  const neededFieldsKey = fieldInfos
    ? [
        ...new Set(
          rows
            .filter(
              (row) =>
                row.field &&
                valueInputType(
                  row,
                  kindByField[row.field],
                  fieldMode(row.field)
                ) === "list"
            )
            .map((row) => row.field)
        ),
      ]
        .sort()
        .join("\u0000")
    : "";

  useEffect(() => {
    currentLayerRef.current = layer;
    pendingFieldsRef.current = new Set();
  }, [layer]);

  useEffect(() => {
    if (!layer) return undefined;
    const onVisibleChange = () => setVisibleVersion((version) => version + 1);
    layer.on("change:visible", onVisibleChange);
    return () => layer.un("change:visible", onVisibleChange);
  }, [layer]);

  useEffect(() => {
    if (!layer) return undefined;
    let cancelled = false;
    fetchFieldInfos(layer).then((infos) => {
      if (!cancelled) setFieldInfos(infos);
    });
    return () => {
      cancelled = true;
    };
  }, [layer]);

  useEffect(() => {
    if (!layer || !neededFieldsKey) return;
    neededFieldsKey.split("\u0000").forEach((field) => {
      if (valuesByField[field] || pendingFieldsRef.current.has(field)) return;
      pendingFieldsRef.current.add(field);
      const requestLayer = layer;
      loadValuePages({
        layer,
        field,
        kind: (fieldInfos || []).find((info) => info.name === field)?.kind,
        baseCql,
        state: EMPTY_VALUE_STATE,
        maxPages: AUTO_LOAD_PAGES,
        isCurrent: () => currentLayerRef.current === requestLayer,
        onState: (state) =>
          setValuesByField((current) => ({ ...current, [field]: state })),
        onFinished: () => pendingFieldsRef.current.delete(field),
      });
    });
  }, [layer, neededFieldsKey, valuesByField, baseCql, fieldInfos]);

  const loadMoreValues = (field, loadAll = false) => {
    const state = valuesByField[field];
    if (
      !layer ||
      !state ||
      state.done ||
      state.loading ||
      pendingFieldsRef.current.has(field)
    ) {
      return;
    }
    pendingFieldsRef.current.add(field);
    setValuesByField((current) => ({
      ...current,
      [field]: { ...state, loading: true, loadingAll: loadAll },
    }));
    const requestLayer = layer;
    loadValuePages({
      layer,
      field,
      kind: kindByField[field],
      baseCql,
      state,
      maxPages: AUTO_LOAD_PAGES,
      loadAll,
      isCurrent: () => currentLayerRef.current === requestLayer,
      onState: (next) =>
        setValuesByField((current) => ({ ...current, [field]: next })),
      onFinished: () => pendingFieldsRef.current.delete(field),
    });
  };

  const applyRows = (nextRows) => {
    setRows(nextRows);
    const userCql = buildCql(nextRows, kindByField);
    const filter = combineCqlFilters(baseCql, userCql);
    layer?.getSource?.()?.updateParams?.({ CQL_FILTER: filter });
    layer?.set?.(FILTER_STATE_KEY, { userCql, rows: nextRows });
    setActiveCql(filter || "");
  };

  const updateRow = (index, key, val) => {
    if (disabled) return;
    const next = rows.map((row, i) => {
      if (i !== index) return row;
      const updated = { ...row, [key]: val };
      if (key === "field") {
        const allowed = operatorsForKind(kindByField[val]);
        if (!allowed.includes(updated.operator)) updated.operator = allowed[0];
        updated.value = updated.operator === "IN" ? [] : "";
      }
      if (key === "operator") {
        // A single value may itself contain a comma, so only split a list.
        const current =
          row.operator === "IN"
            ? parseValueList(row.value)
            : row.value
              ? [row.value]
              : [];
        updated.value = val === "IN" ? current : current[0] || "";
      }
      return updated;
    });
    applyRows(next);
  };

  const addRow = () => {
    if (!disabled) setRows([...rows, createRow()]);
  };

  const removeRow = (index) => {
    if (disabled) return;
    const remaining = rows.filter((_, i) => i !== index);
    applyRows(remaining.length ? remaining : [createRow()]);
  };

  const resetFilter = () => {
    if (!disabled) applyRows([createRow()]);
  };

  const fieldPlaceholder = !fieldInfos
    ? "Hämtar fält..."
    : availableFields.length
      ? "Välj fält"
      : "Inga fält hittades";
  const showFieldSelect = fieldConfig.configured || useSelect;

  return (
    <Stack spacing={1.5}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", justifyContent: "space-between" }}
      >
        <Typography variant="subtitle2">Filtrera på attribut</Typography>
        {fieldConfig.configured ? null : (
          <FormControlLabel
            sx={{ mr: 0 }}
            control={
              <Switch
                size="small"
                checked={useSelect}
                onChange={(e) => setUseSelect(e.target.checked)}
                disabled={disabled}
              />
            }
            label={
              <Typography variant="body2">
                {useSelect ? "Lista" : "Fritext"}
              </Typography>
            }
          />
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {showFieldSelect
          ? "Välj fält, jämförelse och värde. Flera villkor kan kombineras med OCH eller ELLER."
          : "Skriv fältnamn och värde. Flera villkor kan kombineras med OCH eller ELLER."}
      </Typography>

      {baseCql ? (
        <HajkToolTip title="Fast filter som alltid gäller för lagret. Det kan inte ändras eller tas bort.">
          <Box component="span" sx={{ display: "block" }}>
            <OutlinedInput
              size="small"
              fullWidth
              disabled
              value={baseCql}
              inputProps={{ "aria-label": "Fast filter" }}
              startAdornment={
                <InputAdornment position="start">
                  <LockOutlinedIcon fontSize="small" />
                </InputAdornment>
              }
              sx={{ height: 40, "& input": { textOverflow: "ellipsis" } }}
            />
          </Box>
        </HajkToolTip>
      ) : null}

      {rows.map((row, i) => {
        const kind = kindByField[row.field];
        const operators = operatorsForKind(kind);
        const operatorOptions = operators.includes(row.operator)
          ? operators
          : [...operators, row.operator];
        const fieldOptions =
          row.field && !availableFields.includes(row.field)
            ? [...availableFields, row.field]
            : availableFields;

        return (
          <Stack
            key={row.id}
            direction="row"
            spacing={1}
            sx={{ alignItems: "center", flexWrap: "wrap" }}
          >
            {i > 0 && (
              <HajkToolTip title="Byt mellan att båda villkoren måste stämma (OCH) eller att ett av dem räcker (ELLER)">
                <IconButton
                  size="small"
                  onClick={() =>
                    updateRow(i, "logic", row.logic === "AND" ? "OR" : "AND")
                  }
                  disabled={disabled}
                  sx={(theme) => ({
                    border: `1px solid ${theme.palette.divider}`,
                    backgroundColor: theme.palette.action.selected,
                    fontSize: "0.75rem",
                    minWidth: 52,
                    height: 32,
                    borderRadius: 1,
                  })}
                >
                  {row.logic === "OR" ? "ELLER" : "OCH"}
                </IconButton>
              </HajkToolTip>
            )}

            {showFieldSelect ? (
              <Select
                size="small"
                displayEmpty
                value={row.field}
                onChange={(e) => updateRow(i, "field", e.target.value)}
                disabled={disabled}
                renderValue={(selected) => (
                  <Box
                    component="span"
                    title={selected || undefined}
                    sx={ellipsisTextSx}
                  >
                    {selected || fieldPlaceholder}
                  </Box>
                )}
                sx={{ flex: 1, minWidth: 120, height: 40, ...ellipsisSelectSx }}
              >
                <MenuItem value="">{fieldPlaceholder}</MenuItem>
                {fieldOptions.map((name) => (
                  <MenuItem key={name} value={name}>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ width: "100%", justifyContent: "space-between" }}
                    >
                      <span>{name}</span>
                      {kindByField[name] ? (
                        <Typography variant="caption" color="text.secondary">
                          {KIND_LABELS[kindByField[name]]}
                        </Typography>
                      ) : null}
                    </Stack>
                  </MenuItem>
                ))}
              </Select>
            ) : (
              <OutlinedInput
                size="small"
                value={row.field}
                placeholder="Fältnamn..."
                onChange={(e) => updateRow(i, "field", e.target.value)}
                disabled={disabled}
                sx={{
                  flex: 1,
                  minWidth: 120,
                  height: 40,
                  "& input": { textOverflow: "ellipsis" },
                }}
              />
            )}

            <Select
              size="small"
              value={row.operator}
              onChange={(e) => updateRow(i, "operator", e.target.value)}
              disabled={disabled}
              sx={{ minWidth: 128, height: 40 }}
            >
              {operatorOptions.map((op) => (
                <MenuItem key={op} value={op}>
                  {operatorLabel(op, kind)}
                </MenuItem>
              ))}
            </Select>

            <ValueInput
              key={`${row.id}-${row.field}`}
              row={row}
              kind={kind}
              mode={fieldMode(row.field)}
              values={
                !row.field
                  ? []
                  : valuesByField[row.field]
                    ? valueList(valuesByField[row.field])
                    : undefined
              }
              hasMore={Boolean(
                row.field &&
                valuesByField[row.field] &&
                !valuesByField[row.field].done
              )}
              loadingMore={Boolean(valuesByField[row.field]?.loading)}
              valueStatus={
                row.field && valuesByField[row.field]
                  ? describeValueState(valuesByField[row.field])
                  : ""
              }
              onLoadMore={() => loadMoreValues(row.field)}
              onLoadAll={() => loadMoreValues(row.field, true)}
              disabled={disabled || !row.field}
              onChange={(value) => updateRow(i, "value", value)}
            />

            {rows.length > 1 && (
              <HajkToolTip title="Ta bort villkoret">
                <span>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => removeRow(i)}
                    disabled={disabled}
                  >
                    <RemoveCircleIcon />
                  </IconButton>
                </span>
              </HajkToolTip>
            )}
          </Stack>
        );
      })}

      <Stack
        direction="row"
        spacing={1}
        sx={{ justifyContent: "space-between" }}
      >
        <HajkToolTip title="Lägg till ett villkor">
          <span>
            <IconButton
              size="small"
              color="primary"
              onClick={addRow}
              disabled={disabled}
            >
              <AddBoxIcon />
            </IconButton>
          </span>
        </HajkToolTip>
        <Button size="small" onClick={resetFilter} disabled={disabled}>
          Återställ
        </Button>
      </Stack>

      <SavedFilters
        key={layer?.get?.("name")}
        layerId={layer?.get?.("name")}
        rows={rows}
        canSave={Boolean(buildCql(rows, kindByField))}
        disabled={disabled}
        onApply={(savedRows) => applyRows(cloneRows(savedRows))}
      />

      <FilterResultBar
        layer={layer}
        cql={activeCql}
        visibleVersion={visibleVersion}
        downloadEnabled={downloadEnabled}
      />
    </Stack>
  );
}
