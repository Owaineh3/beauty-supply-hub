export const metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <div className="container-page max-w-3xl py-14 text-charcoal-700">
      <h1 className="section-heading">Terms of service</h1>
      <p className="mt-2 text-sm text-charcoal-500">Last updated: {new Date().toISOString().slice(0, 10)}</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">The directory is informational</h2>
          <p className="mt-2">
            Listings on BeautySupply Hub reflect information submitted by suppliers or gathered from public sources.
            Appearing in the directory is not an endorsement, guarantee, or certification of any supplier. Buyers are
            responsible for their own due diligence before entering any agreement with a supplier.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">Verification labels</h2>
          <p className="mt-2">
            We label the extent to which information has been checked (see "How it works"). We do not claim a
            supplier is trustworthy, safe, or compliant merely because it is listed.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">Supplier submissions</h2>
          <p className="mt-2">
            Suppliers are responsible for the accuracy of information they submit. We reserve the right to reject,
            edit, suspend, or remove listings that are inaccurate, misleading, or violate these terms.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">Acceptable use</h2>
          <p className="mt-2">
            Do not use the directory to scrape data at scale, send unsolicited bulk messages to suppliers or buyers,
            or submit false reports.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">Contact</h2>
          <p className="mt-2">Questions about these terms can be sent through our <a href="/contact" className="text-accent-600 hover:underline">contact page</a>.</p>
        </section>
      </div>
    </div>
  );
}
