import { getUser } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { listMailAccounts, listMailMessages } from "@/lib/actions/mail";
import { MailContent } from "./MailContent";
import { PageBackBar } from "@/components/layout/page-back-button";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export const metadata = {
  title: "Mail | ARYX Orbit",
  description: "Connected Outlook inbox and Gmail send",
};

export default async function MailPage({ params }: PageProps) {
  const { workspaceId } = await params;
  const user = await getUser();
  if (!user) redirect("/login");

  const [{ accounts, graphReady, gmailReady }, messages] = await Promise.all([
    listMailAccounts(workspaceId),
    listMailMessages(workspaceId),
  ]);

  return (
    <div className="flex h-full flex-col">
      <PageBackBar />
      <div className="min-h-0 flex-1">
        <MailContent
          workspaceId={workspaceId}
          accounts={accounts}
          messages={messages}
          graphReady={graphReady}
          gmailReady={gmailReady}
        />
      </div>
    </div>
  );
}
