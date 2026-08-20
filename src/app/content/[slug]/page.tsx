import { db } from "@/db/client";
import { contentPages } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const [page] = await db.select().from(contentPages).where(and(eq(contentPages.slug, params.slug), eq(contentPages.status, "published"))).limit(1);
  if (!page) return {};
  return { title: page.seoTitle || page.title, description: page.metaDescription || undefined };
}

export default async function PublicContentPage({ params }: { params: { slug: string } }) {
  const [page] = await db.select().from(contentPages).where(and(eq(contentPages.slug, params.slug), eq(contentPages.status, "published"))).limit(1);
  if (!page) notFound();

  return (
    <div className="container-page max-w-3xl py-14">
      <span className="badge-neutral capitalize">{page.type.replace(/_/g, " ")}</span>
      <h1 className="section-heading mt-3">{page.title}</h1>
      <article className="mt-6 whitespace-pre-wrap text-charcoal-700 leading-relaxed">{page.body}</article>
    </div>
  );
}
