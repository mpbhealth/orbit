"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/lib/hooks/use-toast";
import { updateProfile } from "@/lib/actions/auth";
import { APP } from "@/lib/nav";

interface ProfileFormProps {
  email: string;
  fullName: string;
  avatarUrl: string;
}

export function ProfileForm({ email, fullName, avatarUrl }: ProfileFormProps) {
  const router = useRouter();
  const [name, setName] = useState(fullName);
  const [avatar, setAvatar] = useState(avatarUrl);
  const [isSaving, setIsSaving] = useState(false);

  const initials = (name || email || "?").slice(0, 2).toUpperCase();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    const formData = new FormData();
    formData.set("fullName", name.trim());
    formData.set("avatarUrl", avatar.trim());
    const result = await updateProfile(formData);
    setIsSaving(false);
    if (!result.success) {
      toast({
        title: "Could not save profile",
        description: result.error,
        variant: "destructive",
      });
      return;
    }
    toast({ title: "Profile updated" });
    router.refresh();
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="max-w-xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Your profile
          </CardTitle>
          <CardDescription>
            This name and photo appear in the sidebar, comments, and assignments.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={avatar || undefined} alt={name || email} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="text-sm text-muted-foreground">
              Paste an image URL. File upload is not available yet.
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              name="fullName"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
              maxLength={120}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="avatarUrl">Avatar URL</Label>
            <Input
              id="avatarUrl"
              name="avatarUrl"
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={avatar}
              onChange={(event) => setAvatar(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={email} readOnly disabled />
            <p className="text-sm text-muted-foreground">
              To change your password, use{" "}
              <Link href={APP.forgotPassword} className="text-primary hover:underline">
                reset password
              </Link>
              .
            </p>
          </div>

          <Button type="submit" disabled={isSaving || name.trim().length < 2}>
            {isSaving ? "Saving…" : "Save profile"}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
