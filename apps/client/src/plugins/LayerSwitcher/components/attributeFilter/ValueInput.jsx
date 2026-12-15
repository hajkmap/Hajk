import {
  Box,
  Button,
  CircularProgress,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
} from "@mui/material";
import { FIELD_KINDS, NULL_VALUE, parseValueList } from "./cqlRows";
import { compareDisplayText } from "./wfsRequests";
import {
  ellipsisSelectSx,
  ellipsisTextSx,
  valueInputType,
} from "./valueInputShared";

const inputSx = {
  flex: 1,
  minWidth: 120,
  height: 40,
  "& input": { textOverflow: "ellipsis" },
};

const spinnerSx = (theme) => ({
  flexShrink: 0,
  color: theme.palette.mode === "dark" ? "#fff" : "#000",
});

function placeholderFor(row) {
  if (!row.field) return "Välj fält först";
  return row.operator === "IN" ? "Välj ett eller flera värden" : "Välj värde";
}

// Select clones its children with option props (role, selected, onClick…).
// Only the children are rendered here, so the footer never acts as an option.
function MenuFooter({ children }) {
  return (
    <Box
      component="li"
      role="presentation"
      onKeyDown={(event) => event.stopPropagation()}
      sx={{
        position: "sticky",
        bottom: 0,
        zIndex: 1,
        display: "flex",
        alignItems: "center",
        gap: 1,
        px: 2,
        py: 0.5,
        minHeight: 40,
        bgcolor: "background.paper",
        borderTop: 1,
        borderColor: "divider",
        color: "text.secondary",
        typography: "caption",
      }}
    >
      {children}
    </Box>
  );
}

function ValueSelect({
  row,
  values,
  disabled,
  hasMore,
  loadingMore,
  valueStatus,
  onLoadMore,
  onLoadAll,
  onChange,
}) {
  const loading = Boolean(row.field) && values === undefined;
  const multiple = row.operator === "IN";
  const selected = multiple ? parseValueList(row.value) : row.value;
  const known = values || [];
  const current = multiple ? selected : selected ? [selected] : [];
  const extra = current.filter((value) => known.indexOf(value) === -1);
  const options = extra.length
    ? [...known, ...extra].sort(compareDisplayText)
    : known;
  const label =
    (multiple ? selected.join(", ") : selected) || placeholderFor(row);

  const handleMenuScroll = (event) => {
    if (!hasMore || loadingMore) return;
    const el = event.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 48) onLoadMore();
  };

  return (
    <Select
      size="small"
      displayEmpty
      multiple={multiple}
      value={selected}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled || loading}
      renderValue={() =>
        loading ? (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: "center", width: "100%", overflow: "hidden" }}
          >
            <CircularProgress size={14} sx={spinnerSx} />
            <Box component="span" title="Hämtar värden..." sx={ellipsisTextSx}>
              Hämtar värden...
            </Box>
          </Stack>
        ) : (
          <Box component="span" title={label} sx={ellipsisTextSx}>
            {label}
          </Box>
        )
      }
      MenuProps={{
        slotProps: {
          paper: {
            onScroll: handleMenuScroll,
            sx: { maxHeight: 640 },
          },
        },
      }}
      sx={{ flex: 1, minWidth: 120, height: 40, ...ellipsisSelectSx }}
    >
      {multiple ? null : <MenuItem value="">{placeholderFor(row)}</MenuItem>}
      {options.map((value) => (
        <MenuItem key={value} value={value}>
          {value}
        </MenuItem>
      ))}
      {valueStatus && (
        <MenuFooter>
          {loadingMore && <CircularProgress size={14} sx={spinnerSx} />}
          <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
            {valueStatus}
          </Box>
          {hasMore && (
            <>
              <Button
                size="small"
                disabled={loadingMore}
                onClick={(event) => {
                  event.stopPropagation();
                  onLoadMore();
                }}
                sx={{ flexShrink: 0 }}
              >
                Ladda fler
              </Button>
              <Button
                size="small"
                disabled={loadingMore}
                onClick={(event) => {
                  event.stopPropagation();
                  onLoadAll();
                }}
                sx={{ flexShrink: 0 }}
              >
                Ladda alla
              </Button>
            </>
          )}
        </MenuFooter>
      )}
    </Select>
  );
}

function BooleanSelect({ row, disabled, onChange }) {
  return (
    <Select
      size="small"
      displayEmpty
      value={row.value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      sx={{ flex: 1, minWidth: 120, height: 40 }}
    >
      <MenuItem value="">{placeholderFor(row)}</MenuItem>
      <MenuItem value="true">Ja (true)</MenuItem>
      <MenuItem value="false">Nej (false)</MenuItem>
      <MenuItem value={NULL_VALUE}>{NULL_VALUE}</MenuItem>
    </Select>
  );
}

export default function ValueInput({
  row,
  kind,
  mode,
  values,
  hasMore = false,
  loadingMore = false,
  valueStatus = "",
  onLoadMore,
  onLoadAll,
  disabled,
  onChange,
}) {
  const type = valueInputType(row, kind, mode);

  if (type === "date") {
    return (
      <OutlinedInput
        size="small"
        type="date"
        value={row.value === NULL_VALUE ? "" : row.value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        inputProps={{ "aria-label": "Välj datum" }}
        sx={inputSx}
      />
    );
  }

  if (type === "boolean") {
    return <BooleanSelect row={row} disabled={disabled} onChange={onChange} />;
  }

  if (type === "list") {
    return (
      <ValueSelect
        row={row}
        values={values}
        hasMore={hasMore}
        loadingMore={loadingMore}
        valueStatus={valueStatus}
        onLoadMore={onLoadMore}
        onLoadAll={onLoadAll}
        disabled={disabled}
        onChange={onChange}
      />
    );
  }

  const isNumber = kind === FIELD_KINDS.INTEGER || kind === FIELD_KINDS.DECIMAL;
  // Keep the raw text for "IN" so that the user can type the separating
  // commas; the list is split when the CQL is built.
  return (
    <OutlinedInput
      size="small"
      value={Array.isArray(row.value) ? row.value.join(", ") : row.value}
      placeholder={row.operator === "IN" ? "Värde1, Värde2..." : "Värde..."}
      inputProps={
        isNumber && row.operator !== "IN" ? { inputMode: "decimal" } : {}
      }
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      sx={inputSx}
    />
  );
}
