import { getMatchingWeights } from "@/lib/matching";
import MatchingWeightsForm from "@/components/MatchingWeightsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Settings" };

export default async function AdminSettingsPage() {
  const weights = await getMatchingWeights();

  return (
    <div>
      <h1 className="section-heading">Settings</h1>

      <div className="card mt-6 p-5">
        <p className="font-semibold text-charcoal-900">Matching engine weights</p>
        <p className="mt-1 text-sm text-charcoal-600">Must add up to 100. Every match stores the reasons behind its score, so changes here are always explainable after the fact.</p>
        <div className="mt-4">
          <MatchingWeightsForm weights={weights} />
        </div>
      </div>

      <div className="card mt-6 p-5 text-sm text-charcoal-600">
        <p className="font-semibold text-charcoal-900">Integrations</p>
        <p className="mt-2">Email provider: {process.env.EMAIL_API_KEY ? "Resend (configured)" : "Console log (no EMAIL_API_KEY set)"}</p>
        <p className="mt-1">AI research assist: {process.env.AI_API_KEY ? "Enabled" : "Disabled (no AI_API_KEY set — manual entry only)"}</p>
        <p className="mt-1">Payments: {process.env.PAYMENT_SECRET_KEY ? "Live provider configured" : "Test mode (no PAYMENT_SECRET_KEY set)"}</p>
        <p className="mt-1">Scheduled jobs: {process.env.CRON_SECRET ? "CRON_SECRET set — external scheduler can trigger /api/cron/run" : "Not configured — run jobs manually from Automation health"}</p>
      </div>
    </div>
  );
}
