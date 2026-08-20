import { NextResponse } from "next/server";
import { runJob } from "@/lib/jobs/runner";
import { JOB_REGISTRY } from "@/lib/jobs/registry";
import type { JobName } from "@/lib/jobs/runner";

// A scheduler (Vercel Cron, GitHub Actions on a schedule, or any external
// cron hitting this URL) should POST here with `Authorization: Bearer
// $CRON_SECRET`. Without CRON_SECRET set, this route refuses all requests —
// there is no "runs open by default" mode, since this triggers real email
// sends. See README for how to wire up a scheduler.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured on the server." }, { status: 501 });
  }
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const only: JobName[] | undefined = body?.jobs;
  const names = (only && only.length ? only : Object.keys(JOB_REGISTRY)) as JobName[];

  const results: Record<string, unknown> = {};
  for (const name of names) {
    const fn = JOB_REGISTRY[name];
    if (!fn) continue;
    results[name] = await runJob(name, fn);
  }

  return NextResponse.json({ ok: true, results });
}
