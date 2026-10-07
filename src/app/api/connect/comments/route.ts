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
import { createConnectComment } from "@/lib/connect/service";

export async function POST(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, itemId, body: text, bodyHtml } = body as Record<string, unknown>;
  if (!isUuid(workspaceId) || !isUuid(itemId)) {
    return connectBadRequest("workspaceId and itemId are required");
  }
  if (typeof text !== "string") return connectBadRequest("body is required");

  try {
    const admin = await connectAdmin();
    const comment = await createConnectComment(admin, {
      workspaceId,
      itemId,
      body: text,
      bodyHtml: typeof bodyHtml === "string" ? bodyHtml : null,
    });
    return Response.json({ comment });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Comment write failed";
    if (message.includes("not ")) return connectNotFound(message);
    if (message.includes("empty")) return connectBadRequest(message);
    return connectError(message);
  }
}
