export function normalizeGuestEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function guestAllowedWorkspacePath(pathname: string, workspaceId: string): boolean {
  const base = `/workspaces/${workspaceId}`;
  if (pathname === `${base}/boards` || pathname.startsWith(`${base}/boards/`)) {
    return true;
  }
  const docPrefix = `${base}/docs/`;
  if (!pathname.startsWith(docPrefix)) return false;
  const rest = pathname.slice(docPrefix.length);
  return rest.length > 0 && !rest.includes("/");
}

export function safePostAuthPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/home";
  }
  const path = value.split("?")[0] || "/home";
  if (path.startsWith("/login") || path.startsWith("/signup") || path.startsWith("/auth/")) {
    return "/home";
  }
  return path;
}
