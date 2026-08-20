import Link from "next/link";
import NewsletterForm from "@/components/NewsletterForm";

export default function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-charcoal-700/10 bg-cream-100">
      <div className="container-page grid grid-cols-2 gap-10 py-14 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-500 text-xs font-bold text-white">BH</span>
            <span className="font-semibold text-charcoal-900">BeautySupply Hub</span>
          </div>
          <p className="mt-3 text-sm text-charcoal-600">
            Find beauty manufacturers that accept small orders, compare their requirements, and launch your brand with less guesswork.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-charcoal-900">Buyers</p>
          <ul className="mt-3 space-y-2 text-sm text-charcoal-600">
            <li><Link href="/suppliers" className="hover:text-charcoal-900">Browse suppliers</Link></li>
            <li><Link href="/for-buyers" className="hover:text-charcoal-900">For buyers</Link></li>
            <li><Link href="/sourcing-request" className="hover:text-charcoal-900">Request 3 suppliers</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-charcoal-900">Suppliers</p>
          <ul className="mt-3 space-y-2 text-sm text-charcoal-600">
            <li><Link href="/for-suppliers" className="hover:text-charcoal-900">For suppliers</Link></li>
            <li><Link href="/claim" className="hover:text-charcoal-900">Claim your listing</Link></li>
            <li><Link href="/pricing" className="hover:text-charcoal-900">Pricing</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-charcoal-900">Company</p>
          <ul className="mt-3 space-y-2 text-sm text-charcoal-600">
            <li><Link href="/about" className="hover:text-charcoal-900">About</Link></li>
            <li><Link href="/contact" className="hover:text-charcoal-900">Contact</Link></li>
            <li><Link href="/privacy" className="hover:text-charcoal-900">Privacy policy</Link></li>
            <li><Link href="/terms" className="hover:text-charcoal-900">Terms of service</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-charcoal-700/10 py-8">
        <div className="container-page flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-xs text-charcoal-500">© {new Date().getFullYear()} BeautySupply Hub. All rights reserved.</p>
          <NewsletterForm compact source="footer" />
        </div>
      </div>
    </footer>
  );
}
