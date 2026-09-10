"use server";

import { requireBoardAccess } from "@/lib/auth/tenant";
import { boardSharePath, boardShareToken } from "@/lib/boards/share-link";
import { appUrl } from "@/lib/mail/crypto";

export async function getBoardShareUrlAction(boardId: string): Promise<string | null> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) return null;
  return `${appUrl()}${boardSharePath(boardShareToken(boardId))}`;
}
