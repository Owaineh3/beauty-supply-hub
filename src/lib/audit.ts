import { db } from "@/db/client";
import { auditLogs } from "@/db/schema";

export async function logAudit(opts: {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
}) {
  await db.insert(auditLogs).values({
    actorUserId: opts.actorUserId || undefined,
    action: opts.action,
    entityType: opts.entityType,
    entityId: opts.entityId || undefined,
    meta: opts.meta ? JSON.stringify(opts.meta) : undefined,
  });
}
