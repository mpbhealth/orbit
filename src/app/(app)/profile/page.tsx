import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/actions/auth";
import { Header } from "@/components/layout/header";
import { ProfileForm } from "@/components/profile/profile-form";
import { APP } from "@/lib/nav";

export default async function ProfilePage() {
  const user = await getUser();
  if (!user) {
    redirect(APP.login);
  }

  const profile = await getCurrentProfile();

  return (
    <div className="flex h-full flex-col">
      <Header breadcrumbs={[{ label: "Profile" }]} />
      <div className="flex-1 overflow-auto p-6">
        <ProfileForm
          email={user.email ?? ""}
          fullName={profile?.full_name ?? user.user_metadata?.full_name ?? ""}
          avatarUrl={profile?.avatar_url ?? user.user_metadata?.avatar_url ?? ""}
        />
      </div>
    </div>
  );
}
