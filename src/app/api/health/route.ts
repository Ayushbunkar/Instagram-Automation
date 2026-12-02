import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureDatabaseSchema } from "@/db/ensure-schema";

export async function GET(req: NextRequest) {
  try {
    if (req.nextUrl.searchParams.get("init") === "1") {
      const res = await ensureDatabaseSchema();
      return NextResponse.json({ ok: true, db: "connected", initialized: res.applied });
    }
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ ok: true, db: "connected" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error";
    const cause =
      err instanceof Error && err.cause instanceof Error
        ? { message: err.cause.message, code: (err.cause as { code?: string }).code }
        : null;
    return NextResponse.json({ ok: false, error: message, cause }, { status: 500 });
  }
}
