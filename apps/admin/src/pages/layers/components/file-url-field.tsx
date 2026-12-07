import { useId, useRef } from "react";
import { Box, Button, TextField } from "@mui/material";
import { type UseFormRegisterReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FieldLabelAbove } from "../../../components/form-components/field-label-with-help";

export default function FileUrlField({
  labelKey,
  helpKey,
  helperText,
  placeholder,
  registration,
  onFile,
}: {
  labelKey: string;
  helpKey: string;
  helperText?: string;
  placeholder?: string;
  registration: UseFormRegisterReturn;
  onFile: (fileName: string) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  return (
    <Box>
      <FieldLabelAbove
        htmlFor={id}
        label={t(labelKey)}
        help={t(helpKey)}
      />
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        <TextField
          id={id}
          variant="outlined"
          fullWidth
          helperText={helperText}
          placeholder={placeholder}
          sx={{ flex: "1 1 200px", minWidth: 0 }}
          {...registration}
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={(event) => {
            // Only the file name is kept; there is no upload yet.
            const file = event.target.files?.[0];
            if (file) onFile(file.name);
            event.target.value = "";
          }}
          style={{ display: "none" }}
        />
        <Button
          type="button"
          variant="outlined"
          size="small"
          onClick={() => inputRef.current?.click()}
          sx={{ whiteSpace: "nowrap", flexShrink: 0, height: 40 }}
        >
          {t("layers.uploadFile")}
        </Button>
      </Box>
    </Box>
  );
}
