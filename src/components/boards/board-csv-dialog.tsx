"use client";

import { useState } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/lib/hooks/use-toast";
import { useRouter } from "next/navigation";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { exportBoardCsvAction, importBoardCsvAction, previewBoardCsvAction } from "@/lib/actions/csv";
import { canEditItems } from "@/lib/utils/permissions";
import { MAX_CSV_BYTES, exportBoardCsv, filenameForBoard, type CsvColumnMapping } from "@/lib/csv";
import { useBoardView } from "./board-view-context";

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function BoardCsvMenu() {
  const {
    boardId,
    boardName,
    columns,
    groups,
    members,
    visibleItems,
    visibleColumns,
    workspaceRole,
  } = useBoardView();
  const { toast } = useToast();
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const canImport = canEditItems(workspaceRole);

  const exportCurrentView = () => {
    const csv = exportBoardCsv({
      items: visibleItems,
      columns: visibleColumns.length > 0 ? visibleColumns : columns,
      groups,
      members,
    });
    downloadCsv(filenameForBoard(boardName), csv);
  };

  const exportAll = async () => {
    setExporting(true);
    const result = await exportBoardCsvAction(boardId, "all");
    setExporting(false);
    if (!result.success || !result.data) {
      toast({ title: "Export failed", description: result.error, variant: "destructive" });
      return;
    }
    downloadCsv(result.data.filename, result.data.csv);
  };

  return (
    <LearnSpot id="boards.csv">
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2" disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            CSV
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={exportCurrentView}>
            Export current view
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={exportAll}>
            Export all items
          </DropdownMenuItem>
          {canImport && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setImportOpen(true)}>
                <Upload className="mr-2 h-4 w-4" />
                Import CSV
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <BoardCsvImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </>
    </LearnSpot>
  );
}

function BoardCsvImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { boardId, columns, groups } = useBoardView();
  const router = useRouter();
  const { toast } = useToast();
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<string[][]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [mappings, setMappings] = useState<CsvColumnMapping[]>([]);
  const [groupId, setGroupId] = useState(groups[0]?.id || "");
  const [errors, setErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [pending, setPending] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const reset = () => {
    setCsvText("");
    setFileName("");
    setHeaders([]);
    setPreview([]);
    setRowCount(0);
    setMappings([]);
    setErrors([]);
    setParseError(null);
    setGroupId(groups[0]?.id || "");
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    if (new TextEncoder().encode(text).length > MAX_CSV_BYTES) {
      setFileName(file.name);
      setCsvText("");
      setHeaders([]);
      setParseError("CSV must be 512 KB or smaller");
      return;
    }
    setFileName(file.name);
    setCsvText(text);
    setPending(true);
    const result = await previewBoardCsvAction(boardId, text);
    setPending(false);
    if (!result.success || !result.data) {
      setParseError(result.error || "Could not read CSV");
      setHeaders([]);
      return;
    }
    setParseError(null);
    setHeaders(result.data.headers);
    setPreview(result.data.preview);
    setRowCount(result.data.rowCount);
    setMappings(result.data.mappings);
    setErrors([]);
  };

  const handleImport = async () => {
    if (!csvText || !groupId) return;
    setPending(true);
    const result = await importBoardCsvAction({
      boardId,
      fallbackGroupId: groupId,
      csvText,
      mappings,
    });
    setPending(false);
    if (!result.success || !result.data) {
      toast({ title: "Import failed", description: result.error, variant: "destructive" });
      return;
    }
    setErrors(result.data.errors);
    toast({
      title: `Imported ${result.data.created} item${result.data.created === 1 ? "" : "s"}`,
      description:
        result.data.errors.length > 0
          ? `${result.data.errors.length} row${result.data.errors.length === 1 ? "" : "s"} had issues`
          : undefined,
    });
    router.refresh();
    if (result.data.errors.length === 0) {
      onOpenChange(false);
      reset();
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Import CSV</DialogTitle>
          <DialogDescription>
            Creates new items on this board. Columns must already exist — map headers to them.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="space-y-2">
            <Label htmlFor="csv-file">CSV file</Label>
            <input
              id="csv-file"
              key={fileName || "csv-file"}
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm"
              onChange={(event) => handleFile(event.target.files?.[0])}
            />
            {fileName && <p className="text-xs text-muted-foreground">{fileName}</p>}
          </div>

          {parseError && (
            <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {parseError}
            </div>
          )}

          {headers.length > 0 && (
            <>
              <div className="space-y-2">
                <Label>Destination group</Label>
                <Select value={groupId} onValueChange={setGroupId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a group" />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Used when Group is unmapped or a row group name is unknown. {rowCount} data rows found.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Column mapping</Label>
                <div className="space-y-2">
                  {mappings.map((mapping, index) => (
                    <div key={`${mapping.header}-${index}`} className="flex items-center gap-2">
                      <span className="w-40 truncate text-sm">{mapping.header}</span>
                      <Select
                        value={
                          mapping.kind === "column"
                            ? `column:${mapping.columnId}`
                            : mapping.kind
                        }
                        onValueChange={(value) => {
                          const next = [...mappings];
                          if (value === "name" || value === "group" || value === "skip") {
                            next[index] = { header: mapping.header, kind: value };
                          } else {
                            next[index] = {
                              header: mapping.header,
                              kind: "column",
                              columnId: value.replace("column:", ""),
                            };
                          }
                          setMappings(next);
                        }}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="name">Item name</SelectItem>
                          <SelectItem value="group">Group</SelectItem>
                          <SelectItem value="skip">Skip</SelectItem>
                          {columns.map((column) => (
                            <SelectItem key={column.id} value={`column:${column.id}`}>
                              {column.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>

              {preview.length > 0 && (
                <div className="overflow-x-auto rounded-md border text-xs">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-muted/50">
                        {headers.map((header) => (
                          <th key={header} className="px-2 py-1 text-left font-medium">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.map((row, rowIndex) => (
                        <tr key={rowIndex} className="border-t">
                          {row.map((cell, cellIndex) => (
                            <td key={cellIndex} className="px-2 py-1 max-w-[160px] truncate">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {errors.length > 0 && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm space-y-1 max-h-40 overflow-auto">
              {errors.slice(0, 20).map((error, index) => (
                <p key={`${error.row}-${index}`}>
                  {error.row > 0 ? `Row ${error.row}: ` : ""}
                  {error.message}
                </p>
              ))}
              {errors.length > 20 && <p>…and {errors.length - 20} more</p>}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={pending || !csvText || !groupId || !mappings.some((mapping) => mapping.kind === "name")}
            onClick={handleImport}
          >
            {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
