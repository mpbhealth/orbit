import type { AutomationAction, AutomationTrigger } from "./types";

export interface AutomationRecipe {
  id: string;
  name: string;
  description: string;
  trigger: AutomationTrigger;
  actions: (userId: string) => AutomationAction[];
}

export const AUTOMATION_RECIPES: AutomationRecipe[] = [
  {
    id: "notify-on-status",
    name: "Notify me when status changes",
    description: "Sends you a notification whenever an item status changes.",
    trigger: { type: "status_change", config: {} },
    actions: (userId) => [
      { type: "notify", config: { userId, notifyUserIds: [userId] } },
    ],
  },
  {
    id: "notify-before-due",
    name: "Remind me 2 days before due",
    description: "Notifies you when an item is two days from its due date.",
    trigger: { type: "due_approaching", config: { daysBeforeDue: 2 } },
    actions: (userId) => [
      { type: "notify", config: { userId, notifyUserIds: [userId] } },
    ],
  },
  {
    id: "assign-on-create",
    name: "Assign me on new items",
    description: "Assigns you when a new item is created on the selected board.",
    trigger: { type: "item_created", config: {} },
    actions: (userId) => [{ type: "assign_user", config: { userId } }],
  },
  {
    id: "due-in-seven",
    name: "Set due date in 7 days on create",
    description: "Gives every new item a due date one week out.",
    trigger: { type: "item_created", config: {} },
    actions: () => [{ type: "set_due_date", config: { daysFromNow: 7 } }],
  },
];
