/** Same-origin path only. Rejects protocol-relative and scheme-bearing values. */
export function isSafeInternalPath(next: string | null | undefined): next is string {
  if (!next) return false;
  if (!next.startsWith("/")) return false;
  if (next.startsWith("//") || next.startsWith("/\\")) return false;
  if (next.includes("\\") || next.includes("://")) return false;
  return true;
}

export function safeInternalPath(next: string | null | undefined, fallback = "/home"): string {
  return isSafeInternalPath(next) ? next : fallback;
}
