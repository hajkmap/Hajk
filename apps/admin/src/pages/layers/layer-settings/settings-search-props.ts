import type { FieldValues } from "react-hook-form";

export interface SettingsSearchProps {
  searchTerm: string;
  allValues: FieldValues | undefined;
}
