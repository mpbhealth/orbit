"use client";

import { useEffect } from "react";

/**
 * Hub Open mints a ticket and lands here as `#ticket=…`.
 * Orbit redeems on `/auth/sso?ticket=` (server route, through Accounts' public
 * redeem-sso-ticket function; Orbit holds no Accounts service key).
 */
export default function SsoCallbackPage() {
  useEffect(() => {
    const raw = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
    const ticket = new URLSearchParams(raw).get("ticket");
    window.history.replaceState({}, document.title, window.location.pathname);
    if (!ticket) {
      window.location.replace("/login?error=missing_sso_ticket");
      return;
    }
    window.location.replace(`/auth/sso?ticket=${encodeURIComponent(ticket)}`);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050505] text-sm text-white/60">
      Signing you in to Orbit…
    </div>
  );
}
