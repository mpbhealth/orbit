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
import { createConnectGroup, updateConnectGroup } from "@/lib/connect/service";

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Group write failed";
  if (message.includes("not ")) return connectNotFound(message);
  return connectError(message);
}

export async function POST(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, boardId, name, color } = body as Record<string, unknown>;
  if (!isUuid(workspaceId) || !isUuid(boardId)) {
    return connectBadRequest("workspaceId and boardId are required");
  }
  if (typeof name !== "string" || !name.trim()) return connectBadRequest("name is required");

  try {
    const admin = await connectAdmin();
    const group = await createConnectGroup(admin, {
      workspaceId,
      boardId,
      name: name.trim(),
      color: typeof color === "string" ? color : null,
    });
    return Response.json({ group });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, groupId, name, color, position } = body as Record<string, unknown>;
  if (!isUuid(workspaceId) || !isUuid(groupId)) {
    return connectBadRequest("workspaceId and groupId are required");
  }
  if (position !== undefined && typeof position !== "number") {
    return connectBadRequest("position is invalid");
  }

  try {
    const admin = await connectAdmin();
    const group = await updateConnectGroup(admin, {
      workspaceId,
      groupId,
      name: typeof name === "string" ? name.trim() : undefined,
      color: color === undefined ? undefined : typeof color === "string" ? color : null,
      position: typeof position === "number" ? position : undefined,
    });
    return Response.json({ group });
  } catch (error) {
    return fail(error);
  }
}
