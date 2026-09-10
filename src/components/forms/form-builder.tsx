"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  GripVertical,
  Link,
  Eye,
  Save,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { useToast } from "@/lib/hooks/use-toast";
import { generateSlug } from "@/lib/utils/slug";
import { boardFormsPath, publicFormPath } from "@/lib/nav";
import type { PublicForm, BoardColumn, BoardGroup, Profile } from "@/types/database.types";

interface FormField {
  id: string;
  key: string;
  label: string;
  type: "text" | "number" | "date" | "checkbox" | "textarea" | "select" | "email" | "phone";
  column_key?: string;
  required: boolean;
  placeholder?: string;
  options?: { label: string; value: string }[];
}

interface FormBuilderProps {
  workspaceId?: string;
  boardId: string;
  columns: BoardColumn[];
  groups: BoardGroup[];
  members: Profile[];
  existingForm?: PublicForm;
}

export function FormBuilder({
  workspaceId,
  boardId,
  columns,
  groups,
  members,
  existingForm,
}: FormBuilderProps) {
  const router = useRouter();
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: existingForm?.name || "",
    description: existingForm?.description || "",
    slug: existingForm?.slug || "",
    is_enabled: existingForm?.is_enabled ?? true,
    requires_captcha: existingForm?.requires_captcha ?? false,
    thank_you_message: existingForm?.thank_you_message || "Thank you for your submission!",
    target_group_id: existingForm?.target_group_id || "",
    default_assignee_id: existingForm?.default_assignee_id || "",
  });

  const [fields, setFields] = useState<FormField[]>(
    (existingForm?.fields as unknown as FormField[]) || [
      {
        id: crypto.randomUUID(),
        key: "name",
        label: "Name",
        type: "text",
        column_key: "",
        required: true,
      },
    ]
  );

  const handleAddField = () => {
    setFields([
      ...fields,
      {
        id: crypto.randomUUID(),
        key: `field_${fields.length + 1}`,
        label: `Field ${fields.length + 1}`,
        type: "text",
        column_key: "",
        required: false,
      },
    ]);
  };

  const handleRemoveField = (id: string) => {
    setFields(fields.filter((f) => f.id !== id));
  };

  const handleUpdateField = (id: string, updates: Partial<FormField>) => {
    setFields(
      fields.map((f) => (f.id === id ? { ...f, ...updates } : f))
    );
  };

  const handleGenerateSlug = () => {
    if (formData.name) {
      setFormData({
        ...formData,
        slug: generateSlug(formData.name),
      });
    }
  };

  const handleSave = async () => {
    if (!user) return;

    if (!formData.name || !formData.slug || fields.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields and add at least one form field.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      if (existingForm) {
        // Update existing form
        const { error } = await supabase
          .from("public_forms")
          .update({
            name: formData.name,
            description: formData.description || null,
            slug: formData.slug,
            fields: fields as unknown as any,
            is_enabled: formData.is_enabled,
            requires_captcha: formData.requires_captcha,
            thank_you_message: formData.thank_you_message,
            target_group_id: formData.target_group_id || null,
            default_assignee_id: formData.default_assignee_id || null,
          })
          .eq("id", existingForm.id);

        if (error) throw error;

        toast({ title: "Form updated successfully" });
        router.refresh();
      } else {
        // Create new form
        const { error } = await supabase.from("public_forms").insert({
          board_id: boardId,
          name: formData.name,
          description: formData.description || null,
          slug: formData.slug,
          fields: fields as unknown as any,
          is_enabled: formData.is_enabled,
          requires_captcha: formData.requires_captcha,
          thank_you_message: formData.thank_you_message,
          target_group_id: formData.target_group_id || null,
          default_assignee_id: formData.default_assignee_id || null,
          created_by: user.id,
        });

        if (error) throw error;

        toast({ title: "Form created successfully" });
        if (workspaceId) {
          router.push(boardFormsPath(workspaceId, boardId));
        } else {
          router.back();
        }
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }

    setIsLoading(false);
  };

  const publicUrl = formData.slug
    ? `${typeof window !== "undefined" ? window.location.origin : ""}${publicFormPath(formData.slug)}`
    : null;

  return (
    <div className="space-y-6">
      {/* Form Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Form Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Form Name *</Label>
              <Input
                placeholder="Contact Form"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
              />
            </div>

            <div className="space-y-2">
              <Label>URL Slug *</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="contact-form"
                  value={formData.slug}
                  onChange={(e) =>
                    setFormData({ ...formData, slug: e.target.value })
                  }
                />
                <Button
                  variant="outline"
                  onClick={handleGenerateSlug}
                  type="button"
                >
                  Generate
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              placeholder="Enter a description for your form..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              rows={2}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Target Group</Label>
              <Select
                value={formData.target_group_id}
                onValueChange={(v) =>
                  setFormData({ ...formData, target_group_id: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Default group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Default group</SelectItem>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Default Assignee</Label>
              <Select
                value={formData.default_assignee_id}
                onValueChange={(v) =>
                  setFormData({ ...formData, default_assignee_id: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="No assignee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No assignee</SelectItem>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.full_name || "Unknown"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Thank You Message</Label>
            <Textarea
              placeholder="Thank you for your submission!"
              value={formData.thank_you_message}
              onChange={(e) =>
                setFormData({ ...formData, thank_you_message: e.target.value })
              }
              rows={2}
            />
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Switch
                checked={formData.is_enabled}
                onCheckedChange={(v) =>
                  setFormData({ ...formData, is_enabled: v })
                }
              />
              <Label>Form Enabled</Label>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={formData.requires_captcha}
                onCheckedChange={(v) =>
                  setFormData({ ...formData, requires_captcha: v })
                }
              />
              <Label>Require CAPTCHA</Label>
            </div>
          </div>

          {publicUrl && (
            <div className="p-3 rounded-lg bg-muted flex items-center gap-2">
              <Link className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Public URL:</span>
              <code className="text-sm font-mono flex-1 truncate">
                {publicUrl}
              </code>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open(publicUrl, "_blank")}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Form Fields */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Form Fields</CardTitle>
          <Button variant="outline" size="sm" onClick={handleAddField}>
            <Plus className="h-4 w-4 mr-2" />
            Add Field
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="flex items-start gap-3 p-4 rounded-lg border bg-muted/30"
            >
              <div className="pt-2 text-muted-foreground cursor-grab">
                <GripVertical className="h-5 w-5" />
              </div>

              <div className="flex-1 grid gap-4 md:grid-cols-4">
                <div className="space-y-2">
                  <Label>Label</Label>
                  <Input
                    value={field.label}
                    onChange={(e) =>
                      handleUpdateField(field.id, { label: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select
                    value={field.type}
                    onValueChange={(v) =>
                      handleUpdateField(field.id, {
                        type: v as FormField["type"],
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text</SelectItem>
                      <SelectItem value="textarea">Text Area</SelectItem>
                      <SelectItem value="number">Number</SelectItem>
                      <SelectItem value="date">Date</SelectItem>
                      <SelectItem value="checkbox">Checkbox</SelectItem>
                      <SelectItem value="select">Select / Status</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="phone">Phone</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Map to Column</Label>
                  <Select
                    value={field.column_key || ""}
                    onValueChange={(v) => {
                      const column = columns.find((entry) => entry.key === v);
                      const options =
                        column &&
                        column.config &&
                        typeof column.config === "object" &&
                        !Array.isArray(column.config)
                          ? ((column.config as { options?: Array<{ id: string; label: string }> }).options ?? []).map(
                              (option) => ({ label: option.label, value: option.id })
                            )
                          : undefined;
                      handleUpdateField(field.id, {
                        column_key: v || undefined,
                        options,
                        type:
                          column?.type === "status" || column?.type === "dropdown"
                            ? "select"
                            : column?.type === "email"
                              ? "email"
                              : column?.type === "phone"
                                ? "phone"
                                : field.type,
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">None</SelectItem>
                      {columns.map((col) => (
                        <SelectItem key={col.id} value={col.key}>
                          {col.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex items-center gap-2 flex-1">
                    <Switch
                      checked={field.required}
                      onCheckedChange={(v) =>
                        handleUpdateField(field.id, { required: v })
                      }
                    />
                    <Label className="text-sm">Required</Label>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    onClick={() => handleRemoveField(field.id)}
                    disabled={fields.length === 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={isLoading}>
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {existingForm ? "Save Changes" : "Create Form"}
        </Button>
        <Button variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </div>
  );
}


