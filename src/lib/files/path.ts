export const FILE_OWNER_TYPES = [
  "item",
  "item_comment",
  "channel_message",
  "mail_message",
  "broadcast",
  "assistant",
] as const;

export type FileOwnerType = (typeof FILE_OWNER_TYPES)[number];

export function buildStoragePath(
  workspaceId: string,
  ownerType: FileOwnerType,
  ownerId: string,
  fileName: string,
  stamp = Date.now()
): string {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
  return `${workspaceId}/${ownerType}/${ownerId}/${stamp}-${safeName}`;
}
