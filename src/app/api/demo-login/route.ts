import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { createSession } from "@/lib/auth";
import { resolveAppUrl } from "@/lib/appUrl";
import { org } from "@/orgs";

/**
 * デモ用ログイン（画面写真・動画を撮るためのもの）。
 * デモ用の団体（demoMode）のときだけ使える。Vercel の本番（VERCEL_ENV=production）では、団体の設定に関わらず 404 にする。
 */
export async function GET(request: NextRequest) {
  if (!org.demoMode || process.env.VERCEL_ENV === "production") {
    return new NextResponse("Not found", { status: 404 });
  }
  const id = request.nextUrl.searchParams.get("as") ?? "";
  const [member] = await db
    .select()
    .from(members)
    .where(and(eq(members.id, id), eq(members.isActive, true), eq(members.isGuest, false)))
    .limit(1);
  if (!member) {
    return new NextResponse("そのメンバーはいません", { status: 404 });
  }
  await createSession({ memberId: member.id, role: member.role });
  const appUrl = resolveAppUrl(request.nextUrl.origin);
  return NextResponse.redirect(new URL("/dashboard", appUrl));
}
