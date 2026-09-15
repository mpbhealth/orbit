"use client";

import Link from "next/link";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { Button } from "@/components/ui/button";
import { APP } from "@/lib/nav";

export function JoinInviteView({ message }: { message: string }) {
  return (
    <LearnSpot id="join.share" className="block">
      <div
        className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-4 p-6"
        data-tour="join-share"
      >
        <h1 className="text-2xl font-bold">Guest invite</h1>
        <p className="text-sm text-muted-foreground">{message}</p>
        <Button asChild>
          <Link href={APP.home}>Go home</Link>
        </Button>
      </div>
    </LearnSpot>
  );
}
