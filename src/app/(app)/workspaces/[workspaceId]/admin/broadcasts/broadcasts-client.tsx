"use client";

import { useRouter } from "next/navigation";
import { BroadcastManager } from "@/components/broadcasts";
import { Broadcast } from "@/types/station.types";
import { Header } from "@/components/layout/header";
import { LearnSpot } from "@/components/learn/LearnSpot";

interface BroadcastsClientProps {
  workspaceId: string;
  broadcasts: Broadcast[];
}

export function BroadcastsClient({ workspaceId, broadcasts }: BroadcastsClientProps) {
  const router = useRouter();

  const handleBroadcastsChange = () => {
    router.refresh();
  };

  return (
    <div className="flex flex-col h-full">
      <Header title="Broadcast Management" />
      <LearnSpot id="announce.write" className="block flex-1">
      <div className="flex-1 p-6 overflow-auto" data-tour="broadcasts-page">
        <BroadcastManager
          workspaceId={workspaceId}
          broadcasts={broadcasts}
          onBroadcastsChange={handleBroadcastsChange}
        />
      </div>
      </LearnSpot>
    </div>
  );
}

