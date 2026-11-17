"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { NAV } from "@/components/marketing/landing-content";
import styles from "@/components/marketing/landing.module.css";

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <div className={styles.navWrap}>
      <nav className={styles.nav} aria-label="Primary">
        <Link href="/" className={styles.brand} aria-label="ARYX Orbit home">
          <AryxLogo size="sm" variant="light" priority />
        </Link>
        <div className={styles.navLinks}>
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className={styles.navLink}>
              {item.label}
            </a>
          ))}
        </div>
        <Link href="/login" className={styles.signIn}>
          Sign in
        </Link>
        <Link href="/signup" className={`${styles.primary} ${styles.desktopOnly}`}>
          Start free trial
          <span className={styles.primaryArrow} aria-hidden="true">
            →
          </span>
        </Link>
        <button
          ref={buttonRef}
          type="button"
          className={styles.menuButton}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
          <span className={styles.srOnly}>{open ? "Close menu" : "Open menu"}</span>
        </button>
      </nav>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          className={styles.mobilePanel}
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
        >
          {NAV.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <Link href="/login" onClick={() => setOpen(false)}>
            Sign in
          </Link>
          <Link href="/signup" className={styles.primary} onClick={() => setOpen(false)}>
            Start free trial
            <span className={styles.primaryArrow} aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}
