import { NextRequest } from "next/server";
import {
  assertConnectSecret,
  connectBadRequest,
  connectError,
  connectNotFound,
  connectUnauthorized,
  isUuid,
} from "@/lib/connect/auth";
import { connectAdmin } from "@/lib/connect/auth";
import { createConnectItem, deleteConnectItem, updateConnectItem } from "@/lib/connect/service";

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Item write failed";
  if (message.includes("not found") || message.includes("not in") || message.includes("not on")) {
    return connectNotFound(message);
  }
  return connectError(message);
}

export async function POST(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, boardId, groupId, name, parentId } = body as Record<string, unknown>;
  if (!isUuid(workspaceId) || !isUuid(boardId) || !isUuid(groupId)) {
    return connectBadRequest("workspaceId, boardId, and groupId are required");
  }
  if (typeof name !== "string" || !name.trim()) return connectBadRequest("name is required");
  if (parentId != null && !isUuid(parentId)) return connectBadRequest("parentId is invalid");

  try {
    const admin = await connectAdmin();
    const item = await createConnectItem(admin, {
      workspaceId,
      boardId,
      groupId,
      name: name.trim(),
      parentId: isUuid(parentId) ? parentId : null,
    });
    return Response.json({ item });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, itemId, name, groupId } = body as Record<string, unknown>;
  if (!isUuid(workspaceId) || !isUuid(itemId)) {
    return connectBadRequest("workspaceId and itemId are required");
  }
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    return connectBadRequest("name is invalid");
  }
  if (groupId !== undefined && !isUuid(groupId)) return connectBadRequest("groupId is invalid");

  try {
    const admin = await connectAdmin();
    const item = await updateConnectItem(admin, {
      workspaceId,
      itemId,
      name: typeof name === "string" ? name.trim() : undefined,
      groupId: isUuid(groupId) ? groupId : undefined,
    });
    return Response.json({ item });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, itemId } = body as Record<string, unknown>;
  if (!isUuid(workspaceId) || !isUuid(itemId)) {
    return connectBadRequest("workspaceId and itemId are required");
  }
  try {
    const admin = await connectAdmin();
    const item = await deleteConnectItem(admin, workspaceId, itemId);
    return Response.json({ item });
  } catch (error) {
    return fail(error);
  }
}
