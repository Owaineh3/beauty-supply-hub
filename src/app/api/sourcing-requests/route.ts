import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { buyerRequests, matches, suppliers, categories, countries } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { sourcingRequestSchema } from "@/lib/validation/schemas";
import { checkRateLimit, rateLimitKeyFromRequest } from "@/lib/rateLimit";
import { matchSuppliersForRequest } from "@/lib/matching";
import { notifyAdmin, notifyUser } from "@/lib/notify";
import { sendEmail } from "@/lib/email/provider";
import { buyerRequestReceivedEmail, supplierLeadNotificationEmail } from "@/lib/email/templates";
import { getSession } from "@/lib/session";

export async function POST(req: Request) {
  const { allowed } = checkRateLimit(rateLimitKeyFromRequest(req, "sourcing_request"), { limit: 5, windowMs: 10 * 60_000 });
  if (!allowed) return NextResponse.json({ error: "Too many requests — please try again later." }, { status: 429 });

  const body = await req.json().catch(() => null);
  const parsed = sourcingRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check the form for errors.", issues: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;
  const session = await getSession();

  const [request] = await db
    .insert(buyerRequests)
    .values({
      userId: session?.user?.id,
      name: data.name,
      businessName: data.businessName || undefined,
      email: data.email,
      phoneWhatsapp: data.phoneWhatsapp || undefined,
      countryId: data.countryId || undefined,
      region: data.region || undefined,
      categoryId: data.categoryId || undefined,
      specificProducts: data.specificProducts || undefined,
      preferredBrands: data.preferredBrands || undefined,
      estimatedQuantity: data.estimatedQuantity || undefined,
      budgetRange: data.budgetRange || undefined,
      deliveryRegion: data.deliveryRegion || undefined,
      targetLaunchDate: data.targetLaunchDate ? new Date(data.targetLaunchDate) : undefined,
      additionalNotes: data.additionalNotes || undefined,
      contactPermission: data.contactPermission === false || data.contactPermission === "false" ? false : true,
      status: "matching",
    })
    .returning();

  // Run the matching engine synchronously — the candidate pool is small
  // enough (MVP scale) that this completes well within a request/response
  // cycle. See src/lib/matching.ts for the scoring breakdown.
  const results = await matchSuppliersForRequest({
    categoryId: data.categoryId,
    countryId: data.countryId,
    deliveryRegionText: data.deliveryRegion || data.region,
    specificProducts: data.specificProducts,
    preferredBrands: data.preferredBrands,
    limit: 5,
  });

  if (results.length > 0) {
    await db.insert(matches).values(
      results.map((r) => ({
        buyerRequestId: request.id,
        supplierId: r.supplierId,
        score: r.score,
        reasons: JSON.stringify(r.reasons),
        source: "auto",
        status: "sent",
        notifiedAt: new Date(),
      }))
    );

    const matchedSuppliers = await db.select().from(suppliers).where(inArray(suppliers.id, results.map((r) => r.supplierId)));
    const [category] = data.categoryId ? await db.select().from(categories).where(eq(categories.id, data.categoryId)).limit(1) : [];

    for (const s of matchedSuppliers) {
      await db.update(suppliers).set({ leadsReceived: s.leadsReceived + 1 }).where(eq(suppliers.id, s.id));
      if (s.businessEmail) {
        const { subject, html } = supplierLeadNotificationEmail({
          businessName: s.businessName,
          category: category?.name || "beauty products",
          leadsUrl: `${process.env.PUBLIC_APP_URL || ""}/supplier/dashboard/leads`,
        });
        await sendEmail({ to: s.businessEmail, subject, html, tag: "supplier_lead_notification" });
      }
      if (s.ownerUserId) {
        await notifyUser({
          userId: s.ownerUserId,
          type: "new_lead",
          title: `New buyer lead: ${category?.name || "sourcing request"}`,
          link: "/supplier/dashboard/leads",
        });
      }
    }

    await db.update(buyerRequests).set({ status: "sent_to_suppliers" }).where(eq(buyerRequests.id, request.id));
  } else {
    await db.update(buyerRequests).set({ status: "no_match" }).where(eq(buyerRequests.id, request.id));
  }

  const { subject, html } = buyerRequestReceivedEmail({ name: data.name });
  await sendEmail({ to: data.email, subject, html, tag: "buyer_request_received" });

  await notifyAdmin({
    type: "new_buyer_request",
    title: `New sourcing request from ${data.name}`,
    body: `${results.length} supplier${results.length === 1 ? "" : "s"} matched automatically.`,
    link: `/admin/buyer-requests/${request.id}`,
  });

  return NextResponse.json({ ok: true, requestId: request.id, matchCount: results.length });
}
