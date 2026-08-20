// Runs every registered automation job once, sequentially, logging each to
// the automation_jobs table. Intended to be invoked by an external
// scheduler (cron, a GitHub Actions scheduled workflow, a systemd timer —
// anything that can run `npm run jobs:run` on an interval) since this MVP
// does not run its own long-lived process. See README for scheduling
// options and src/app/api/cron/run/route.ts for the equivalent HTTP
// endpoint (useful for host-based cron like Vercel Cron).

import "dotenv/config";
import { JOB_REGISTRY } from "../src/lib/jobs/registry";
import { runJob } from "../src/lib/jobs/runner";
import type { JobName } from "../src/lib/jobs/runner";

async function main() {
  const only = process.argv.slice(2) as JobName[];
  const names = (only.length ? only : Object.keys(JOB_REGISTRY)) as JobName[];

  for (const name of names) {
    const fn = JOB_REGISTRY[name];
    if (!fn) {
      console.error(`Unknown job: ${name}`);
      continue;
    }
    process.stdout.write(`Running ${name}... `);
    const result = await runJob(name, fn);
    console.log(result.ok ? `OK — ${result.summary}` : `FAILED — ${result.summary}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
