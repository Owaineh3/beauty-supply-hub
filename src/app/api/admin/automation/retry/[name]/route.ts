import { NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { runJob } from "@/lib/jobs/runner";
import { JOB_REGISTRY } from "@/lib/jobs/registry";
import type { JobName } from "@/lib/jobs/runner";
import { logAudit } from "@/lib/audit";

export async function POST(req: Request, { params }: { params: { name: string } }) {
  const admin = await requireRole("admin");
  const name = params.name as JobName;
  const fn = JOB_REGISTRY[name];
  if (!fn) return NextResponse.json({ error: "Unknown job" }, { status: 404 });

  // force: an admin clicking Retry is a deliberate decision and bypasses the
  // automatic consecutive-failure cap.
  const result = await runJob(name, fn, { force: true });
  await logAudit({ actorUserId: admin.id, action: "job.retry", entityType: "automation_job", entityId: name, meta: result });

  return NextResponse.json(result);
}
