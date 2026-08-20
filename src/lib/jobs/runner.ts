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

export async function runJob(name: JobName, fn: JobFn) {
  const [prevFailure] = await db
    .select()
    .from(automationJobs)
    .where(eq(automationJobs.name, name))
    .orderBy(desc(automationJobs.createdAt))
    .limit(1);
  const retryCount = prevFailure && prevFailure.status === "failed" ? prevFailure.retryCount + 1 : 0;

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
