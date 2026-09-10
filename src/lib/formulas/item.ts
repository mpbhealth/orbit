import { comparableCellValue } from "@/lib/columns/values";
import type { ColumnType } from "@/lib/columns/types";
import type { BoardColumn } from "@/types/database.types";
import {
  displayValue,
  evaluateFormula,
  normalizeRef,
  type FormulaContext,
  type FormulaValue,
} from "./evaluate";

export interface FormulaItem {
  name: string;
  due_date: string | null;
  start_date: string | null;
  assignee_id: string | null;
  cells: Record<string, { value?: unknown } | undefined>;
}

function cellDisplay(
  type: ColumnType,
  value: unknown,
  config: Record<string, unknown>
): FormulaValue {
  if (type === "status" || type === "dropdown") {
    const record = value && typeof value === "object" && !Array.isArray(value)
      ? (value as { optionId?: string; label?: string })
      : null;
    const options = Array.isArray(config.options)
      ? (config.options as Array<{ id: string; label: string }>)
      : [];
    const match = options.find((option) => option.id === record?.optionId);
    return match?.label || record?.label || record?.optionId || null;
  }
  if (type === "number" || type === "rating") {
    const numeric = comparableCellValue(type, value);
    return typeof numeric === "number" ? numeric : null;
  }
  if (type === "checkbox") {
    return Boolean((value as { checked?: boolean } | undefined)?.checked);
  }
  const comparable = comparableCellValue(type, value);
  if (comparable == null) return null;
  if (typeof comparable === "number" || typeof comparable === "boolean") return comparable;
  return String(comparable);
}

function columnConfig(column: BoardColumn): Record<string, unknown> {
  return column.config && typeof column.config === "object" && !Array.isArray(column.config)
    ? (column.config as Record<string, unknown>)
    : {};
}

export function formulaExpression(column: BoardColumn): string {
  const expression = columnConfig(column).expression;
  return typeof expression === "string" ? expression : "";
}

export function formulaContextForItem(
  item: FormulaItem,
  columns: BoardColumn[],
  skipIds: Set<string> = new Set(),
  depth = 0
): FormulaContext {
  const context: FormulaContext = {
    name: item.name,
    due_date: item.due_date,
    "due date": item.due_date,
    start_date: item.start_date,
    "start date": item.start_date,
    assignee: item.assignee_id,
    assignee_id: item.assignee_id,
  };

  for (const column of columns) {
    const keys = [normalizeRef(column.name), normalizeRef(column.key)].filter(Boolean);
    if (column.type === "formula" && !skipIds.has(column.id) && depth < 4) {
      const nested = evaluateItemFormula(item, column, columns, new Set(skipIds), depth + 1);
      for (const key of keys) context[key] = nested;
      continue;
    }
    const value = cellDisplay(column.type, item.cells[column.id]?.value, columnConfig(column));
    for (const key of keys) context[key] = value;
  }

  return context;
}

export function evaluateItemFormula(
  item: FormulaItem,
  column: BoardColumn,
  columns: BoardColumn[],
  skipIds: Set<string> = new Set(),
  depth = 0
): FormulaValue {
  const expression = formulaExpression(column);
  if (!expression.trim()) {
    const stored = (item.cells[column.id]?.value as { value?: unknown } | undefined)?.value;
    return stored == null ? null : (stored as FormulaValue);
  }
  const nextSkip = new Set(skipIds);
  nextSkip.add(column.id);
  const result = evaluateFormula(expression, formulaContextForItem(item, columns, nextSkip, depth));
  return result.ok ? result.value : null;
}

export function formulaDisplayForItem(
  item: FormulaItem,
  column: BoardColumn,
  columns: BoardColumn[]
): string {
  return displayValue(evaluateItemFormula(item, column, columns));
}
