// Payment provider abstraction.
//
// No card data is ever stored by this app. When PAYMENT_SECRET_KEY is not
// set, the "test_mode" provider below simulates a successful charge
// immediately and records it clearly as testMode: true — this lets every
// monetization flow (featured listing, verified package, premium buyer,
// sponsored category, comparison report) be fully exercised in demos
// without a real payment processor. When PAYMENT_SECRET_KEY is set, this
// file is the one place that should be extended to call a real processor
// (e.g. Stripe Checkout) — everything else in the app calls createCharge()
// and never touches provider details directly.

import { db } from "@/db/client";
import { payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { InferSelectModel } from "drizzle-orm";

export type PaymentType =
  | "featured_listing"
  | "verified_package"
  | "premium_buyer"
  | "sponsored_category"
  | "comparison_report";

export type Payment = InferSelectModel<typeof payments>;

export async function createCharge(opts: {
  userId?: string;
  supplierId?: string;
  type: PaymentType;
  amountCents: number;
  currency?: string;
}): Promise<Payment> {
  const hasRealProvider = !!process.env.PAYMENT_SECRET_KEY;

  const [payment] = await db
    .insert(payments)
    .values({
      userId: opts.userId,
      supplierId: opts.supplierId,
      type: opts.type,
      amountCents: opts.amountCents,
      currency: opts.currency || "usd",
      provider: hasRealProvider ? "stripe" : "test_mode",
      testMode: !hasRealProvider,
      // NOTE: a real integration would set status to "pending" here and
      // flip it to "paid" from a webhook. Since no processor is configured,
      // the MVP marks test-mode charges paid immediately so downstream
      // flows (featuring a listing, granting entitlements) are testable.
      status: hasRealProvider ? "pending" : "paid",
      providerRef: hasRealProvider ? undefined : `test_${Date.now()}`,
    })
    .returning();

  return payment;
}

export async function markPaymentStatus(paymentId: string, status: Payment["status"], failureReason?: string) {
  await db
    .update(payments)
    .set({ status, failureReason, updatedAt: new Date() })
    .where(eq(payments.id, paymentId));
}

export function isPaymentsLive(): boolean {
  return !!process.env.PAYMENT_SECRET_KEY;
}
