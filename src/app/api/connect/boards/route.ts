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
import { readWorkspaceBoards } from "@/lib/connect/service";

export async function GET(request: NextRequest) {
  if (!assertConnectSecret(request)) return connectUnauthorized();
  const workspaceId = request.nextUrl.searchParams.get("workspaceId");
  const boardId = request.nextUrl.searchParams.get("boardId") ?? undefined;
  if (!isUuid(workspaceId)) return connectBadRequest("workspaceId is required");
  if (boardId && !isUuid(boardId)) return connectBadRequest("boardId is invalid");

  try {
    const admin = await connectAdmin();
    const snapshot = await readWorkspaceBoards(admin, workspaceId, boardId);
    return Response.json(snapshot);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Read failed";
    if (message.includes("not found") || message.includes("not in this workspace")) {
      return connectNotFound(message);
    }
    return connectError(message);
  }
}
