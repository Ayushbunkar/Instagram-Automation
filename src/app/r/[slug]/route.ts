import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { linkClicks, resources } from "@/db/schema";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  const [resource] = await db
    .select()
    .from(resources)
    .where(and(eq(resources.slug, slug), isNull(resources.deletedAt)))
    .limit(1);

  if (!resource) {
    return NextResponse.json({ error: "Resource not found" }, { status: 404 });
  }

  // Record tracked click & increment download count
  await Promise.all([
    db.insert(linkClicks).values({
      workspaceId: resource.workspaceId,
      resourceId: resource.id,
      userAgent: req.headers.get("user-agent"),
      referer: req.headers.get("referer"),
    }),
    db
      .update(resources)
      .set({ downloadCount: sql`${resources.downloadCount} + 1` })
      .where(eq(resources.id, resource.id)),
  ]);

  if (resource.storageProvider === "external" && resource.externalUrl) {
    return NextResponse.redirect(resource.externalUrl);
  }

  if (resource.storageProvider === "supabase" && resource.storagePath) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "reelpilot-resources";
    if (supabaseUrl) {
      return NextResponse.redirect(
        `${supabaseUrl}/storage/v1/object/public/${bucket}/${resource.storagePath}`
      );
    }
  }

  if (resource.fileContentBase64) {
    const buf = Buffer.from(resource.fileContentBase64, "base64");
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": resource.mimeType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${resource.fileName}"`,
        "Content-Length": String(buf.length),
      },
    });
  }

  return NextResponse.json(
    { error: "File content unavailable" },
    { status: 404 }
  );
}
