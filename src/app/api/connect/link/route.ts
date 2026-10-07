import { NextRequest } from "next/server";
import {
  assertConnectSecret,
  connectBadRequest,
  connectError,
  connectNotFound,
  connectUnauthorized,
} from "@/lib/connect/auth";
import { connectAdmin } from "@/lib/connect/auth";
import { linkWorkspace } from "@/lib/connect/service";

export async function POST(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  let body: { accountsOrgId?: string };
  try {
    body = await request.json();
  } catch {
    return connectBadRequest("JSON body required");
  }
  const accountsOrgId = body.accountsOrgId?.trim();
  if (!accountsOrgId) return connectBadRequest("accountsOrgId is required");

  try {
    const admin = await connectAdmin();
    const workspace = await linkWorkspace(admin, accountsOrgId);
    return Response.json({
      workspaceId: workspace.id,
      name: workspace.name,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Link failed";
    if (message.startsWith("No Orbit") || message.startsWith("More than one")) {
      return connectNotFound(message);
    }
    return connectError(message);
  }
}
