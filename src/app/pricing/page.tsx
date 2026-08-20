import Link from "next/link";

export const metadata = { title: "Pricing" };

const tiers = [
  {
    name: "Free listing",
    price: "$0",
    audience: "Suppliers",
    features: ["Full profile with MOQ, capabilities, and shipping regions", "Appears in search and category/country pages", "Receive matched buyer leads"],
    cta: { href: "/supplier/onboarding", label: "List for free" },
  },
  {
    name: "Featured placement",
    price: "Contact us",
    audience: "Suppliers",
    features: ["Priority placement in search and homepage", "Featured badge", "Runs in test mode until a payment provider is connected"],
    cta: { href: "/supplier/dashboard", label: "Upgrade from your dashboard" },
  },
  {
    name: "Verified package",
    price: "Contact us",
    audience: "Suppliers",
    features: ["Admin-performed business verification review", "Recently verified badge, refreshed periodically", "Builds buyer trust"],
    cta: { href: "/supplier/dashboard", label: "Request verification" },
  },
  {
    name: "Premium buyer",
    price: "Contact us",
    audience: "Buyers",
    features: ["Priority sourcing-request matching", "Early access to newly researched suppliers", "Downloadable comparison reports"],
    cta: { href: "/buyer/dashboard", label: "Upgrade from your dashboard" },
  },
];

export default function PricingPage() {
  return (
    <div className="container-page py-14">
      <h1 className="section-heading">Pricing</h1>
      <p className="mt-4 max-w-2xl text-charcoal-600">
        Basic listings and sourcing requests are free. Paid tiers run in test mode until a real payment provider is
        connected — see the pricing dashboard for current status.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {tiers.map((t) => (
          <div key={t.name} className="card flex flex-col p-6">
            <span className="badge-neutral w-fit">{t.audience}</span>
            <h2 className="mt-3 text-lg font-semibold text-charcoal-900">{t.name}</h2>
            <p className="mt-1 text-2xl font-semibold text-charcoal-900">{t.price}</p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-charcoal-600">
              {t.features.map((f) => (
                <li key={f}>— {f}</li>
              ))}
            </ul>
            <Link href={t.cta.href} className="btn-secondary mt-5">{t.cta.label}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
