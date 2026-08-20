import { NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import {
  generateCategoryPageDraft,
  generateCountryPageDraft,
  generateSupplierSpotlightDraft,
  generateWeeklyNewsletterDraft,
  generateSocialDraftsForSupplier,
} from "@/lib/content";
import { z } from "zod";

const schema = z.object({
  type: z.enum(["category_page", "country_page", "supplier_spotlight", "newsletter", "social_draft"]),
  categoryId: z.string().optional(),
  countryId: z.string().optional(),
  supplierId: z.string().optional(),
});

export async function POST(req: Request) {
  const admin = await requireRole("admin");
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });
  const { type } = parsed.data;

  try {
    let result;
    if (type === "category_page" && parsed.data.categoryId) result = await generateCategoryPageDraft(parsed.data.categoryId);
    else if (type === "country_page" && parsed.data.countryId) result = await generateCountryPageDraft(parsed.data.countryId);
    else if (type === "supplier_spotlight" && parsed.data.supplierId) result = await generateSupplierSpotlightDraft(parsed.data.supplierId);
    else if (type === "newsletter") result = await generateWeeklyNewsletterDraft();
    else if (type === "social_draft" && parsed.data.supplierId) result = await generateSocialDraftsForSupplier(parsed.data.supplierId);
    else return NextResponse.json({ error: "Missing required id for this content type" }, { status: 400 });

    await logAudit({ actorUserId: admin.id, action: "content.generate", entityType: "content_page", meta: { type } });
    return NextResponse.json({ ok: true, result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Generation failed" }, { status: 500 });
  }
}
