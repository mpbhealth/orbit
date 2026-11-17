import { NextRequest } from "next/server";
import type { Json } from "@/types/database.types";
import {
  assertConnectSecret,
  connectBadRequest,
  connectError,
  connectNotFound,
  connectUnauthorized,
  isUuid,
} from "@/lib/connect/auth";
import { connectAdmin } from "@/lib/connect/auth";
import { updateConnectCell } from "@/lib/connect/service";

export async function PATCH(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, itemId, columnId, value } = body as Record<string, unknown>;
  if (!isUuid(workspaceId) || !isUuid(itemId) || !isUuid(columnId)) {
    return connectBadRequest("workspaceId, itemId, and columnId are required");
  }

  try {
    const admin = await connectAdmin();
    const result = await updateConnectCell(admin, {
      workspaceId,
      itemId,
      columnId,
      value: (value ?? {}) as Json,
    });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cell write failed";
    if (message.includes("not found") || message.includes("not in") || message.includes("not on")) {
      return connectNotFound(message);
    }
    if (
      message.includes("Invalid") ||
      message.includes("invalid") ||
      message.includes("Enter ") ||
      message.includes("cannot") ||
      message.includes("exceeds")
    ) {
      return connectBadRequest(message);
    }
    return connectError(message);
  }
}
