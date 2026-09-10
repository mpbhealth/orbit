import { describe, expect, it } from "vitest";
import { ARYX_SUPPORT_SOURCE, SOFTWARE_DEV_TEMPLATE_KIND } from "@/lib/support/constants";
import {
  isSoftwareDevelopmentTemplate,
  softwareDevelopmentTemplateJson,
} from "@/lib/support/software-dev-template";
import {
  boardLooksLikeSoftwareSupport,
  buildSoftwareSupportPayload,
  mergeSupportTicketMetadata,
  optionLabel,
  readSupportIntakeConfig,
  shouldOpenSupportTicket,
  supportTicketFromMetadata,
  textCell,
} from "@/lib/support/software-ticket";
import { buildTemplateUpdate } from "@/lib/utils/templates";

const ticket = {
  ticket_id: "t-1",
  ticket_number: 1842,
  url: "https://support.aryx.pro/tickets/t-1",
};

describe("software support first-assign gate", () => {
  it("opens a ticket only on a tagged board with an assignee and no stored ticket", () => {
    expect(
      shouldOpenSupportTicket({
        externalSource: ARYX_SUPPORT_SOURCE,
        assigneeId: "user-1",
      })
    ).toBe(true);
  });

  it("skips unassigned items, untagged boards, guests, and reassignment", () => {
    expect(
      shouldOpenSupportTicket({
        externalSource: ARYX_SUPPORT_SOURCE,
        assigneeId: null,
      })
    ).toBe(false);
    expect(
      shouldOpenSupportTicket({
        externalSource: "monday",
        assigneeId: "user-1",
      })
    ).toBe(false);
    expect(
      boardLooksLikeSoftwareSupport({
        columnKeys: ["request_type", "support_ticket", "person"],
      })
    ).toBe(true);
    expect(
      boardLooksLikeSoftwareSupport({
        columnKeys: ["status", "assignee", "due_date"],
      })
    ).toBe(false);
    expect(
      shouldOpenSupportTicket({
        columnKeys: ["request_type", "support_ticket"],
        assigneeId: "user-1",
      })
    ).toBe(true);
    expect(
      shouldOpenSupportTicket({
        externalSource: ARYX_SUPPORT_SOURCE,
        assigneeId: "user-1",
        existingTicket: ticket,
      })
    ).toBe(false);
    expect(
      shouldOpenSupportTicket({
        externalSource: ARYX_SUPPORT_SOURCE,
        assigneeId: "user-1",
        guestCreated: true,
      })
    ).toBe(false);
  });
});

describe("software support payload", () => {
  it("maps item fields onto the inbound software_request shape", () => {
    expect(
      buildSoftwareSupportPayload({
        itemId: "item-9",
        itemName: "Add board export",
        itemUrl: "https://orbit.aryx.pro/workspaces/w/boards/b",
        requesterEmail: "ada@mpb.health",
        requesterName: "Ada",
        assigneeEmail: "dev@mpb.health",
        priority: "High",
        requestType: "New Feature",
        targetSystem: "Orbit",
        department: "IT",
        justification: "Ops exports boards weekly.",
        neededBy: "2026-10-01",
      })
    ).toEqual({
      subject: "Add board export",
      description:
        "Ops exports boards weekly.\n\nhttps://orbit.aryx.pro/workspaces/w/boards/b",
      priority: "high",
      requester_email: "ada@mpb.health",
      requester_name: "Ada",
      assignee_email: "dev@mpb.health",
      software_request: {
        subtype: "New Feature",
        target_system: "Orbit",
        department: "IT",
        justification: "Ops exports boards weekly.",
        needed_by: "2026-10-01",
      },
      source: {
        provider: "orbit",
        external_id: "item-9",
        external_url: "https://orbit.aryx.pro/workspaces/w/boards/b",
      },
    });
  });

  it("reads dropdown labels and stores the ticket on item metadata", () => {
    expect(
      optionLabel(
        { optionId: "new_feature" },
        { options: [{ id: "new_feature", label: "New Feature" }] }
      )
    ).toBe("New Feature");
    expect(textCell({ value: "Need CSV export" })).toBe("Need CSV export");
    expect(supportTicketFromMetadata({ support_ticket: ticket })).toEqual(ticket);
    expect(supportTicketFromMetadata({})).toBeNull();
    expect(mergeSupportTicketMetadata({ human_edited: true }, ticket)).toEqual({
      human_edited: true,
      support_ticket: ticket,
    });
  });

  it("requires hosting intake secrets", () => {
    expect(readSupportIntakeConfig({})).toBeNull();
    expect(
      readSupportIntakeConfig({
        SUPPORT_INTAKE_SOURCE_ID: "source-1",
        SUPPORT_INTAKE_SECRET: "secret-1",
      })
    ).toEqual({
      url: "https://hhikjgrttgnvojtunmla.supabase.co/functions/v1/external-ticket-intake",
      sourceId: "source-1",
      secret: "secret-1",
    });
  });
});

describe("software development template", () => {
  it("ships Support-mapped columns and keeps kind when the template is saved", () => {
    const json = softwareDevelopmentTemplateJson();
    expect(isSoftwareDevelopmentTemplate(json)).toBe(true);
    expect(isSoftwareDevelopmentTemplate({}, "Software Development")).toBe(true);
    expect(isSoftwareDevelopmentTemplate({}, "Sprint board")).toBe(false);
    expect(json.columns.map((column) => column.key)).toEqual([
      "request_type",
      "target_system",
      "department",
      "priority",
      "person",
      "due",
      "justification",
      "support_ticket",
    ]);
    expect(json.groups.map((group) => group.name)).toEqual([
      "Backlog",
      "In Progress",
      "Review",
      "Done",
    ]);

    const saved = buildTemplateUpdate({
      name: "Software Development",
      description: "Dev requests",
      json,
    });
    expect(saved.template_json.kind).toBe(SOFTWARE_DEV_TEMPLATE_KIND);
    expect(saved.template_json.external_source).toBe(ARYX_SUPPORT_SOURCE);
  });
});
