import { SUPPLIER_STATUS_LABELS, VERIFIED_SUPPLIER_STATUSES, type SupplierStatus } from "@/lib/constants";

export default function StatusBadge({ status }: { status: string }) {
  const label = SUPPLIER_STATUS_LABELS[status as SupplierStatus] || status;
  const isVerified = VERIFIED_SUPPLIER_STATUSES.includes(status as SupplierStatus);

  const className =
    status === "featured"
      ? "badge-accent"
      : isVerified
      ? "badge-verified"
      : status === "public_source" || status === "unverified"
      ? "badge-warn"
      : "badge-neutral";

  return <span className={className}>{label}</span>;
}
