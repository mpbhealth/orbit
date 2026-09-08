import { describe, it, expect } from "vitest";
import { envNameForSecret, secretSource } from "@/lib/workspace/app-secrets";

describe("secretSource", () => {
  it("prefers a workspace key over hosting", () => {
    expect(secretSource(true, true)).toBe("workspace");
    expect(secretSource(true, false)).toBe("workspace");
  });

  it("falls back to hosting, then none", () => {
    expect(secretSource(false, true)).toBe("hosting");
    expect(secretSource(false, false)).toBe("none");
  });
});

describe("envNameForSecret", () => {
  it("maps kinds to hosting env names", () => {
    expect(envNameForSecret("openai_api_key")).toBe("OPENAI_API_KEY");
    expect(envNameForSecret("graph_client_id")).toBe("MICROSOFT_GRAPH_CLIENT_ID");
    expect(envNameForSecret("digest_from_email")).toBe("DIGEST_FROM_EMAIL");
  });
});
