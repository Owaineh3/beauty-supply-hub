// Automation job runner. Every scheduled job goes through `runJob()` so it
// always gets a row in `automation_jobs` with status/timing/error/retry
// count — that table is what the admin "Automation health" screen reads,
// and it's the mechanism the owner uses to spot failures during their
// weekly review instead of digging through logs.

import { db } from "@/db/client";
import { automationJobs } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import type { AUTOMATION_JOB_NAMES } from "@/lib/constants";

export type JobName = (typeof AUTOMATION_JOB_NAMES)[number];
export type JobResult = { summary: string; payload?: Record<string, unknown> };
export type JobFn = () => Promise<JobResult>;

// A job stuck in "running" for longer than this is assumed dead (the process
// was killed mid-run) and no longer blocks a new attempt.
const STALE_RUNNING_MS = 30 * 60_000;

// After this many consecutive failures a job stops auto-retrying. Without a
// cap, a deterministically failing job retried on every tick forever.
export const MAX_RETRIES = 5;

export async function runJob(name: JobName, fn: JobFn, opts?: { force?: boolean }) {
  const [prev] = await db
    .select()
    .from(automationJobs)
    .where(eq(automationJobs.name, name))
    .orderBy(desc(automationJobs.createdAt))
    .limit(1);

  // Concurrency guard. Three independent triggers exist (the cron endpoint,
  // the CLI runner, and the admin retry button) and none of them checked
  // whether the job was already in flight — so a cron tick overlapping a
  // manual retry sent every outreach email twice while advancing the step
  // counter once.
  if (prev && prev.status === "running") {
    const startedAt = prev.startedAt ? new Date(prev.startedAt).getTime() : 0;
    if (Date.now() - startedAt < STALE_RUNNING_MS) {
      return { ok: false, skipped: true, summary: `"${name}" is already running — skipped this trigger.` };
    }
    await db
      .update(automationJobs)
      .set({ status: "failed", finishedAt: new Date(), errorMessage: "Abandoned: still running after timeout" })
      .where(eq(automationJobs.id, prev.id));
  }

  const retryCount = prev && prev.status === "failed" ? prev.retryCount + 1 : 0;

  // `force` is set by the admin "Retry" button, which is a deliberate human
  // decision and should not be blocked by the automatic cap.
  if (!opts?.force && retryCount >= MAX_RETRIES) {
    return {
      ok: false,
      skipped: true,
      summary: `"${name}" has failed ${retryCount} times in a row and will not auto-retry. Fix the cause and retry it manually from /admin/automation.`,
    };
  }

  const [job] = await db
    .insert(automationJobs)
    .values({ name, status: "running", startedAt: new Date(), retryCount })
    .returning();

  try {
    const result = await fn();
    await db
      .update(automationJobs)
      .set({
        status: "success",
        finishedAt: new Date(),
        resultSummary: result.summary,
        payload: result.payload ? JSON.stringify(result.payload) : undefined,
      })
      .where(eq(automationJobs.id, job.id));
    return { ok: true, summary: result.summary };
  } catch (err: any) {
    const message = err?.message || "Unknown error";
    await db
      .update(automationJobs)
      .set({ status: "failed", finishedAt: new Date(), errorMessage: message })
      .where(eq(automationJobs.id, job.id));
    return { ok: false, summary: message };
  }
}

export async function getLastRun(name: JobName) {
  const [row] = await db.select().from(automationJobs).where(eq(automationJobs.name, name)).orderBy(desc(automationJobs.createdAt)).limit(1);
  return row || null;
}
