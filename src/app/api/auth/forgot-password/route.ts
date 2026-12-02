import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, users } from "@/db/schema";
import { randomToken, sha256 } from "@/lib/crypto";

const schema = z.object({
  email: z.string().email().toLowerCase(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }

    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, parsed.data.email), isNull(users.deletedAt)))
      .limit(1);

    if (user) {
      const rawToken = randomToken(24);
      await db.insert(passwordResets).values({
        userId: user.id,
        tokenHash: sha256(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });
    }

    // Always return generic success to avoid email enumeration
    return NextResponse.json({
      message:
        "If an account exists for that email, a password reset link has been generated.",
    });
  } catch {
    return NextResponse.json(
      { error: "Could not process request" },
      { status: 500 }
    );
  }
}
