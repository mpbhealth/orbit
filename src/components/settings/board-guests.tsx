"use client";

import { useEffect, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  inviteBoardGuestAction,
  listBoardGuestsAction,
  revokeBoardGuestAction,
} from "@/lib/actions/guests";
import { toast } from "@/lib/hooks/use-toast";
import type { BoardGuest } from "@/types/database.types";

export function BoardGuests({ boardId, canManage }: { boardId: string; canManage: boolean }) {
  const [guests, setGuests] = useState<BoardGuest[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);

  const refresh = async () => {
    setLoading(true);
    setGuests(await listBoardGuestsAction(boardId));
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
  }, [boardId]);

  const invite = async () => {
    setPending(true);
    const result = await inviteBoardGuestAction(boardId, email);
    setPending(false);
    if (!result.success) {
      toast({ title: result.error || "Could not invite guest", variant: "destructive" });
      return;
    }
    setEmail("");
    toast({ title: "Guest invite sent" });
    await refresh();
  };

  const revoke = async (guestId: string) => {
    const result = await revokeBoardGuestAction(guestId);
    if (!result.success) {
      toast({ title: result.error || "Could not revoke guest", variant: "destructive" });
      return;
    }
    await refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Board guests
        </CardTitle>
        <CardDescription>
          Email-only access to this board. Guests are not workspace members and cannot edit.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {canManage && (
          <div className="flex gap-2">
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="guest@example.com"
            />
            <Button type="button" onClick={() => void invite()} disabled={pending || !email.trim()}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Invite"}
            </Button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : guests.length === 0 ? (
          <p className="text-sm text-muted-foreground">No guests on this board.</p>
        ) : (
          <ul className="space-y-2">
            {guests.map((guest) => (
              <li key={guest.id} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{guest.email}</p>
                  <Badge variant="secondary" className="mt-1">
                    {guest.accepted_at ? "Accepted" : "Pending"}
                  </Badge>
                </div>
                {canManage && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void revoke(guest.id)}>
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
