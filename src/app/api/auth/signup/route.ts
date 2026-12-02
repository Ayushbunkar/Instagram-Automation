import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, workspaces, workspaceMembers, activityLogs } from "@/db/schema";
import { createSession, hashPassword, setSessionCookie } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { slugify } from "@/lib/utils";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Invalid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  workspaceName: z.string().min(2).max(60).optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`signup:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, password, workspaceName } = parsed.data;

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const wsName = workspaceName || `${name.split(" ")[0]}'s Workspace`;
    const wsSlug = `${slugify(wsName) || "workspace"}-${Math.random().toString(36).slice(2, 6)}`;

    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ name, email, passwordHash })
        .returning({ id: users.id, name: users.name, email: users.email });

      const [workspace] = await tx
        .insert(workspaces)
        .values({
          name: wsName,
          slug: wsSlug,
          ownerId: user.id,
          plan: "free",
        })
        .returning();

      await tx.insert(workspaceMembers).values({
        workspaceId: workspace.id,
        userId: user.id,
        role: "owner",
      });

      await tx.insert(activityLogs).values({
        workspaceId: workspace.id,
        userId: user.id,
        action: "user.signed_up",
        entityType: "user",
        entityId: user.id,
      });

      return { user, workspace };
    });

    const session = await createSession(result.user.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
    });
    await setSessionCookie(session.token, session.expiresAt);

    return NextResponse.json({
      user: result.user,
      workspace: result.workspace,
    });
  } catch (err) {
    console.error("Signup error:", err);
    const cause =
      err instanceof Error && err.cause instanceof Error
        ? err.cause.message
        : undefined;
    return NextResponse.json(
      {
        error: "Unable to create account",
        detail: err instanceof Error ? err.message : undefined,
        cause,
      },
      { status: 500 }
    );
  }
}
