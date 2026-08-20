import { requireRole } from "@/lib/session";
import Link from "next/link";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/suppliers", label: "Suppliers" },
  { href: "/admin/research", label: "Research queue" },
  { href: "/admin/claims", label: "Claims" },
  { href: "/admin/buyer-requests", label: "Buyer requests" },
  { href: "/admin/marketing", label: "Marketing" },
  { href: "/admin/automation", label: "Automation health" },
  { href: "/admin/settings", label: "Settings" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole("admin");

  return (
    <div className="container-page py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-charcoal-700 hover:bg-cream-200">
              {item.label}
            </Link>
          ))}
        </nav>
        <div>{children}</div>
      </div>
    </div>
  );
}
