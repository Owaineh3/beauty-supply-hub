export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <div className="container-page max-w-3xl py-14 text-charcoal-700">
      <h1 className="section-heading">Privacy policy</h1>
      <p className="mt-2 text-sm text-charcoal-500">Last updated: {new Date().toISOString().slice(0, 10)}</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">What we collect</h2>
          <p className="mt-2">
            We collect information you provide directly — account details, sourcing-request details, supplier
            application details, and messages sent through contact or report forms. We also collect basic usage data
            (such as pages visited) to improve the directory.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">Supplier research data</h2>
          <p className="mt-2">
            Where supplier profiles are built from publicly available information, we record the source URL and the
            date it was checked. We do not scrape private or access-controlled areas of any website.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">How we use your information</h2>
          <p className="mt-2">
            To operate the directory: matching buyers to suppliers, sending transactional and (opt-out-able)
            marketing emails, reviewing listings, and preventing abuse. We do not sell personal information.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">Your choices</h2>
          <p className="mt-2">
            You can unsubscribe from marketing emails at any time using the link in each email, or by contacting us.
            You can request access to, correction of, or deletion of your personal data by contacting us.
          </p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-charcoal-900">Contact</h2>
          <p className="mt-2">Questions about this policy can be sent through our <a href="/contact" className="text-accent-600 hover:underline">contact page</a>.</p>
        </section>
      </div>
    </div>
  );
}
