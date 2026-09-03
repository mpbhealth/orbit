import { describe, expect, it } from "vitest";
import { buildTemplateUpdate } from "@/lib/utils/templates";

describe("buildTemplateUpdate", () => {
  it("shapes the template update payload with reindexed positions", () => {
    const payload = buildTemplateUpdate({
      name: "  Sprint board  ",
      description: "  Weekly planning  ",
      json: {
        groups: [
          { name: " Doing ", color: "#f59e0b", position: 9 },
          { name: "Done", color: "#10b981", position: 3 },
        ],
        columns: [
          { key: "status", name: " Status ", type: "status", config: { options: [] }, position: 4 },
        ],
        sampleItems: [{ name: " Kickoff ", groupIndex: 8, cells: { status: "todo" } }],
      },
    });

    expect(payload).toEqual({
      name: "Sprint board",
      description: "Weekly planning",
      template_json: {
        groups: [
          { name: "Doing", color: "#f59e0b", position: 0 },
          { name: "Done", color: "#10b981", position: 1 },
        ],
        columns: [
          { key: "status", name: "Status", type: "status", config: { options: [] }, position: 0 },
        ],
        sampleItems: [{ name: "Kickoff", groupIndex: 1, cells: { status: "todo" } }],
      },
    });
  });
});
