import { describe, expect, it, vi } from "vitest";
import {
  emailStateOf,
  failureCodeForStatus,
  isWellFormedTicket,
  parseRedeemBody,
  redeemAccountsTicket,
} from "@/lib/accounts/redeem";
import { isAsciiEmail, normalizeEmail, sameEmail } from "@/lib/accounts/email";

const TICKET = "a".repeat(64);
const SUB = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";
const ENV = {
  ACCOUNTS_SUPABASE_URL: "https://nubejeaijuivdhggewkl.supabase.co",
  ACCOUNTS_ANON_KEY: "sb_publishable_test_only",
};

function body(extra: Record<string, unknown> = {}) {
  return {
    sub: SUB,
    email: "Person@Example.com",
    full_name: "Person Example",
    org_id: ORG,
    org_name: "Org",
    org_slug: "org",
    member_role: "member",
    ...extra,
  };
}

function respond(status: number, payload: unknown) {
  return vi.fn(async () =>
    new Response(typeof payload === "string" ? payload : JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    })
  );
}

describe("redeem request", () => {
  it("POSTs to the public edge function with the publishable key and the orbit audience", async () => {
    const fetchImpl = respond(200, body({ email_verified: true }));
    const result = await redeemAccountsTicket(TICKET, { env: ENV, fetchImpl });
    expect(result.ok).toBe(true);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://nubejeaijuivdhggewkl.supabase.co/functions/v1/redeem-sso-ticket");
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("error");
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe(ENV.ACCOUNTS_ANON_KEY);
    expect(headers.Authorization).toBe(`Bearer ${ENV.ACCOUNTS_ANON_KEY}`);
    expect(JSON.parse(String(init.body))).toEqual({ ticket: TICKET, app_slug: "orbit" });
    // Never the database function directly.
    expect(url).not.toMatch(/\/rest\/v1\/rpc\//);
  });

  it("sends nothing when only the retired service-role variable is set", async () => {
    const fetchImpl = respond(200, body());
    const result = await redeemAccountsTicket(TICKET, {
      env: {
        ACCOUNTS_SUPABASE_URL: ENV.ACCOUNTS_SUPABASE_URL,
        ACCOUNTS_SERVICE_ROLE_KEY: "sb_secret_never_sent",
      },
      fetchImpl,
    });
    expect(result).toEqual({ ok: false, code: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("refuses a malformed ticket before any request", async () => {
    const fetchImpl = respond(200, body());
    for (const bad of ["", "short", "has space ".repeat(8), "x".repeat(600), "a/b".repeat(20)]) {
      expect(await redeemAccountsTicket(bad, { env: ENV, fetchImpl })).toEqual({
        ok: false,
        code: "ticket_rejected",
      });
    }
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(isWellFormedTicket(TICKET)).toBe(true);
  });
});

describe("redeem responses", () => {
  it("parses claims, normalizing the email", async () => {
    const result = await redeemAccountsTicket(TICKET, {
      env: ENV,
      fetchImpl: respond(200, body({ email_verified: true, license_status: "trialing" })),
    });
    expect(result).toEqual({
      ok: true,
      claims: expect.objectContaining({
        sub: SUB,
        org_id: ORG,
        email: "person@example.com",
        emailState: "verified",
        license_status: "trialing",
      }),
    });
  });

  it("maps upstream statuses to stable codes without passing upstream text on", async () => {
    const leaky = { error: "redeem failed", detail: "permission denied for table sso_tickets" };
    const cases: [number, string][] = [
      [400, "ticket_rejected"],
      [401, "ticket_rejected"],
      [403, "account_disabled"],
      [404, "accounts_unavailable"],
      [405, "accounts_unavailable"],
      [500, "accounts_unavailable"],
      [502, "accounts_unavailable"],
    ];
    for (const [status, code] of cases) {
      const result = await redeemAccountsTicket(TICKET, { env: ENV, fetchImpl: respond(status, leaky) });
      expect(result).toEqual({ ok: false, code, status });
      expect(JSON.stringify(result)).not.toMatch(/permission denied|redeem failed/);
    }
    expect(failureCodeForStatus(410)).toBe("ticket_rejected");
  });

  it("treats a network failure or timeout as unavailable", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("connect ECONNREFUSED 10.0.0.1:443");
    });
    const result = await redeemAccountsTicket(TICKET, { env: ENV, fetchImpl });
    expect(result).toEqual({ ok: false, code: "accounts_unavailable" });
  });

  it("refuses an unusable 200 body", async () => {
    for (const payload of [
      "not json",
      [],
      body({ sub: "not-a-uuid" }),
      body({ org_id: null }),
      body({ email: "no-at-sign" }),
      body({ email: "a@b@c" }),
      body({ app_slug: "crm" }),
      body({ app: "advisor-iq" }),
    ]) {
      const result = await redeemAccountsTicket(TICKET, { env: ENV, fetchImpl: respond(200, payload) });
      expect(result.ok).toBe(false);
    }
    expect(parseRedeemBody(body({ app_slug: "orbit" }))).not.toBeNull();
  });
});

describe("email verification state", () => {
  it("reads only the explicit email_verified boolean", () => {
    expect(emailStateOf({ email_verified: true })).toBe("verified");
    expect(emailStateOf({ email_verified: false })).toBe("unverified");
    expect(emailStateOf({ email_verified: null })).toBe("unverified");
  });

  it("lets an explicit email_verified win over email_confirmed_at", () => {
    expect(
      emailStateOf({ email_verified: false, email_confirmed_at: "2026-01-01T00:00:00Z" })
    ).toBe("unverified");
  });

  it("ignores email_confirmed_at on its own (Accounts never sends it)", () => {
    expect(emailStateOf({ email_confirmed_at: "2026-10-01T00:00:00Z" })).toBe("unknown");
    expect(emailStateOf({ email_confirmed_at: "" })).toBe("unknown");
  });

  it("does not take a non-boolean as a yes", () => {
    expect(emailStateOf({ email_verified: "true" })).toBe("unverified");
    expect(emailStateOf({ email_verified: 1 })).toBe("unverified");
  });

  it("is unknown when an older Accounts deployment says nothing", () => {
    expect(emailStateOf({})).toBe("unknown");
    expect(parseRedeemBody(body())?.emailState).toBe("unknown");
  });
});

describe("non-ASCII email in the ticket", () => {
  it("keeps a Kelvin sign as non-ASCII instead of folding it to k", () => {
    const claims = parseRedeemBody(body({ email: "\u212Aate@corp.com", email_verified: true }));
    expect(claims?.email).toBe("\u212Aate@corp.com");
    expect(claims?.email).not.toBe("kate@corp.com");
    expect(isAsciiEmail(claims?.email)).toBe(false);
    expect(isAsciiEmail("Kate@corp.com")).toBe(true);
  });
});

describe("email normalisation", () => {
  it("lower-cases ASCII only", () => {
    expect(normalizeEmail("  Person@Example.COM ")).toBe("person@example.com");
    expect(normalizeEmail("\u212Aate@corp.com")).toBe("\u212Aate@corp.com");
    expect(sameEmail("\u212Aate@corp.com", "kate@corp.com")).toBe(false);
    expect(sameEmail("KATE@corp.com", "kate@corp.com")).toBe(true);
  });
});
