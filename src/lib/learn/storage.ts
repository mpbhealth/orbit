export const LEARN_MODE_STORAGE_KEY = "orbit.learn_mode";

export function readStoredLearnMode(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LEARN_MODE_STORAGE_KEY);
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch {
    return null;
  }
  return null;
}

export function writeStoredLearnMode(enabled: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEARN_MODE_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Ignore quota / private-mode failures.
  }
}
