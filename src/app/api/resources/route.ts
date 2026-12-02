import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, resources } from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";
import { slugify } from "@/lib/utils";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_PREFIXES = [
  "application/pdf",
  "image/",
  "application/zip",
  "application/x-zip-compressed",
  "text/plain",
  "application/vnd.openxmlformats-officedocument",
  "application/msword",
];

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const rows = await db
      .select({
        id: resources.id,
        name: resources.name,
        fileName: resources.fileName,
        mimeType: resources.mimeType,
        sizeBytes: resources.sizeBytes,
        slug: resources.slug,
        storageProvider: resources.storageProvider,
        externalUrl: resources.externalUrl,
        accessType: resources.accessType,
        downloadCount: resources.downloadCount,
        createdAt: resources.createdAt,
      })
      .from(resources)
      .where(
        and(
          eq(resources.workspaceId, ctx.workspace.id),
          isNull(resources.deletedAt)
        )
      )
      .orderBy(desc(resources.createdAt));

    return NextResponse.json({ resources: rows });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load resources" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await req.json();
      const name = String(body.name || "").trim();
      const externalUrl = String(body.externalUrl || "").trim();
      if (!name || !externalUrl) {
        return NextResponse.json(
          { error: "Name and external URL are required" },
          { status: 400 }
        );
      }
      const slug = `${slugify(name) || "link"}-${Math.random().toString(36).slice(2, 7)}`;
      const [created] = await db
        .insert(resources)
        .values({
          workspaceId: ctx.workspace.id,
          name,
          fileName: name,
          mimeType: "text/uri-list",
          sizeBytes: 0,
          slug,
          storageProvider: "external",
          externalUrl,
          accessType: "tracked",
        })
        .returning();

      return NextResponse.json({ resource: created }, { status: 201 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const customName = String(formData.get("name") || "").trim();

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 10MB limit" },
        { status: 400 }
      );
    }

    const isAllowed = ALLOWED_MIME_PREFIXES.some((p) =>
      file.type.startsWith(p)
    );
    if (!isAllowed && file.type) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const name = customName || file.name;
    const slug = `${slugify(name) || "file"}-${Math.random().toString(36).slice(2, 7)}`;

    let storageProvider = "database";
    let storagePath: string | null = null;
    let fileContentBase64: string | null = buffer.toString("base64");

    // Upload to Supabase Storage if service role key is configured
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "reelpilot-resources";

    if (supabaseUrl && supabaseKey) {
      const objectPath = `${ctx.workspace.id}/${slug}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const uploadRes = await fetch(
        `${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${supabaseKey}`,
            "Content-Type": file.type || "application/octet-stream",
          },
          body: buffer,
        }
      );

      if (uploadRes.ok) {
        storageProvider = "supabase";
        storagePath = objectPath;
        fileContentBase64 = null;
      }
    }

    const [created] = await db
      .insert(resources)
      .values({
        workspaceId: ctx.workspace.id,
        name,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        slug,
        storageProvider,
        storagePath,
        fileContentBase64,
        accessType: "tracked",
      })
      .returning({
        id: resources.id,
        name: resources.name,
        fileName: resources.fileName,
        mimeType: resources.mimeType,
        sizeBytes: resources.sizeBytes,
        slug: resources.slug,
        storageProvider: resources.storageProvider,
        accessType: resources.accessType,
        downloadCount: resources.downloadCount,
        createdAt: resources.createdAt,
      });

    await db.insert(activityLogs).values({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      action: "resource.uploaded",
      entityType: "resource",
      entityId: created.id,
      metadata: { name: created.name, sizeBytes: created.sizeBytes },
    });

    return NextResponse.json({ resource: created }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to upload resource" },
      { status: 500 }
    );
  }
}
