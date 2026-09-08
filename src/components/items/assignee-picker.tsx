"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Profile } from "@/types/database.types";

interface AssigneePickerProps {
  value: string | null | undefined;
  members: Profile[];
  onChange: (userId: string | null) => void;
  disabled?: boolean;
}

export function AssigneePicker({
  value,
  members,
  onChange,
  disabled,
}: AssigneePickerProps) {
  const selectedMember = members.find((m) => m.id === value);

  return (
    <Select
      value={value || "__unassigned__"}
      onValueChange={(v) => onChange(v === "__unassigned__" ? null : v)}
      disabled={disabled}
    >
      <SelectTrigger className="h-9">
        <SelectValue placeholder="Unassigned">
          {selectedMember && (
            <div className="flex items-center gap-2">
              <Avatar className="h-5 w-5">
                <AvatarImage src={selectedMember.avatar_url || undefined} />
                <AvatarFallback className="text-[10px]">
                  {selectedMember.full_name?.slice(0, 2).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{selectedMember.full_name}</span>
            </div>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__unassigned__">Unassigned</SelectItem>
        {members.map((member) => (
          <SelectItem key={member.id} value={member.id}>
            <div className="flex items-center gap-2">
              <Avatar className="h-5 w-5">
                <AvatarImage src={member.avatar_url || undefined} />
                <AvatarFallback className="text-[10px]">
                  {member.full_name?.slice(0, 2).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
              <span>{member.full_name}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

