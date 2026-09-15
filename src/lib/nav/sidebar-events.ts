export const SIDEBAR_MORE_EVENT = "orbit-sidebar-more";
export const SIDEBAR_FAVORITES_EVENT = "orbit-sidebar-favorites";

export function requestSidebarMore() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SIDEBAR_MORE_EVENT));
}

export function requestSidebarFavorites() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SIDEBAR_FAVORITES_EVENT));
}

export function isWorkspaceMorePath(pathname: string): boolean {
  return /\/(docs|recycle-bin|announcements|messages|mail|quicklinks|dashboard|saved-views|automations|calendar|templates|import|admin|webhooks|settings)(\/|$)/.test(
    pathname
  );
}
