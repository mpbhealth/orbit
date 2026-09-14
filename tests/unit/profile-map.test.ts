import { describe, expect, it } from "vitest";
import { uniqueNonEmptyIds } from "@/lib/db/profile-map";

describe("uniqueNonEmptyIds", () => {
  it("drops blanks and de-dupes before a profiles.in() lookup", () => {
    expect(uniqueNonEmptyIds([null, "", "a", "b", "a", undefined])).toEqual(["a", "b"]);
    expect(uniqueNonEmptyIds([])).toEqual([]);
  });
});
