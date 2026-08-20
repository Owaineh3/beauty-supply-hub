import { db } from "@/db/client";
import { campaigns, campaignContacts } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import CsvImportForm from "@/components/CsvImportForm";
import OutreachContactRow from "@/components/OutreachContactRow";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Supplier outreach" };

export default async function AdminOutreachPage() {
  const campaignRows = await db.select().from(campaigns).where(eq(campaigns.type, "supplier_outreach")).orderBy(desc(campaigns.createdAt));

  const contactsByCampaign = new Map<string, any[]>();
  for (const c of campaignRows) {
    const contacts = await db.select().from(campaignContacts).where(eq(campaignContacts.campaignId, c.id)).orderBy(desc(campaignContacts.createdAt)).limit(50);
    contactsByCampaign.set(c.id, contacts);
  }

  return (
    <div>
      <h1 className="section-heading">Supplier outreach</h1>
      <p className="mt-2 text-sm text-charcoal-600">
        Import a CSV of potential suppliers. Each new contact gets a personalized invitation immediately; follow-ups
        run automatically and stop the moment someone replies, registers, or opts out.
      </p>

      <div className="mt-6">
        <CsvImportForm />
      </div>

      <div className="mt-8 space-y-8">
        {campaignRows.map((c) => (
          <div key={c.id}>
            <h2 className="text-lg font-semibold text-charcoal-900">{c.name}</h2>
            <div className="card mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-charcoal-700/10 text-left text-xs uppercase text-charcoal-500">
                  <tr>
                    <th className="p-3">Business</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Step</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {(contactsByCampaign.get(c.id) || []).map((contact) => (
                    <OutreachContactRow key={contact.id} contact={contact} />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {campaignRows.length === 0 && <p className="text-charcoal-500">No outreach campaigns yet — import a CSV to start one.</p>}
      </div>
    </div>
  );
}
