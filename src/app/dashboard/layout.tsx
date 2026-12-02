import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { instagramConnections } from "@/db/schema";
import { getAuthContext } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard-shell";

async function DashboardAuthGate({ children }: { children: React.ReactNode }) {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }

  const [igAccount] = await db
    .select({
      id: instagramConnections.id,
      username: instagramConnections.username,
      status: instagramConnections.status,
      isSimulated: instagramConnections.isSimulated,
    })
    .from(instagramConnections)
    .where(eq(instagramConnections.workspaceId, ctx.workspace.id))
    .limit(1);

  return (
    <DashboardShell
      user={ctx.user}
      workspace={ctx.workspace}
      workspaces={ctx.workspaces}
      igAccount={igAccount ?? null}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-xs text-zinc-500">
          Loading workspace...
        </div>
      }
    >
      <DashboardAuthGate>{children}</DashboardAuthGate>
    </Suspense>
  );
}
