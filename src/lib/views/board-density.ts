import { CHECKBOX_COLUMN_WIDTH } from "@/lib/views/column-widths";

export const BOARD_ROW_HEIGHT = 36;
export const BOARD_HEADER_HEIGHT = 36;
export const BOARD_GROUP_RAIL = 6;

export function groupRailStyle(color?: string | null): { boxShadow?: string } {
  if (!color) return {};
  return { boxShadow: `inset ${BOARD_GROUP_RAIL}px 0 0 ${color}` };
}

export function footerColumnLeft(
  itemWidth: number,
  priorColumnWidths: number[],
  checkboxWidth = CHECKBOX_COLUMN_WIDTH
): number {
  return checkboxWidth + itemWidth + priorColumnWidths.reduce((sum, width) => sum + width, 0);
}
