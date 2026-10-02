/**
 * Email identity helpers for ARYX Accounts sign-in and invitations.
 *
 * Two addresses are the same identity only when they are equal after trimming
 * and lower-casing. Nothing here pattern-matches: a PostgREST `ilike` treats
 * `_` and `%` as wildcards, so `a_b@x.com` would also match `axb@x.com`.
 *
 * Pure: no Next, Supabase or env access.
 */

/** Longest address RFC 5321 allows; anything longer is refused. */
const MAX_EMAIL_LENGTH = 320;

/**
 * Trim and lower-case ASCII letters only. Unicode case folding is NOT used:
 * `toLowerCase()` maps some non-ASCII characters onto ASCII ones (the Kelvin
 * sign U+212A becomes "k"), which would let `\u212Aate@corp.com` pass as
 * `kate@corp.com`. A non-ASCII address therefore stays non-ASCII here and is
 * refused by `isAsciiEmail` wherever a link would be made.
 */
export function normalizeEmail(value: unknown): string {
  return typeof value === "string"
    ? value.trim().replace(/[A-Z]+/g, (letters) => letters.toLowerCase())
    : "";
}

/** True when both are non-empty and equal after trim + lower-case. */
export function sameEmail(a: unknown, b: unknown): boolean {
  const x = normalizeEmail(a);
  return x !== "" && x === normalizeEmail(b);
}

/**
 * Printable ASCII only. A non-ASCII address can render like a different one
 * (homoglyphs), so it is never linked to an existing account automatically.
 */
export function isAsciiEmail(value: unknown): boolean {
  // Checked on the raw (trimmed) value, never on a case-folded one.
  const email = typeof value === "string" ? value.trim() : "";
  return email !== "" && /^[\x21-\x7e]+$/.test(email);
}

/** A plausible single address: one `@`, something on both sides, bounded. */
export function isPlausibleEmail(value: unknown): boolean {
  const email = normalizeEmail(value);
  if (!email || email.length > MAX_EMAIL_LENGTH) return false;
  const at = email.indexOf("@");
  return at > 0 && at === email.lastIndexOf("@") && at < email.length - 1 && !/\s/.test(email);
}

/**
 * Escape a value for a LIKE / ILIKE pattern so it matches literally.
 * Used only to narrow a query; callers still compare with `sameEmail`.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
