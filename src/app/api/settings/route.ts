import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  automations,
  instagramConnections,
  resources,
  users,
  workspaces,
} from "@/db/schema";
import { clearSessionCookie, requireAuthContext } from "@/lib/auth";

const updateSchema = z.object({
  userName: z.string().min(2).max(80).optional(),
  workspaceName: z.string().min(2).max(60).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    if (parsed.data.userName) {
      await db
        .update(users)
        .set({ name: parsed.data.userName, updatedAt: new Date() })
        .where(eq(users.id, ctx.user.id));
    }

    if (parsed.data.workspaceName) {
      await db
        .update(workspaces)
        .set({ name: parsed.data.workspaceName, updatedAt: new Date() })
        .where(eq(workspaces.id, ctx.workspace.id));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const [wsAutomations, wsResources, wsConnections] = await Promise.all([
      db
        .select()
        .from(automations)
        .where(eq(automations.workspaceId, ctx.workspace.id)),
      db
        .select({
          id: resources.id,
          name: resources.name,
          fileName: resources.fileName,
          slug: resources.slug,
          downloadCount: resources.downloadCount,
          createdAt: resources.createdAt,
        })
        .from(resources)
        .where(eq(resources.workspaceId, ctx.workspace.id)),
      db
        .select({
          id: instagramConnections.id,
          username: instagramConnections.username,
          accountType: instagramConnections.accountType,
          status: instagramConnections.status,
          lastSyncedAt: instagramConnections.lastSyncedAt,
        })
        .from(instagramConnections)
        .where(eq(instagramConnections.workspaceId, ctx.workspace.id)),
    ]);

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      workspace: ctx.workspace,
      instagramConnections: wsConnections,
      automations: wsAutomations,
      resources: wsResources,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const ctx = await requireAuthContext();
    await db
      .update(users)
      .set({ deletedAt: new Date() })
      .where(eq(users.id, ctx.user.id));
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
