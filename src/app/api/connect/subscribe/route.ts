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
import { subscribeMarketFlow } from "@/lib/connect/service";

export async function POST(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return connectBadRequest("JSON body required");
  const { workspaceId, url, secret } = body as Record<string, unknown>;
  if (!isUuid(workspaceId)) return connectBadRequest("workspaceId is required");
  if (typeof url !== "string" || typeof secret !== "string" || secret.length < 16) {
    return connectBadRequest("url and secret are required");
  }

  try {
    const admin = await connectAdmin();
    const result = await subscribeMarketFlow(admin, { workspaceId, url, secret });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Subscribe failed";
    if (message.includes("not found")) return connectNotFound(message);
    if (message.includes("URL")) return connectBadRequest(message);
    return connectError(message);
  }
}
