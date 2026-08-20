import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { savedSuppliers } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { z } from "zod";

const schema = z.object({ supplierId: z.string().min(1) });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  await db
    .insert(savedSuppliers)
    .values({ userId: session.user.id, supplierId: parsed.data.supplierId })
    .onConflictDoNothing();

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  await db
    .delete(savedSuppliers)
    .where(and(eq(savedSuppliers.userId, session.user.id), eq(savedSuppliers.supplierId, parsed.data.supplierId)));

  return NextResponse.json({ ok: true });
}
