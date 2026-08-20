import Link from "next/link";

export const metadata = { title: "For suppliers" };

export default function ForSuppliersPage() {
  return (
    <div className="container-page py-14">
      <h1 className="section-heading">Reach new beauty brands looking for a manufacturing partner</h1>
      <p className="mt-4 max-w-2xl text-charcoal-600">
        List your capabilities where founders are actively comparing low-MOQ private-label and white-label
        manufacturers — not a generic B2B directory.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div className="card p-6">
          <h2 className="font-semibold text-charcoal-900">Free to list</h2>
          <p className="mt-2 text-sm text-charcoal-600">A basic listing costs nothing. Add your categories, MOQ, and capabilities in about 10 minutes.</p>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold text-charcoal-900">Qualified leads</h2>
          <p className="mt-2 text-sm text-charcoal-600">We match buyer requests to your actual listed capabilities, not a blast to every supplier.</p>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold text-charcoal-900">Stand out with featured placement</h2>
          <p className="mt-2 text-sm text-charcoal-600">Optional paid featured placement and a verified badge once we've confirmed your details.</p>
        </div>
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link href="/supplier/onboarding" className="btn-primary">Submit a free listing</Link>
        <Link href="/claim" className="btn-secondary">Claim an existing listing</Link>
        <Link href="/pricing" className="btn-ghost">See pricing</Link>
      </div>
    </div>
  );
}
