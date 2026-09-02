import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => {
    throw new Error("engine failed");
  }),
}));

vi.mock("@/lib/automations/engine", () => ({
  evaluateAutomation: vi.fn(async () => {
    throw new Error("evaluate failed");
  }),
  executeAutomation: vi.fn(async () => {
    throw new Error("execute failed");
  }),
}));

vi.mock("@/lib/db/webhooks", () => ({
  dispatchWebhookEvent: vi.fn(async () => {
    throw new Error("webhook failed");
  }),
}));

import { dispatchWorkspaceEvent } from "@/lib/events/dispatch";

describe("dispatchWorkspaceEvent", () => {
  it("does not throw when the engine fails", async () => {
    await expect(
      dispatchWorkspaceEvent({
        type: "item_created",
        workspaceId: "11111111-1111-1111-1111-111111111111",
        boardId: "22222222-2222-2222-2222-222222222222",
        itemId: "33333333-3333-3333-3333-333333333333",
      })
    ).resolves.toBeUndefined();
  });
});
