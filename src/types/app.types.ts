/**
 * Application-specific types that extend database types
 */

import type {
  Profile,
  Workspace,
  WorkspaceMembership,
  Board,
  BoardGroup,
  BoardColumn,
  BoardItem,
  ItemCell,
  ItemComment,
  ItemAttachment,
  Json,
} from "./database.types";

// Workspace with membership info
export interface WorkspaceWithRole extends Workspace {
  role: WorkspaceMembership["role"];
  isGuest?: boolean;
}

// Board with related data
export interface BoardWithGroups extends Board {
  groups: BoardGroup[];
  columns: BoardColumn[];
}

// Item with cells resolved
export interface ItemWithCells extends BoardItem {
  cells: Record<string, ItemCell>;
  assignee?: Profile | null;
  subitems?: ItemWithCells[];
  subitemCount?: number;
  completedSubitemCount?: number;
  totalTimeMinutes?: number;
  isBlocked?: boolean;
  blockingCount?: number;
  blockedCount?: number;
}

// Column type configurations
export interface StatusOption {
  id: string;
  label: string;
  color: string;
}

export interface TagOption {
  id: string;
  label: string;
  color: string;
}

export interface TextColumnConfig {
  maxLength?: number;
}

export interface NumberColumnConfig {
  format?: "currency" | "percent" | "number";
  decimals?: number;
}

export interface StatusColumnConfig {
  options: StatusOption[];
}

export interface DateColumnConfig {
  includeTime?: boolean;
}

export interface PersonColumnConfig {
  allowMultiple?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface CheckboxColumnConfig {}

export interface TagsColumnConfig {
  options: TagOption[];
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LinkColumnConfig {}

export interface LongTextColumnConfig {
  maxLength?: number;
}

export interface DropdownColumnConfig {
  options: StatusOption[];
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface EmailColumnConfig {}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface PhoneColumnConfig {}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface FileColumnConfig {}

export interface RatingColumnConfig {
  max?: number;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface TimelineColumnConfig {}

export type ColumnConfig =
  | TextColumnConfig
  | NumberColumnConfig
  | StatusColumnConfig
  | DateColumnConfig
  | PersonColumnConfig
  | CheckboxColumnConfig
  | TagsColumnConfig
  | LinkColumnConfig
  | LongTextColumnConfig
  | DropdownColumnConfig
  | EmailColumnConfig
  | PhoneColumnConfig
  | FileColumnConfig
  | RatingColumnConfig
  | TimelineColumnConfig;

// Cell value types
export interface TextCellValue {
  value: string;
}

export interface NumberCellValue {
  value: number;
}

export interface StatusCellValue {
  optionId: string;
}

export interface DateCellValue {
  value: string; // ISO date string
}

export interface PersonCellValue {
  userId: string;
}

export interface CheckboxCellValue {
  checked: boolean;
}

export interface TagsCellValue {
  optionIds: string[];
}

export interface LinkCellValue {
  url: string;
  text?: string;
}

export interface LongTextCellValue {
  value: string;
}

export interface DropdownCellValue {
  optionId: string;
}

export interface EmailCellValue {
  value: string;
}

export interface PhoneCellValue {
  value: string;
}

export interface FileCellValue {
  files: Array<{ name: string; url: string }>;
}

export interface RatingCellValue {
  value: number;
}

export interface TimelineCellValue {
  start?: string;
  end?: string;
}

export type CellValue =
  | TextCellValue
  | NumberCellValue
  | StatusCellValue
  | DateCellValue
  | PersonCellValue
  | CheckboxCellValue
  | TagsCellValue
  | LinkCellValue
  | LongTextCellValue
  | DropdownCellValue
  | EmailCellValue
  | PhoneCellValue
  | FileCellValue
  | RatingCellValue
  | TimelineCellValue
  | null;

// Comment with author
export interface CommentWithAuthor extends ItemComment {
  author: Profile;
}

// Attachment with download URL
export interface AttachmentWithUrl extends ItemAttachment {
  url: string;
}

// Notification payload types
export interface MentionNotificationPayload {
  itemId: string;
  itemName: string;
  boardId: string;
  boardName: string;
  mentionedBy: string;
  mentionedByName: string;
  commentId: string;
}

export interface AssignmentNotificationPayload {
  itemId: string;
  itemName: string;
  boardId: string;
  boardName: string;
  assignedBy: string;
  assignedByName: string;
}

export interface StatusChangeNotificationPayload {
  itemId: string;
  itemName: string;
  boardId: string;
  boardName: string;
  oldStatus: string;
  newStatus: string;
  changedBy: string;
  changedByName: string;
}

export interface DueSoonNotificationPayload {
  itemId: string;
  itemName: string;
  boardId: string;
  boardName: string;
  dueDate: string;
}

export interface CommentNotificationPayload {
  itemId: string;
  itemName: string;
  boardId: string;
  boardName: string;
  commentId: string;
  commentBy: string;
  commentByName: string;
}

export type NotificationPayload =
  | MentionNotificationPayload
  | AssignmentNotificationPayload
  | StatusChangeNotificationPayload
  | DueSoonNotificationPayload
  | CommentNotificationPayload;

// Activity diff type
export interface ActivityDiff {
  field: string;
  old: Json;
  new: Json;
}

// Realtime event types
export type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE";

export interface RealtimePayload<T> {
  eventType: RealtimeEvent;
  new: T;
  old: T;
}

// View types for board
export type BoardView = "table" | "kanban" | "calendar";

// Sort direction
export type SortDirection = "asc" | "desc";

// Filter operator
export type FilterOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "is_empty"
  | "is_not_empty"
  | "greater_than"
  | "less_than";

// Filter definition
export interface ColumnFilter {
  columnId: string;
  operator: FilterOperator;
  value: Json;
}

// Sort definition
export interface ColumnSort {
  columnId: string;
  direction: SortDirection;
}

// Dependency with item details
export interface DependencyWithItem {
  id: string;
  itemId: string;
  itemName: string;
  type: "blocks" | "blocked_by" | "relates_to";
}

// Time entry with user info
export interface TimeEntryWithUser {
  id: string;
  item_id: string;
  user_id: string;
  duration_minutes: number;
  description: string | null;
  started_at: string | null;
  ended_at: string | null;
  is_running: boolean;
  created_at: string;
  user?: Profile;
}

