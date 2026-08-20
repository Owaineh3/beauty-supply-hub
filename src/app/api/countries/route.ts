import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { countries } from "@/db/schema";

export async function GET() {
  const rows = await db.select().from(countries).orderBy(countries.name);
  return NextResponse.json({ countries: rows });
}
