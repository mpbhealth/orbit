"use client";

import { useState, useTransition } from "react";
import { UserPlus, Mail, Shield, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/lib/hooks/use-toast";
import { inviteMember } from "@/lib/actions/workspaces";

interface InviteMemberDialogProps {
  workspaceId: string;
  /** Optional trigger button - if not provided, uses default button */
  trigger?: React.ReactNode;
  /** Callback when a member is successfully invited */
  onInvited?: () => void;
}

type InviteRole = "admin" | "member" | "viewer";

const ROLE_OPTIONS: { value: InviteRole; label: string; description: string }[] = [
  {
    value: "admin",
    label: "Admin",
    description: "Can manage workspace settings and members",
  },
  {
    value: "member",
    label: "Member",
    description: "Can create and edit boards and items",
  },
  {
    value: "viewer",
    label: "Viewer",
    description: "Can view boards but not edit",
  },
];

/**
 * Dialog for inviting new members to a workspace
 * Uses the existing inviteMember server action
 */
export function InviteMemberDialog({
  workspaceId,
  trigger,
  onInvited,
}: InviteMemberDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("member");
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim()) {
      toast({
        title: "Email required",
        description: "Please enter the email address of the person to invite.",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("workspaceId", workspaceId);
    formData.append("email", email.trim());
    formData.append("role", role);

    startTransition(async () => {
      const result = await inviteMember(formData);

      if (result.success) {
        toast({
          title: "Invite created",
          description: result.warning
            ? `${email} is pending as ${role}. ${result.warning}`
            : `${email} will get access as ${role} when they open Orbit from ARYX Accounts.`,
        });
        setEmail("");
        setRole("member");
        setOpen(false);
        onInvited?.();
      } else {
        toast({
          title: "Failed to invite member",
          description: result.error || "Please try again.",
          variant: "destructive",
        });
      }
    });
  };

  const resetForm = () => {
    setEmail("");
    setRole("member");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        setOpen(newOpen);
        if (!newOpen) resetForm();
      }}
    >
      <DialogTrigger asChild>
        {trigger || (
          <Button className="gap-2">
            <UserPlus className="h-4 w-4" />
            Invite Member
          </Button>
        )}
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Invite Team Member
          </DialogTitle>
          <DialogDescription>
            We email them a pending invite. They sign in at ARYX Accounts and open
            Orbit, then their workspace access becomes active.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          {/* Email Input */}
          <div className="space-y-2">
            <Label htmlFor="email" className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              Email Address
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="colleague@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isPending}
              className="h-10"
            />
          </div>

          {/* Role Select */}
          <div className="space-y-2">
            <Label htmlFor="role" className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              Role
            </Label>
            <Select
              value={role}
              onValueChange={(value: InviteRole) => setRole(value)}
              disabled={isPending}
            >
              <SelectTrigger id="role" className="h-10">
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex flex-col">
                      <span className="font-medium">{option.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Info box */}
          <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
            <p>
              They do not need an Orbit login first. They join when they open Orbit
              from ARYX Accounts with this email. If they are not yet in your ARYX
              organization, also invite them there with Orbit access.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !email.trim()}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Inviting...
                </>
              ) : (
                <>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Send Invite
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

