import type { Profile } from "@/types/database.types";

export type MemberEmailMap = Map<string, string>;

export function matchPerson(
  raw: string,
  members: Profile[],
  emails: MemberEmailMap = new Map()
): Profile | undefined {
  const needle = raw.trim().toLowerCase();
  if (!needle) return undefined;

  const byEmail = members.find((member) => (emails.get(member.id) || "").toLowerCase() === needle);
  if (byEmail) return byEmail;

  const byName = members.find((member) => (member.full_name || "").trim().toLowerCase() === needle);
  if (byName) return byName;

  const loose = members.find((member) => (member.full_name || "").toLowerCase().includes(needle));
  if (loose && needle.length >= 3) return loose;

  return undefined;
}

export function commentBodyForImport(body: string, authorName?: string, matched?: Profile | null): string {
  const trimmed = body.trim();
  if (!authorName || matched) {
    return trimmed;
  }
  return `Imported from Monday — ${authorName}: ${trimmed}`;
}
