import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  automationActions,
  automationKeywords,
  automations,
  automationTriggers,
  instagramConnections,
  instagramMedia,
} from "@/db/schema";
import { requireAuthContext } from "@/lib/auth";

const createAutomationSchema = z.object({
  name: z.string().min(2).max(120),
  connectionId: z.string().uuid(),
  mediaId: z.string().uuid().nullable().optional(),
  igMediaId: z.string().nullable().optional(),
  status: z.enum(["draft", "active", "paused"]).default("active"),
  triggerType: z.enum([
    "any_comment",
    "keyword_comment",
    "dm_keyword",
    "multi_trigger",
  ]),
  matchMode: z.enum(["exact", "contains", "whole_word"]).default("contains"),
  logicalOperator: z.enum(["OR", "AND"]).default("OR"),
  caseSensitive: z.boolean().default(false),
  firstTimeCommenterOnly: z.boolean().default(false),
  ignoreOwnerComments: z.boolean().default(true),
  excludedUsernames: z.array(z.string()).default([]),
  keywords: z
    .array(
      z.object({
        keyword: z.string().min(1),
        resourceId: z.string().uuid().nullable().optional(),
        customDmText: z.string().nullable().optional(),
      })
    )
    .default([]),
  publicReplyEnabled: z.boolean().default(false),
  publicReplyTemplates: z.array(z.string()).default([]),
  dmMessageText: z.string().min(1),
  dmButtonLabel: z.string().nullable().optional(),
  dmButtonUrl: z.string().nullable().optional(),
  resourceIds: z.array(z.string().uuid()).default([]),
  fallbackDmText: z.string().nullable().optional(),
  humanHandoffEnabled: z.boolean().default(false),
});

export async function GET() {
  try {
    const ctx = await requireAuthContext();
    const rows = await db
      .select()
      .from(automations)
      .where(
        and(
          eq(automations.workspaceId, ctx.workspace.id),
          isNull(automations.deletedAt)
        )
      )
      .orderBy(desc(automations.updatedAt));

    const triggers = await db.select().from(automationTriggers);
    const actions = await db.select().from(automationActions);
    const keywords = await db.select().from(automationKeywords);
    const media = await db
      .select()
      .from(instagramMedia)
      .where(eq(instagramMedia.workspaceId, ctx.workspace.id));

    const enriched = rows.map((a) => ({
      ...a,
      trigger: triggers.find((t) => t.automationId === a.id) || null,
      action: actions.find((act) => act.automationId === a.id) || null,
      keywords: keywords.filter((k) => k.automationId === a.id),
      media: media.find((m) => m.id === a.mediaId) || null,
    }));

    return NextResponse.json({ automations: enriched });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to list automations" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuthContext();
    const body = await req.json();
    const parsed = createAutomationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid automation payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Verify connection belongs to workspace
    const [conn] = await db
      .select({ id: instagramConnections.id })
      .from(instagramConnections)
      .where(
        and(
          eq(instagramConnections.id, d.connectionId),
          eq(instagramConnections.workspaceId, ctx.workspace.id)
        )
      )
      .limit(1);

    if (!conn) {
      return NextResponse.json(
        { error: "Instagram connection not found in this workspace" },
        { status: 404 }
      );
    }

    const created = await db.transaction(async (tx) => {
      const [auto] = await tx
        .insert(automations)
        .values({
          workspaceId: ctx.workspace.id,
          connectionId: d.connectionId,
          mediaId: d.mediaId ?? null,
          igMediaId: d.igMediaId ?? null,
          name: d.name,
          status: d.status,
        })
        .returning();

      await tx.insert(automationTriggers).values({
        automationId: auto.id,
        triggerType: d.triggerType,
        matchMode: d.matchMode,
        logicalOperator: d.logicalOperator,
        caseSensitive: d.caseSensitive,
        firstTimeCommenterOnly: d.firstTimeCommenterOnly,
        ignoreOwnerComments: d.ignoreOwnerComments,
        excludedUsernames: d.excludedUsernames,
      });

      if (d.keywords.length > 0) {
        await tx.insert(automationKeywords).values(
          d.keywords.map((k) => ({
            automationId: auto.id,
            keyword: k.keyword.trim(),
            resourceId: k.resourceId ?? null,
            customDmText: k.customDmText ?? null,
          }))
        );
      }

      await tx.insert(automationActions).values({
        automationId: auto.id,
        publicReplyEnabled: d.publicReplyEnabled,
        publicReplyTemplates: d.publicReplyTemplates,
        dmMessageText: d.dmMessageText,
        dmButtonLabel: d.dmButtonLabel ?? null,
        dmButtonUrl: d.dmButtonUrl ?? null,
        resourceIds: d.resourceIds,
        fallbackDmText: d.fallbackDmText ?? null,
        humanHandoffEnabled: d.humanHandoffEnabled,
      });

      await tx.insert(activityLogs).values({
        workspaceId: ctx.workspace.id,
        userId: ctx.user.id,
        action: "automation.created",
        entityType: "automation",
        entityId: auto.id,
        metadata: { name: auto.name, status: auto.status },
      });

      return auto;
    });

    return NextResponse.json({ automation: created }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to create automation" },
      { status: 500 }
    );
  }
}
