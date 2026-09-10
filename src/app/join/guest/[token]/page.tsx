import Link from "next/link";
import { redirect } from "next/navigation";
import { acceptBoardGuestAction } from "@/lib/actions/guests";
import { requireUser } from "@/lib/auth/tenant";
import { APP } from "@/lib/nav";
import { Button } from "@/components/ui/button";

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
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">Guest invite</h1>
      <p className="text-sm text-muted-foreground">
        {result.error || "This invite could not be accepted."}
      </p>
      <Button asChild>
        <Link href={APP.home}>Go home</Link>
      </Button>
    </div>
  );
}
