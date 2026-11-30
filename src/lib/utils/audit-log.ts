/**
 * Audit Logging Utility
 * Logs admin actions for security and compliance
 * Stores logs in Supabase audit_logs table (create migration if needed)
 */

import { createClient } from "@/lib/supabase/server";

export type AuditAction =
  | "workspace.create"
  | "workspace.update"
  | "workspace.delete"
  | "workspace.member.add"
  | "workspace.member.remove"
  | "workspace.member.role_change"
  | "board.create"
  | "board.update"
  | "board.delete"
  | "broadcast.create"
  | "broadcast.update"
  | "broadcast.delete"
  | "broadcast.publish"
  | "tool.create"
  | "tool.update"
  | "tool.delete"
  | "automation.create"
  | "automation.update"
  | "automation.delete"
  | "automation.toggle"
  | "settings.update"
  | "super_admin.grant"
  | "super_admin.revoke"
  | "auth.login"
  | "auth.sso_login"
  | "auth.sso_refused"
  | "auth.logout"
  | "auth.password_reset";

export interface AuditLogEntry {
  /** The action performed */
  action: AuditAction;
  /** ID of the user performing the action */
  user_id: string;
  /** Workspace context (if applicable) */
  workspace_id?: string;
  /** Target entity type */
  entity_type?: string;
  /** Target entity ID */
  entity_id?: string;
  /** Additional metadata about the action */
  metadata?: Record<string, unknown>;
  /** IP address of the request */
  ip_address?: string;
  /** User agent string */
  user_agent?: string;
}

/**
 * Log an admin/audit action
 * Attempts to store in database, falls back to console logging
 */
export async function logAuditAction(entry: AuditLogEntry): Promise<void> {
  const timestamp = new Date().toISOString();
  const supabase = await createClient();

  const { error } = await supabase.from("audit_logs").insert({
    action: entry.action,
    user_id: entry.user_id,
    workspace_id: entry.workspace_id,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id,
    metadata: (entry.metadata ?? {}) as never,
    ip_address: entry.ip_address,
    user_agent: entry.user_agent,
    created_at: timestamp,
  });

  if (error) {
    throw new Error(`Failed to write audit log: ${error.message}`);
  }
}

/**
 * Helper to extract audit context from a Request
 */
export function getAuditContext(request: Request): {
  ip_address?: string;
  user_agent?: string;
} {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim();
  const userAgent = request.headers.get("user-agent") || undefined;

  return {
    ip_address: ip || undefined,
    user_agent: userAgent,
  };
}

/**
 * Create an audit logger bound to a specific request context
 */
export function createAuditLogger(request: Request, userId: string) {
  const context = getAuditContext(request);

  return {
    log: (
      action: AuditAction,
      options: {
        workspace_id?: string;
        entity_type?: string;
        entity_id?: string;
        metadata?: Record<string, unknown>;
      } = {}
    ) =>
      logAuditAction({
        action,
        user_id: userId,
        ...options,
        ...context,
      }),
  };
}

/**
 * Server action helper for audit logging
 * Use in server actions that don't have access to Request
 */
export async function auditServerAction(
  action: AuditAction,
  userId: string,
  options: {
    workspace_id?: string;
    entity_type?: string;
    entity_id?: string;
    metadata?: Record<string, unknown>;
  } = {}
): Promise<void> {
  await logAuditAction({
    action,
    user_id: userId,
    ...options,
  });
}

