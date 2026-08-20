import { db } from "@/db/client";
import { automationJobs, notifications } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { AUTOMATION_JOB_NAMES } from "@/lib/constants";
import { getLastRun } from "@/lib/jobs/runner";
import AutomationRetryButton from "@/components/AutomationRetryButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Automation health" };

export default async function AdminAutomationPage() {
  const lastRuns = await Promise.all(AUTOMATION_JOB_NAMES.map(async (name) => ({ name, run: await getLastRun(name) })));
  const recentFailures = await db.select().from(automationJobs).where(eq(automationJobs.status, "failed")).orderBy(desc(automationJobs.createdAt)).limit(20);

  const hasCron = !!process.env.CRON_SECRET;

  return (
    <div>
      <h1 className="section-heading">Automation health</h1>
      {!hasCron && (
        <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          CRON_SECRET is not set — scheduled jobs won't run automatically until a scheduler is wired up (see README).
          You can still trigger any job manually below.
        </div>
      )}

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-charcoal-700/10 text-left text-xs uppercase text-charcoal-500">
            <tr>
              <th className="p-3">Job</th>
              <th className="p-3">Last status</th>
              <th className="p-3">Last run</th>
              <th className="p-3">Retry count</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {lastRuns.map(({ name, run }) => (
              <tr key={name} className="border-b border-charcoal-700/5">
                <td className="p-3">{name.replace(/_/g, " ")}</td>
                <td className="p-3">
                  {run ? <span className={`badge-neutral ${run.status === "failed" ? "bg-red-100 text-red-700" : run.status === "success" ? "bg-emerald-100 text-emerald-800" : ""}`}>{run.status}</span> : <span className="text-charcoal-400">never run</span>}
                </td>
                <td className="p-3">{run?.finishedAt ? new Date(run.finishedAt).toLocaleString() : "—"}</td>
                <td className="p-3">{run?.retryCount ?? 0}</td>
                <td className="p-3"><AutomationRetryButton name={name} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-charcoal-900">Recent failures</h2>
      <div className="mt-3 space-y-2">
        {recentFailures.map((j) => (
          <div key={j.id} className="card p-4 text-sm">
            <p className="font-medium text-charcoal-900">{j.name.replace(/_/g, " ")}</p>
            <p className="mt-1 text-red-700">{j.errorMessage}</p>
            <p className="mt-1 text-xs text-charcoal-500">{new Date(j.createdAt).toLocaleString()}</p>
          </div>
        ))}
        {recentFailures.length === 0 && <p className="text-charcoal-500">No recent failures.</p>}
      </div>
    </div>
  );
}
