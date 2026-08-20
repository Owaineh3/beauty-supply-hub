import Link from "next/link";

export const metadata = { title: "How it works" };

const steps = [
  { title: "Search or request", body: "Browse the directory yourself, or tell us what you're launching and we'll match you with relevant suppliers." },
  { title: "Compare requirements", body: "See minimum order quantities, sample availability, lead times, and shipping regions side by side — no guesswork." },
  { title: "Check verification status", body: "Every listing shows exactly how much we've checked, from 'collected from a public source' to 'business verified'." },
  { title: "Contact suppliers directly", body: "Request a quote and we'll connect you with the suppliers matched to your request." },
];

export default function HowItWorksPage() {
  return (
    <div className="container-page py-14">
      <h1 className="section-heading">How BeautySupply Hub works</h1>
      <p className="mt-4 max-w-2xl text-charcoal-600">
        Find beauty manufacturers that accept small orders, compare their requirements, and launch your brand with less guesswork.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
        {steps.map((s, i) => (
          <div key={s.title} className="card p-6">
            <span className="badge-accent">Step {i + 1}</span>
            <h2 className="mt-3 text-lg font-semibold text-charcoal-900">{s.title}</h2>
            <p className="mt-2 text-sm text-charcoal-600">{s.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link href="/suppliers" className="btn-primary">Browse suppliers</Link>
        <Link href="/sourcing-request" className="btn-secondary">Submit a sourcing request</Link>
      </div>
    </div>
  );
}
