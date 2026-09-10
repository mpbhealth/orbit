"use client";

import { useState, useEffect } from "react";
import { Loader2, Lock, Unlock, Columns } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  getColumnRestrictionsAction,
  removeColumnRestrictionAction,
  setColumnRestrictionAction,
} from "@/lib/actions/permissions";
import type { BoardColumn, ColumnRestriction } from "@/types/database.types";

interface ColumnPermissionsProps {
  boardId: string;
  columns: BoardColumn[];
  canManage: boolean;
}

type Role = "admin" | "member" | "viewer";

const ROLES: { value: Role; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "member", label: "Member" },
  { value: "viewer", label: "Viewer" },
];

export function ColumnPermissions({
  boardId,
  columns,
  canManage,
}: ColumnPermissionsProps) {
  const [restrictions, setRestrictions] = useState<Array<ColumnRestriction & { column_name?: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedColumn, setSelectedColumn] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<Role>("member");

  useEffect(() => {
    fetchRestrictions();
  }, [boardId]);

  const fetchRestrictions = async () => {
    setIsLoading(true);
    const data = await getColumnRestrictionsAction(boardId);
    setRestrictions(data);
    setIsLoading(false);
  };

  const handleAddRestriction = async () => {
    if (!selectedColumn || !selectedRole) return;

    await setColumnRestrictionAction(boardId, selectedColumn, selectedRole, {
      can_view: true,
      can_edit: false,
    });
    await fetchRestrictions();
    setSelectedColumn("");
    setSelectedRole("member");
  };

  const handleUpdateRestriction = async (
    columnId: string,
    role: Role,
    key: "can_view" | "can_edit",
    value: boolean
  ) => {
    const restriction = restrictions.find(
      (r) => r.column_id === columnId && r.role === role
    );
    if (!restriction) return;

    await setColumnRestrictionAction(boardId, columnId, role, {
      can_view: key === "can_view" ? value : restriction.can_view,
      can_edit: key === "can_edit" ? value : restriction.can_edit,
    });
    await fetchRestrictions();
  };

  const handleRemoveRestriction = async (columnId: string, role: Role) => {
    await removeColumnRestrictionAction(boardId, columnId, role);
    await fetchRestrictions();
  };

  // Group restrictions by column
  const restrictionsByColumn = restrictions.reduce((acc, r) => {
    if (!acc[r.column_id]) {
      acc[r.column_id] = [];
    }
    acc[r.column_id].push(r);
    return acc;
  }, {} as Record<string, Array<ColumnRestriction & { column_name?: string }>>);

  const columnMap = Object.fromEntries(columns.map((c) => [c.id, c]));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Columns className="h-5 w-5" />
          Column Permissions
        </CardTitle>
        <CardDescription>
          Restrict who can view or edit specific columns based on their role.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Add restriction */}
        {canManage && (
          <div className="flex items-center gap-2">
            <Select value={selectedColumn} onValueChange={setSelectedColumn}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select column" />
              </SelectTrigger>
              <SelectContent>
                {columns.map((column) => (
                  <SelectItem key={column.id} value={column.id}>
                    {column.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as Role)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((role) => (
                  <SelectItem key={role.value} value={role.value}>
                    {role.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleAddRestriction}
              disabled={!selectedColumn}
            >
              Add Restriction
            </Button>
          </div>
        )}

        {/* Restrictions list */}
        {Object.keys(restrictionsByColumn).length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No column restrictions. All roles have full access to all columns.
          </p>
        ) : (
          <div className="space-y-4">
            {Object.entries(restrictionsByColumn).map(([columnId, colRestrictions]) => {
              const column = columnMap[columnId];
              if (!column) return null;

              return (
                <div key={columnId} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-xs">
                      {column.type}
                    </Badge>
                    <span className="font-medium">{column.name}</span>
                  </div>

                  <div className="space-y-2">
                    {colRestrictions.map((restriction) => (
                      <div
                        key={`${restriction.column_id}-${restriction.role}`}
                        className="flex items-center justify-between py-2 px-3 bg-muted/50 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="capitalize">
                            {restriction.role}
                          </Badge>
                          {!restriction.can_view && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Lock className="h-3 w-3" /> Hidden
                            </span>
                          )}
                          {restriction.can_view && !restriction.can_edit && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Unlock className="h-3 w-3" /> Read-only
                            </span>
                          )}
                        </div>

                        {canManage && (
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                              <Label className="text-xs">View</Label>
                              <Switch
                                checked={restriction.can_view}
                                onCheckedChange={(v) =>
                                  handleUpdateRestriction(
                                    columnId,
                                    restriction.role as Role,
                                    "can_view",
                                    v
                                  )
                                }
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <Label className="text-xs">Edit</Label>
                              <Switch
                                checked={restriction.can_edit}
                                onCheckedChange={(v) =>
                                  handleUpdateRestriction(
                                    columnId,
                                    restriction.role as Role,
                                    "can_edit",
                                    v
                                  )
                                }
                              />
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                handleRemoveRestriction(columnId, restriction.role as Role)
                              }
                            >
                              Remove
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

