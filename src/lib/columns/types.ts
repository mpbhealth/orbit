import type { Database } from "@/types/database.types";

export type ColumnType = Database["public"]["Enums"]["column_type"];

export type FilterOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "isEmpty"
  | "isNotEmpty";

export interface ColumnOption {
  id: string;
  label: string;
  color: string;
}

export interface FileCellRef {
  name: string;
  url: string;
}

export type ColumnIconName =
  | "text"
  | "number"
  | "status"
  | "date"
  | "person"
  | "checkbox"
  | "tags"
  | "link"
  | "long_text"
  | "dropdown"
  | "email"
  | "phone"
  | "file"
  | "rating"
  | "timeline"
  | "hour"
  | "week"
  | "location"
  | "formula"
  | "connect"
  | "mirror"
  | "doc";

export interface ColumnTypeDefinition {
  type: ColumnType;
  label: string;
  description: string;
  icon: ColumnIconName;
  platform: boolean;
  sortable: boolean;
  filterOperators: FilterOperator[];
}

/** Flip to hide new types in the add-column dialog without dropping enum values. */
export const COLUMN_PLATFORM_NEW_TYPES_ENABLED = true;

export const LEGACY_COLUMN_TYPES: ColumnType[] = [
  "text",
  "number",
  "status",
  "date",
  "person",
  "checkbox",
  "tags",
  "link",
];

export const PLATFORM_COLUMN_TYPES: ColumnType[] = [
  "long_text",
  "dropdown",
  "email",
  "phone",
  "file",
  "rating",
  "timeline",
  "hour",
  "week",
  "location",
  "formula",
  "connect",
  "mirror",
  "doc",
];
