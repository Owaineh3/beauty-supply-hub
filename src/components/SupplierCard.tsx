import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import DemoBadge from "@/components/DemoBadge";
import { SUPPLIER_TYPE_LABELS, type SupplierType } from "@/lib/constants";

type Props = {
  supplier: {
    slug: string;
    businessName: string;
    logoUrl?: string | null;
    description?: string | null;
    supplierType: string;
    minOrderQuantity?: number | null;
    minOrderUnit?: string | null;
    sampleAvailable: boolean;
    privateLabelAvailable: boolean;
    status: string;
    isFeatured: boolean;
    profileCompleteness: number;
    isDemo?: boolean;
  };
  countryName?: string | null;
};

export default function SupplierCard({ supplier, countryName }: Props) {
  return (
    <Link href={`/suppliers/${supplier.slug}`} className="card flex flex-col gap-3 p-5 transition hover:shadow-lg hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cream-200 text-sm font-semibold text-charcoal-700">
            {supplier.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={supplier.logoUrl} alt="" className="h-full w-full rounded-xl object-cover" />
            ) : (
              supplier.businessName.slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <p className="font-semibold text-charcoal-900">{supplier.businessName}</p>
            <p className="text-xs text-charcoal-500">
              {SUPPLIER_TYPE_LABELS[supplier.supplierType as SupplierType] || supplier.supplierType}
              {countryName ? ` · ${countryName}` : ""}
            </p>
          </div>
        </div>
        {supplier.isFeatured && <span className="badge-accent">Featured</span>}
      </div>

      {supplier.description && <p className="line-clamp-2 text-sm text-charcoal-600">{supplier.description}</p>}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <StatusBadge status={supplier.status} />
        {supplier.isDemo && <DemoBadge />}
        {supplier.privateLabelAvailable && <span className="badge-neutral">Private label</span>}
        {supplier.sampleAvailable && <span className="badge-neutral">Samples available</span>}
      </div>

      <div className="mt-1 flex items-center justify-between border-t border-charcoal-700/10 pt-3 text-sm">
        <span className="text-charcoal-600">
          MOQ: <strong className="text-charcoal-900">{supplier.minOrderQuantity ? `${supplier.minOrderQuantity} ${supplier.minOrderUnit || "units"}` : "Not provided"}</strong>
        </span>
        <span className="text-xs text-charcoal-500">{supplier.profileCompleteness}% complete</span>
      </div>
    </Link>
  );
}
