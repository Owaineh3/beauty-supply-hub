import { getSupplierBySlug } from "@/lib/queries/suppliers";
import { notFound } from "next/navigation";
import ClaimForm from "@/components/ClaimForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Claim your listing" };

export default async function ClaimSupplierPage({ params }: { params: { slug: string } }) {
  // Claimable listings include public_source entries that are not yet
  // in a public browse status, so this path opts in deliberately.
  const data = await getSupplierBySlug(params.slug, { includeNonPublic: true });
  if (!data) notFound();

  return (
    <div className="container-page max-w-xl py-14">
      <h1 className="section-heading">Claim {data.supplier.businessName}</h1>
      <p className="mt-3 text-charcoal-600">
        Submitting this form creates a claim request. Our team reviews every claim before granting edit access — we
        don't hand over a listing automatically from a form alone.
      </p>
      <div className="mt-8">
        <ClaimForm supplierId={data.supplier.id} businessName={data.supplier.businessName} />
      </div>
    </div>
  );
}
