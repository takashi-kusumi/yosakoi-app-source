import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { memberIntros } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { redirectWithMessage } from "@/lib/formRedirect";

/** 管理者: 不適切な自己紹介を非表示にする・戻す */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return redirectWithMessage(request, "/dashboard", { error: "管理者のみ操作できます" });
  }
  const { id } = await context.params;
  const [intro] = await db.select({ isHidden: memberIntros.isHidden }).from(memberIntros).where(eq(memberIntros.memberId, id)).limit(1);
  if (!intro) return redirectWithMessage(request, "/members", { error: "自己紹介が見つかりません" });
  await db.update(memberIntros).set({ isHidden: !intro.isHidden }).where(eq(memberIntros.memberId, id));
  return redirectWithMessage(request, `/members/${id}`, {
    ok: intro.isHidden ? "自己紹介を表示に戻しました" : "自己紹介を非表示にしました（本人と管理者には見えます）",
  });
}
