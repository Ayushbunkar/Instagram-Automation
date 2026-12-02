import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { eq, and, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { users, sessions, workspaces, workspaceMembers } from "@/db/schema";
import { randomToken, sha256 } from "./crypto";

const SESSION_COOKIE_NAME = "reelpilot_session";
const WORKSPACE_COOKIE_NAME = "reelpilot_workspace";
const SESSION_TTL_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(
  userId: string,
  meta?: { userAgent?: string | null; ipAddress?: string | null }
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomToken(32);
  const tokenHash = sha256(token);
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
    userAgent: meta?.userAgent ?? null,
    ipAddress: meta?.ipAddress ?? null,
  });

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(WORKSPACE_COOKIE_NAME);
}

export interface AuthContext {
  user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    plan: string;
    role: string;
  };
  workspaces: Array<{
    id: string;
    name: string;
    slug: string;
    plan: string;
    role: string;
  }>;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const tokenHash = sha256(token);
  const now = new Date();

  const [sessionRow] = await db
    .select({
      sessionId: sessions.id,
      userId: users.id,
      email: users.email,
      name: users.name,
      avatarUrl: users.avatarUrl,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, now),
        isNull(users.deletedAt)
      )
    )
    .limit(1);

  if (!sessionRow) return null;

  const memberRows = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      plan: workspaces.plan,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, sessionRow.userId));

  if (memberRows.length === 0) return null;

  const selectedWsId = cookieStore.get(WORKSPACE_COOKIE_NAME)?.value;
  const activeWorkspace =
    memberRows.find((w) => w.id === selectedWsId) ?? memberRows[0];

  return {
    user: {
      id: sessionRow.userId,
      email: sessionRow.email,
      name: sessionRow.name,
      avatarUrl: sessionRow.avatarUrl,
    },
    workspace: activeWorkspace,
    workspaces: memberRows,
  };
}

export async function requireAuthContext(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new Error("UNAUTHORIZED");
  }
  return ctx;
}
