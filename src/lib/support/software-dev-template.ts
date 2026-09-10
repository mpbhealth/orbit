import type { TemplateColumn, TemplateJson } from "@/lib/utils/templates";
import {
  ARYX_SUPPORT_SOURCE,
  DEV_REQUEST_SUBTYPES,
  REQUESTING_DEPARTMENTS,
  SOFTWARE_DEV_COLUMN,
  SOFTWARE_DEV_TEMPLATE_KIND,
  SOFTWARE_DEV_TEMPLATE_NAME,
  SUPPORT_PRIORITIES,
  TARGET_SYSTEMS,
} from "./constants";

const OPTION_COLORS = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#6b7280"];

function slugOption(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function dropdownColumn(
  key: string,
  name: string,
  position: number,
  labels: readonly string[]
): TemplateColumn {
  return {
    key,
    name,
    type: "dropdown",
    position,
    config: {
      options: labels.map((label, index) => ({
        id: slugOption(label),
        label,
        color: OPTION_COLORS[index % OPTION_COLORS.length],
      })),
    },
  };
}

export function softwareDevelopmentTemplateJson(): TemplateJson {
  return {
    kind: SOFTWARE_DEV_TEMPLATE_KIND,
    external_source: ARYX_SUPPORT_SOURCE,
    groups: [
      { name: "Backlog", color: "#6b7280", position: 0 },
      { name: "In Progress", color: "#3b82f6", position: 1 },
      { name: "Review", color: "#f59e0b", position: 2 },
      { name: "Done", color: "#10b981", position: 3 },
    ],
    columns: [
      dropdownColumn(SOFTWARE_DEV_COLUMN.requestType, "Request type", 0, DEV_REQUEST_SUBTYPES),
      dropdownColumn(SOFTWARE_DEV_COLUMN.targetSystem, "Target system", 1, TARGET_SYSTEMS),
      dropdownColumn(SOFTWARE_DEV_COLUMN.department, "Department", 2, REQUESTING_DEPARTMENTS),
      {
        key: SOFTWARE_DEV_COLUMN.priority,
        name: "Priority",
        type: "dropdown",
        position: 3,
        config: { options: SUPPORT_PRIORITIES.map((option) => ({ ...option })) },
      },
      {
        key: SOFTWARE_DEV_COLUMN.person,
        name: "Person",
        type: "person",
        position: 4,
        config: {},
      },
      {
        key: SOFTWARE_DEV_COLUMN.due,
        name: "Due",
        type: "date",
        position: 5,
        config: {},
      },
      {
        key: SOFTWARE_DEV_COLUMN.justification,
        name: "Justification",
        type: "long_text",
        position: 6,
        config: { maxLength: 4000 },
      },
      {
        key: SOFTWARE_DEV_COLUMN.supportTicket,
        name: "Support ticket",
        type: "link",
        position: 7,
        config: {},
      },
    ],
  };
}

export function isSoftwareDevelopmentTemplate(
  json: unknown,
  name?: string | null
): boolean {
  const record = json && typeof json === "object" && !Array.isArray(json)
    ? (json as Record<string, unknown>)
    : null;
  if (record?.kind === SOFTWARE_DEV_TEMPLATE_KIND) return true;
  if (record?.external_source === ARYX_SUPPORT_SOURCE) return true;
  return (name ?? "").trim().toLowerCase() === SOFTWARE_DEV_TEMPLATE_NAME.toLowerCase();
}

