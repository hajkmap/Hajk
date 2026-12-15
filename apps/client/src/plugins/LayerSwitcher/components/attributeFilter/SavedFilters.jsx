import { useState } from "react";
import {
  Box,
  Button,
  IconButton,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import HajkToolTip from "components/HajkToolTip";
import LocalStorageHelper from "utils/LocalStorageHelper";
import { functionalOk } from "../../../../models/Cookie";
import { ellipsisSelectSx, ellipsisTextSx } from "./valueInputShared";

const STORAGE_KEY = "cqlFilterSaved";

function readSaved(layerId) {
  const all = LocalStorageHelper.get(STORAGE_KEY, {});
  return Array.isArray(all[layerId]) ? all[layerId] : [];
}

function writeSaved(layerId, filters) {
  const all = LocalStorageHelper.get(STORAGE_KEY, {});
  LocalStorageHelper.set(STORAGE_KEY, { ...all, [layerId]: filters });
}

function stripIds(rows) {
  return rows.map(({ id: _id, ...row }) => row);
}

function rowsKey(rows) {
  return JSON.stringify(
    (rows || []).map(({ field, operator, value, logic }) => [
      field,
      operator,
      value,
      logic,
    ])
  );
}

export default function SavedFilters({
  layerId,
  rows,
  canSave,
  disabled,
  onApply,
}) {
  const [saved, setSaved] = useState(() => readSaved(layerId));
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  if (!functionalOk()) {
    return (
      <Typography variant="caption" color="text.secondary">
        Tillåt funktionella kakor för att kunna spara egna filter.
      </Typography>
    );
  }

  const persist = (next) => {
    writeSaved(layerId, next);
    setSaved(next);
  };

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const entry = { name: trimmed, rows: stripIds(rows), savedAt: Date.now() };
    persist([...saved.filter((filter) => filter.name !== trimmed), entry]);
    setNaming(false);
    setName("");
  };

  const handleDelete = (filterName) => {
    persist(saved.filter((filter) => filter.name !== filterName));
  };

  const currentKey = rowsKey(rows);
  const activeName =
    saved.find((filter) => rowsKey(filter.rows) === currentKey)?.name ?? "";

  const handleSelect = (filterName) => {
    const filter = saved.find((item) => item.name === filterName);
    if (filter) onApply(filter.rows);
  };

  if (naming) {
    return (
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <OutlinedInput
          size="small"
          value={name}
          placeholder="Namn på filtret"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") handleSave();
            if (event.key === "Escape") setNaming(false);
          }}
          sx={{ flex: 1, minWidth: 120, height: 36 }}
        />
        <Button size="small" onClick={handleSave} disabled={!name.trim()}>
          Spara
        </Button>
        <Button size="small" onClick={() => setNaming(false)}>
          Avbryt
        </Button>
      </Stack>
    );
  }

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <Select
        size="small"
        displayEmpty
        value={activeName}
        onChange={(event) => handleSelect(event.target.value)}
        disabled={disabled || saved.length === 0}
        renderValue={(value) => (
          <Box
            component="span"
            sx={{
              ...ellipsisTextSx,
              color: value ? "text.primary" : "text.secondary",
            }}
          >
            {value
              ? `Aktivt filter: ${value}`
              : saved.length
                ? "Använd sparat filter"
                : "Inga sparade filter"}
          </Box>
        )}
        sx={{ flex: 1, minWidth: 120, height: 36, ...ellipsisSelectSx }}
      >
        {saved.map((filter) => (
          <MenuItem key={filter.name} value={filter.name}>
            <ListItemText primary={filter.name} />
            <HajkToolTip title="Ta bort det sparade filtret">
              <IconButton
                size="small"
                edge="end"
                aria-label={`Ta bort ${filter.name}`}
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  handleDelete(filter.name);
                }}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </HajkToolTip>
          </MenuItem>
        ))}
      </Select>
      <HajkToolTip title="Spara de aktuella villkoren för att kunna använda dem igen">
        <span>
          <Button
            size="small"
            startIcon={<SaveOutlinedIcon />}
            onClick={() => setNaming(true)}
            disabled={disabled || !canSave}
          >
            Spara filter
          </Button>
        </span>
      </HajkToolTip>
    </Stack>
  );
}
