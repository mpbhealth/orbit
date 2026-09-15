import { redirect } from "next/navigation";
import { acceptBoardGuestAction } from "@/lib/actions/guests";
import { requireUser } from "@/lib/auth/tenant";
import { APP } from "@/lib/nav";
import { JoinInviteView } from "./join-invite-view";

interface JoinGuestPageProps {
  params: Promise<{ token: string }>;
}

export default async function JoinGuestPage({ params }: JoinGuestPageProps) {
  const { token } = await params;
  const decoded = decodeURIComponent(token);
  const auth = await requireUser();
  if (!auth.ok) {
    redirect(`${APP.login}?redirect=${encodeURIComponent(`/join/guest/${encodeURIComponent(decoded)}`)}`);
  }

  const result = await acceptBoardGuestAction(decoded);
  if (result.success && result.data) {
    redirect(result.data.href);
  }

  return (
    <JoinInviteView message={result.error || "This invite could not be accepted."} />
  );
}
