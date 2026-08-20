import Link from "next/link";

export const metadata = { title: "For buyers" };

export default function ForBuyersPage() {
  return (
    <div className="container-page py-14">
      <h1 className="section-heading">Launch your beauty brand with less guesswork</h1>
      <p className="mt-4 max-w-2xl text-charcoal-600">
        Whether you're a Shopify seller, an esthetician launching a product line, or a salon owner adding retail —
        BeautySupply Hub helps you find manufacturers that actually work with small, new brands.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div className="card p-6">
          <h2 className="font-semibold text-charcoal-900">Compare, don't cold-email</h2>
          <p className="mt-2 text-sm text-charcoal-600">See MOQ, samples, lead time, and pricing range before you reach out.</p>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold text-charcoal-900">Know what's verified</h2>
          <p className="mt-2 text-sm text-charcoal-600">Every listing is labeled honestly — we never claim verification we haven't done.</p>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold text-charcoal-900">Get matched, not overwhelmed</h2>
          <p className="mt-2 text-sm text-charcoal-600">Submit one request and we'll surface the suppliers most relevant to your product and region.</p>
        </div>
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link href="/suppliers" className="btn-primary">Browse suppliers</Link>
        <Link href="/sourcing-request" className="btn-secondary">Request 3 suppliers</Link>
      </div>
    </div>
  );
}
