import { requireRole } from "@/lib/session";
import { db } from "@/db/client";
import { categories, regions, countries } from "@/db/schema";
import { eq } from "drizzle-orm";
import OnboardingWizard from "@/components/OnboardingWizard";

export const dynamic = "force-dynamic";
export const metadata = { title: "List your business" };

export default async function SupplierOnboardingPage() {
  await requireRole(["supplier", "admin"]);
  const [cats, regionList, countryList] = await Promise.all([
    db.select().from(categories).where(eq(categories.isActive, true)).orderBy(categories.sortOrder),
    db.select().from(regions).orderBy(regions.name),
    db.select().from(countries).orderBy(countries.name),
  ]);

  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="section-heading">List your business</h1>
      <p className="mt-3 text-charcoal-600">
        Free, takes about 10 minutes. Your listing will be reviewed by our team before it appears publicly (status:
        pending review).
      </p>
      <div className="mt-8">
        <OnboardingWizard categories={cats} regions={regionList} countries={countryList} />
      </div>
    </div>
  );
}
