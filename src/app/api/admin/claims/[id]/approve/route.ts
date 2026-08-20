import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { supplierClaims, suppliers, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";
import { sendEmail } from "@/lib/email/provider";
import { genericNotificationEmail } from "@/lib/email/templates";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const admin = await requireRole("admin");
  const [claim] = await db.select().from(supplierClaims).where(eq(supplierClaims.id, params.id)).limit(1);
  if (!claim) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let userId = claim.userId;
  if (!userId) {
    // The claimant may not have an account yet — link by email if one
    // already exists, otherwise leave ownership unset (they can re-claim
    // once they register, or an admin can link it manually).
    const [existingUser] = await db.select().from(users).where(eq(users.email, claim.contactEmail)).limit(1);
    userId = existingUser?.id || null;
  }

  await db
    .update(supplierClaims)
    .set({ status: "approved", reviewedByUserId: admin.id, reviewedAt: new Date() })
    .where(eq(supplierClaims.id, params.id));

  await db
    .update(suppliers)
    .set({ status: "claimed", ownerUserId: userId || undefined, updatedAt: new Date() })
    .where(eq(suppliers.id, claim.supplierId));

  if (userId) {
    await notifyUser({ userId, type: "claim_approved", title: "Your listing claim was approved", link: "/supplier/dashboard" });
  }
  const { subject, html } = genericNotificationEmail({
    title: "Your listing claim was approved",
    body: "You can now edit your BeautySupply Hub listing from your supplier dashboard.",
  });
  await sendEmail({ to: claim.contactEmail, subject, html, tag: "claim_approved" });

  await logAudit({ actorUserId: admin.id, action: "claim.approve", entityType: "supplier_claim", entityId: params.id });

  return NextResponse.json({ ok: true });
}
