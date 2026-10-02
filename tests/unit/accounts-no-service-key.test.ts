import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Orbit must hold no ARYX Accounts privileged credential. These checks keep a
 * future change from quietly reading the retired key again or calling the
 * ticket-redeem database function directly.
 */
const SRC = path.resolve(__dirname, "../../src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|js|mjs)$/.test(name) ? [full] : [];
  });
}

const files = sourceFiles(SRC).map((file) => ({
  file: path.relative(SRC, file),
  text: readFileSync(file, "utf8"),
}));

describe("no ARYX Accounts service key in Orbit", () => {
  it("never reads ACCOUNTS_SERVICE_ROLE_KEY's value", () => {
    const reads = files.filter(({ text }) =>
      /(process\.)?env(\.|\[\s*["'`])ACCOUNTS_SERVICE_ROLE_KEY/.test(text)
    );
    expect(reads.map((f) => f.file)).toEqual([]);
  });

  it("never calls redeem_sso_ticket directly", () => {
    const callers = files.filter(({ text }) => /rpc\(\s*["'`]redeem_sso_ticket/.test(text));
    expect(callers.map((f) => f.file)).toEqual([]);
  });

  it("never builds an Accounts client from a service-role key", () => {
    const callers = files.filter(({ text }) =>
      /ACCOUNTS_SUPABASE_URL[\s\S]{0,200}createClient\(|createClient\([^)]*ACCOUNTS_/.test(text)
    );
    expect(callers.map((f) => f.file)).toEqual([]);
  });
});
