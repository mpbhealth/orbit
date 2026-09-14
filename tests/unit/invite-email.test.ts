import { describe, expect, it } from "vitest";
import {
  UNCONFIGURED_ORBIT_EMAIL,
  unconfiguredTransactionalEmail,
  warningIfEmailNotSent,
} from "@/lib/mail/transactional";

describe("invite email delivery", () => {
  it("treats a missing Resend key as skipped, not a hard failure", () => {
    const result = unconfiguredTransactionalEmail();
    expect(result.sent).toBe(false);
    expect(result.skipped).toBe(true);
    expect(result.reason).toBe(UNCONFIGURED_ORBIT_EMAIL);
  });

  it("keeps the Accounts invite even when Orbit email does not send", () => {
    expect(warningIfEmailNotSent({ sent: true, id: "re_1" })).toBeUndefined();
    expect(
      warningIfEmailNotSent(unconfiguredTransactionalEmail())
    ).toBe(UNCONFIGURED_ORBIT_EMAIL);
  });
});
