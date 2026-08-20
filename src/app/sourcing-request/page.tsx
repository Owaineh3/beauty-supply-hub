import { db } from "@/db/client";
import { categories, countries } from "@/db/schema";
import { eq } from "drizzle-orm";
import SourcingRequestForm from "@/components/SourcingRequestForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Submit a sourcing request" };

export default async function SourcingRequestPage() {
  const [cats, countryList] = await Promise.all([
    db.select().from(categories).where(eq(categories.isActive, true)).orderBy(categories.sortOrder),
    db.select().from(countries).orderBy(countries.name),
  ]);

  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="section-heading">Submit a sourcing request</h1>
      <p className="mt-3 text-charcoal-600">
        Tell us what you're launching and we'll match you with relevant suppliers, follow up on your behalf, and let
        you know as soon as we have responses.
      </p>
      <div className="mt-8">
        <SourcingRequestForm categories={cats} countries={countryList} />
      </div>
    </div>
  );
}
