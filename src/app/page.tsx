import Link from "next/link";
import { db } from "@/db/client";
import { categories, countries, suppliers } from "@/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import HomeSearchForm from "@/components/HomeSearchForm";
import RequestThreeForm from "@/components/RequestThreeForm";
import SupplierCard from "@/components/SupplierCard";
import NewsletterForm from "@/components/NewsletterForm";
import { PUBLIC_SUPPLIER_STATUSES, SUPPLIER_STATUS_DESCRIPTIONS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [cats, countryList, featured, recent] = await Promise.all([
    db.select().from(categories).where(eq(categories.isActive, true)).orderBy(categories.sortOrder).limit(8),
    db.select().from(countries).where(eq(countries.isTargetSupplierRegion, true)).orderBy(countries.name),
    db
      .select({ supplier: suppliers, countryName: countries.name })
      .from(suppliers)
      .leftJoin(countries, eq(suppliers.countryId, countries.id))
      .where(and(eq(suppliers.isFeatured, true), inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES)))
      .limit(3),
    db
      .select({ supplier: suppliers, countryName: countries.name })
      .from(suppliers)
      .leftJoin(countries, eq(suppliers.countryId, countries.id))
      .where(inArray(suppliers.status, PUBLIC_SUPPLIER_STATUSES))
      .orderBy(desc(suppliers.lastCheckedAt))
      .limit(6),
  ]);

  return (
    <div>
      <section className="border-b border-charcoal-700/10 bg-gradient-to-b from-cream-100 to-cream-50">
        <div className="container-page py-16 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="badge-accent">Skincare &amp; haircare private label · Global sourcing</span>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-charcoal-900 sm:text-5xl">
              Find beauty manufacturers that accept small orders
            </h1>
            <p className="mt-5 text-lg text-charcoal-600">
              Compare their requirements, and launch your brand with less guesswork. Low-MOQ private-label and
              white-label skincare and haircare suppliers, vetted and continuously maintained — not a static list.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-3xl">
            <HomeSearchForm categories={cats} countries={countryList} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/suppliers" className="btn-primary">Find suppliers</Link>
            <Link href="/claim" className="btn-secondary">List your business</Link>
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="container-page py-16">
          <div className="flex items-end justify-between">
            <h2 className="section-heading">Featured suppliers</h2>
            <Link href="/suppliers?featured=1" className="text-sm font-medium text-accent-600 hover:text-accent-700">View all →</Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((row) => (
              <SupplierCard key={row.supplier.id} supplier={row.supplier} countryName={row.countryName} />
            ))}
          </div>
        </section>
      )}

      <section className="bg-cream-100 py-16">
        <div className="container-page">
          <div className="flex items-end justify-between">
            <h2 className="section-heading">Recently researched suppliers</h2>
            <Link href="/suppliers" className="text-sm font-medium text-accent-600 hover:text-accent-700">Browse all →</Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-6 text-charcoal-600">
              No suppliers yet — the directory is brand new. Suppliers appear here as soon as they're researched and reviewed.
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((row) => (
                <SupplierCard key={row.supplier.id} supplier={row.supplier} countryName={row.countryName} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="container-page py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div>
            <h2 className="section-heading">Built for new beauty brand founders</h2>
            <ul className="mt-5 space-y-4 text-charcoal-700">
              <li>— Compare minimum order quantities, sample policies, and lead times side by side.</li>
              <li>— See exactly what "verified" means for every supplier — we never mark something verified we haven't checked.</li>
              <li>— Submit one request and get matched with relevant suppliers instead of cold-emailing a dozen manufacturers.</li>
            </ul>
          </div>
          <div>
            <h2 className="section-heading">Built for suppliers</h2>
            <ul className="mt-5 space-y-4 text-charcoal-700">
              <li>— A free listing that reaches buyers actively looking for low-MOQ partners.</li>
              <li>— Buyer leads matched to your actual capabilities, not a generic inquiry blast.</li>
              <li>— Claim and control your profile, with an optional featured placement to stand out.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-cream-100 py-16">
        <div className="container-page">
          <h2 className="section-heading">What our verification labels mean</h2>
          <p className="mt-3 max-w-2xl text-charcoal-600">
            We label exactly how much checking has happened on each listing. Appearing in the directory is not itself
            an endorsement.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(SUPPLIER_STATUS_DESCRIPTIONS)
              .filter(([key]) => !["draft", "suspended", "archived"].includes(key))
              .map(([key, desc]) => (
                <div key={key} className="card p-5">
                  <p className="font-semibold capitalize text-charcoal-900">{key.replace(/_/g, " ")}</p>
                  <p className="mt-2 text-sm text-charcoal-600">{desc}</p>
                </div>
              ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <h2 className="section-heading text-center">Request 3 suppliers</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-charcoal-600">
          Tell us what you're launching and we'll match you with relevant suppliers — no cost, no obligation.
        </p>
        <div className="mx-auto mt-8 max-w-2xl">
          <RequestThreeForm categories={cats} countries={countryList} />
        </div>
      </section>

      <section className="border-t border-charcoal-700/10 bg-cream-100 py-16">
        <div className="container-page text-center">
          <h2 className="section-heading">Get sourcing tips and new supplier alerts</h2>
          <p className="mx-auto mt-3 max-w-xl text-charcoal-600">
            One email a week: new suppliers, category highlights, and practical sourcing advice.
          </p>
          <div className="mx-auto mt-6 max-w-md">
            <NewsletterForm source="homepage" />
          </div>
        </div>
      </section>
    </div>
  );
}
