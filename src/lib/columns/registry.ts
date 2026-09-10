import {
  COLUMN_PLATFORM_NEW_TYPES_ENABLED,
  LEGACY_COLUMN_TYPES,
  PLATFORM_COLUMN_TYPES,
  type ColumnOption,
  type ColumnType,
  type ColumnTypeDefinition,
  type FilterOperator,
} from "./types";

const TEXT_FILTERS: FilterOperator[] = [
  "equals",
  "not_equals",
  "contains",
  "not_contains",
  "isEmpty",
  "isNotEmpty",
];

const NUMBER_FILTERS: FilterOperator[] = [
  "equals",
  "not_equals",
  "gt",
  "gte",
  "lt",
  "lte",
  "isEmpty",
  "isNotEmpty",
];

const OPTION_FILTERS: FilterOperator[] = [
  "equals",
  "not_equals",
  "isEmpty",
  "isNotEmpty",
];

const DATE_FILTERS: FilterOperator[] = [
  "gt",
  "gte",
  "lt",
  "lte",
  "isEmpty",
  "isNotEmpty",
];

const LINK_FILTERS: FilterOperator[] = ["contains", "isEmpty", "isNotEmpty"];

const TAG_FILTERS: FilterOperator[] = [
  "contains",
  "not_contains",
  "isEmpty",
  "isNotEmpty",
];

const DEFINITIONS: ColumnTypeDefinition[] = [
  {
    type: "text",
    label: "Text",
    description: "Single line text",
    icon: "text",
    platform: false,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "number",
    label: "Number",
    description: "Numeric values",
    icon: "number",
    platform: false,
    sortable: true,
    filterOperators: NUMBER_FILTERS,
  },
  {
    type: "status",
    label: "Status",
    description: "Workflow labels",
    icon: "status",
    platform: false,
    sortable: true,
    filterOperators: OPTION_FILTERS,
  },
  {
    type: "date",
    label: "Date",
    description: "Date picker",
    icon: "date",
    platform: false,
    sortable: true,
    filterOperators: DATE_FILTERS,
  },
  {
    type: "person",
    label: "Person",
    description: "Team member",
    icon: "person",
    platform: false,
    sortable: true,
    filterOperators: OPTION_FILTERS,
  },
  {
    type: "checkbox",
    label: "Checkbox",
    description: "Yes / No",
    icon: "checkbox",
    platform: false,
    sortable: true,
    filterOperators: ["equals"],
  },
  {
    type: "tags",
    label: "Tags",
    description: "Multiple labels",
    icon: "tags",
    platform: false,
    sortable: true,
    filterOperators: TAG_FILTERS,
  },
  {
    type: "link",
    label: "Link",
    description: "URL",
    icon: "link",
    platform: false,
    sortable: true,
    filterOperators: LINK_FILTERS,
  },
  {
    type: "long_text",
    label: "Long text",
    description: "Notes and descriptions",
    icon: "long_text",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "dropdown",
    label: "Dropdown",
    description: "Single-select labels",
    icon: "dropdown",
    platform: true,
    sortable: true,
    filterOperators: OPTION_FILTERS,
  },
  {
    type: "email",
    label: "Email",
    description: "Email address",
    icon: "email",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "phone",
    label: "Phone",
    description: "Phone number",
    icon: "phone",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "file",
    label: "File",
    description: "Named file links",
    icon: "file",
    platform: true,
    sortable: true,
    filterOperators: LINK_FILTERS,
  },
  {
    type: "rating",
    label: "Rating",
    description: "Star rating",
    icon: "rating",
    platform: true,
    sortable: true,
    filterOperators: NUMBER_FILTERS,
  },
  {
    type: "timeline",
    label: "Timeline",
    description: "Start and end dates",
    icon: "timeline",
    platform: true,
    sortable: true,
    filterOperators: DATE_FILTERS,
  },
  {
    type: "hour",
    label: "Hour",
    description: "Time of day",
    icon: "hour",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "week",
    label: "Week",
    description: "ISO week",
    icon: "week",
    platform: true,
    sortable: true,
    filterOperators: DATE_FILTERS,
  },
  {
    type: "location",
    label: "Location",
    description: "Place name and coordinates",
    icon: "location",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "formula",
    label: "Formula",
    description: "Live calculation from other columns",
    icon: "formula",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "connect",
    label: "Connect",
    description: "Link an item on another board",
    icon: "connect",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "mirror",
    label: "Mirror",
    description: "Live value from a connected item",
    icon: "mirror",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
  {
    type: "doc",
    label: "Doc",
    description: "Link to a Workdoc",
    icon: "doc",
    platform: true,
    sortable: true,
    filterOperators: TEXT_FILTERS,
  },
];

const BY_TYPE = new Map<ColumnType, ColumnTypeDefinition>(
  DEFINITIONS.map((definition) => [definition.type, definition])
);

export function isColumnType(value: unknown): value is ColumnType {
  return typeof value === "string" && BY_TYPE.has(value as ColumnType);
}

export function getColumnTypeDefinition(
  type: ColumnType
): ColumnTypeDefinition | undefined {
  return BY_TYPE.get(type);
}

export function listColumnTypes(): ColumnTypeDefinition[] {
  return DEFINITIONS.slice();
}

export function listAddableColumnTypes(): ColumnTypeDefinition[] {
  return DEFINITIONS.filter(
    (definition) =>
      !definition.platform || COLUMN_PLATFORM_NEW_TYPES_ENABLED
  );
}

export function filterOperatorsForType(type: ColumnType): FilterOperator[] {
  return BY_TYPE.get(type)?.filterOperators ?? TEXT_FILTERS;
}

export function defaultConfigForType(
  type: ColumnType
): Record<string, unknown> {
  switch (type) {
    case "status":
      return {
        options: [
          { id: "option_1", label: "To Do", color: "#6b7280" },
          { id: "option_2", label: "Done", color: "#10b981" },
        ] satisfies ColumnOption[],
      };
    case "dropdown":
      return {
        options: [
          { id: "option_1", label: "Low", color: "#6b7280" },
          { id: "option_2", label: "Medium", color: "#f59e0b" },
          { id: "option_3", label: "High", color: "#ef4444" },
        ] satisfies ColumnOption[],
      };
    case "tags":
      return {
        options: [
          { id: "tag_1", label: "Tag 1", color: "#3b82f6" },
          { id: "tag_2", label: "Tag 2", color: "#8b5cf6" },
        ] satisfies ColumnOption[],
      };
    case "rating":
      return { max: 5 };
    case "long_text":
      return { maxLength: 4000 };
    case "number":
      return { format: "number" };
    case "formula":
      return { expression: "" };
    case "mirror":
      return { connectColumnId: "", remoteColumnId: "", remoteBoardId: "" };
    default:
      return {};
  }
}

export function isOptionColumnType(type: ColumnType): boolean {
  return type === "status" || type === "dropdown" || type === "tags";
}

export { LEGACY_COLUMN_TYPES, PLATFORM_COLUMN_TYPES };
