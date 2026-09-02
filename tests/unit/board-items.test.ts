import { beforeEach, describe, expect, it, vi } from "vitest";

const query = {
  select: vi.fn(),
  eq: vi.fn(),
  is: vi.fn(),
  order: vi.fn(),
  _result: { data: [] as unknown[], error: null as { message: string } | null },
  then(
    onFulfilled?: (value: { data: unknown[]; error: { message: string } | null }) => unknown,
    onRejected?: (reason: unknown) => unknown
  ) {
    return Promise.resolve(this._result).then(onFulfilled, onRejected);
  },
};

query.select.mockReturnValue(query);
query.eq.mockReturnValue(query);
query.is.mockReturnValue(query);
query.order.mockReturnValue(query);

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn(() => query),
  })),
}));

import { getBoardItems } from "@/lib/db/items";

describe("getBoardItems", () => {
  beforeEach(() => {
    query.is.mockClear();
    query._result = { data: [], error: null };
  });

  it("filters top-level items with parent_id IS NULL (D-004)", async () => {
    const items = await getBoardItems("board-1");
    expect(items).toEqual([]);
    expect(query.is).toHaveBeenCalledWith("deleted_at", null);
    expect(query.is).toHaveBeenCalledWith("parent_id", null);
  });

  it("throws when the list query fails instead of returning an empty board", async () => {
    query._result = {
      data: [],
      error: { message: "column parent_id does not exist" },
    };
    await expect(getBoardItems("board-1")).rejects.toThrow(/parent_id does not exist/);
  });
});
