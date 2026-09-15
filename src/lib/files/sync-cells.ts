import { updateCell } from "@/lib/actions/items";
import type { FileCellValue, ItemWithCells } from "@/types/app.types";
import type { BoardColumn } from "@/types/database.types";

export async function appendFileRefsToItemColumns(
  item: ItemWithCells,
  columns: BoardColumn[],
  file: { name: string; url: string }
): Promise<void> {
  for (const column of columns.filter((entry) => entry.type === "file")) {
    const current = (item.cells[column.id]?.value as unknown as FileCellValue | undefined)?.files ?? [];
    if (current.some((existing) => existing.name === file.name)) continue;
    await updateCell(item.id, column.id, { files: [...current, file] });
  }
}

export async function removeFileRefsFromItemColumns(
  item: ItemWithCells,
  columns: BoardColumn[],
  fileName: string
): Promise<void> {
  for (const column of columns.filter((entry) => entry.type === "file")) {
    const current = (item.cells[column.id]?.value as unknown as FileCellValue | undefined)?.files ?? [];
    const next = current.filter((existing) => existing.name !== fileName);
    if (next.length === current.length) continue;
    await updateCell(item.id, column.id, { files: next });
  }
}
