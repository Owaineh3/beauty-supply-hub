import Link from "next/link";
import { getSession } from "@/lib/session";
import UserMenu from "@/components/UserMenu";

const NAV = [
  { href: "/suppliers", label: "Browse suppliers" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-suppliers", label: "For suppliers" },
  { href: "/for-buyers", label: "For buyers" },
  { href: "/pricing", label: "Pricing" },
];

export default async function SiteHeader() {
  const session = await getSession();

  return (
    <header className="sticky top-0 z-40 border-b border-charcoal-700/10 bg-cream-50/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-sm font-bold text-white">BH</span>
          <span className="text-base font-semibold tracking-tight text-charcoal-900">BeautySupply Hub</span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal-700 hover:bg-cream-200">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/sourcing-request" className="btn-secondary hidden sm:inline-flex">
            Request 3 suppliers
          </Link>
          <Link href="/claim" className="btn-primary hidden sm:inline-flex">
            List your business
          </Link>
          <UserMenu session={session as any} />
        </div>
      </div>
    </header>
  );
}
