import { getSupplierBySlug } from "@/lib/queries/suppliers";
import { notFound } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";
import DemoBadge from "@/components/DemoBadge";
import Link from "next/link";
import { SUPPLIER_TYPE_LABELS, SUPPLIER_STATUS_DESCRIPTIONS, type SupplierType, type SupplierStatus } from "@/lib/constants";
import ReportListingForm from "@/components/ReportListingForm";
import SaveSupplierButton from "@/components/SaveSupplierButton";
import type { Metadata } from "next";
import { safeExternalHref } from "@/lib/safeUrl";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const data = await getSupplierBySlug(params.slug);
  if (!data) return {};
  return {
    title: data.supplier.businessName,
    description: data.supplier.description?.slice(0, 155) || `${data.supplier.businessName} — beauty supplier profile on BeautySupply Hub.`,
  };
}

function parseSocial(json: string | null | undefined) {
  if (!json) return {};
  try {
    return JSON.parse(json);
  } catch {
    return {};
  }
}

export default async function SupplierDetailPage({ params }: { params: { slug: string } }) {
  const data = await getSupplierBySlug(params.slug);
  if (!data) notFound();
  const { supplier, categories, brands, shippingRegions, country } = data;
  const social = parseSocial(supplier.socialLinks);

  return (
    <div className="container-page py-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="card overflow-hidden">
            {supplier.coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={safeExternalHref(supplier.coverImageUrl) ?? ""} alt="" className="h-40 w-full object-cover" />
            )}
            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cream-200 text-lg font-semibold text-charcoal-700">
                    {supplier.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={safeExternalHref(supplier.logoUrl) ?? ""} alt="" className="h-full w-full rounded-2xl object-cover" />
                    ) : (
                      supplier.businessName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h1 className="text-2xl font-semibold text-charcoal-900">{supplier.businessName}</h1>
                    <p className="text-sm text-charcoal-500">
                      {SUPPLIER_TYPE_LABELS[supplier.supplierType as SupplierType]} {country ? `· ${country.name}` : ""} {supplier.cityRegion ? `(${supplier.cityRegion})` : ""}
                    </p>
                  </div>
                </div>
                <SaveSupplierButton supplierId={supplier.id} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <StatusBadge status={supplier.status} />
                {supplier.isDemo && <DemoBadge />}
                {supplier.isFeatured && <span className="badge-accent">Featured</span>}
              </div>

              <div className="mt-3 rounded-lg bg-cream-100 p-3 text-xs text-charcoal-600">
                <strong>What this status means:</strong> {SUPPLIER_STATUS_DESCRIPTIONS[supplier.status as SupplierStatus]}
                {supplier.lastCheckedAt && <> Last checked {new Date(supplier.lastCheckedAt).toLocaleDateString()}.</>}
              </div>

              {supplier.description && <p className="mt-5 text-charcoal-700">{supplier.description}</p>}

              {categories.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <Link key={c.id} href={`/categories/${c.slug}`} className="badge-neutral hover:bg-charcoal-900/10">
                      {c.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card mt-6 p-6">
            <h2 className="text-lg font-semibold text-charcoal-900">Manufacturing &amp; capabilities</h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Minimum order quantity" value={supplier.minOrderQuantity ? `${supplier.minOrderQuantity} ${supplier.minOrderUnit || "units"}` : null} />
              <Field label="Sample availability" value={supplier.sampleAvailable ? "Available" : "Not provided"} />
              <Field label="Private label" value={supplier.privateLabelAvailable ? "Available" : "Not provided"} />
              <Field label="White label" value={supplier.whiteLabelAvailable ? "Available" : "Not provided"} />
              <Field label="Custom formulation" value={supplier.customFormulationAvailable ? "Available" : "Not provided"} />
              <Field label="Packaging options" value={supplier.packagingOptions} />
              <Field label="Manufacturing capabilities" value={supplier.manufacturingCapabilities} />
              <Field label="Price range" value={supplier.priceRange} />
              <Field label="Estimated lead time" value={supplier.leadTimeEstimate} />
              <Field label="Delivery options" value={supplier.deliveryOptions} />
              <Field label="Payment methods" value={supplier.paymentMethods} />
              <Field label="Product keywords" value={supplier.productKeywords} />
            </dl>

            {shippingRegions.length > 0 && (
              <div className="mt-5">
                <p className="label">Ships to</p>
                <div className="flex flex-wrap gap-2">
                  {shippingRegions.map((r) => (
                    <span key={r.id} className="badge-neutral">{r.name}</span>
                  ))}
                </div>
              </div>
            )}

            {brands.length > 0 && (
              <div className="mt-5">
                <p className="label">Brands</p>
                <div className="flex flex-wrap gap-2">
                  {brands.map((b) => (
                    <span key={b.id} className="badge-neutral">{b.name}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="card mt-6 p-6">
            <h2 className="text-lg font-semibold text-charcoal-900">Report inaccurate information</h2>
            <p className="mt-1 text-sm text-charcoal-600">Spot something wrong? Let us know and we'll review it.</p>
            <ReportListingForm supplierId={supplier.id} />
          </div>
        </div>

        <aside className="space-y-6">
          <div className="card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-charcoal-500">Contact</h2>
            <div className="mt-4 space-y-2 text-sm">
              {supplier.website && (
                <a href={safeExternalHref(supplier.website) ?? "#"} target="_blank" rel="noopener noreferrer nofollow" className="block text-accent-600 hover:text-accent-700">
                  Visit website ↗
                </a>
              )}
              {supplier.catalogueUrl && (
                <a href={safeExternalHref(supplier.catalogueUrl) ?? "#"} target="_blank" rel="noopener noreferrer nofollow" className="block text-accent-600 hover:text-accent-700">
                  View catalogue ↗
                </a>
              )}
              {Object.entries(social)
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <a key={k} href={safeExternalHref(v as string) ?? "#"} target="_blank" rel="noopener noreferrer nofollow" className="block capitalize text-accent-600 hover:text-accent-700">
                    {k} ↗
                  </a>
                ))}
            </div>
            <Link href={`/sourcing-request?supplierSlug=${supplier.slug}`} className="btn-primary mt-5 w-full">
              Request a quote
            </Link>
            <p className="mt-2 text-xs text-charcoal-500">
              Direct contact details are shared once a sourcing request is matched, to keep suppliers from being flooded with unqualified inquiries.
            </p>
          </div>

          <div className="card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-charcoal-500">Profile</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-charcoal-500">Completeness</dt><dd>{supplier.profileCompleteness}%</dd></div>
              {supplier.responseRate != null && (
                <div className="flex justify-between"><dt className="text-charcoal-500">Response rate</dt><dd>{Math.round(supplier.responseRate * 100)}%</dd></div>
              )}
              {supplier.sourceUrl && (
                <div className="flex justify-between gap-2"><dt className="text-charcoal-500">Source</dt><dd className="truncate text-right"><a href={safeExternalHref(supplier.sourceUrl) ?? "#"} className="text-accent-600 hover:underline" target="_blank" rel="noopener noreferrer nofollow">Original listing ↗</a></dd></div>
              )}
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-charcoal-500">{label}</dt>
      <dd className="mt-1 text-sm text-charcoal-800">{value || <span className="text-charcoal-400">Not provided</span>}</dd>
    </div>
  );
}
