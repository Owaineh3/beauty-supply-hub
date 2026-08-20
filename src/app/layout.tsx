import type { Metadata } from "next";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Providers } from "@/lib/providers";

export const metadata: Metadata = {
  title: {
    default: "BeautySupply Hub — Low-MOQ private-label beauty suppliers",
    template: "%s · BeautySupply Hub",
  },
  description:
    "Find beauty manufacturers that accept small orders, compare their requirements, and launch your brand with less guesswork.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Providers>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
