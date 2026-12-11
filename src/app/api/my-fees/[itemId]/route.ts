import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { feeItems } from "@/db/schema";
import { getCurrentMember } from "@/lib/auth";
import { features } from "@/orgs";
import { redirectWithMessage } from "@/lib/formRedirect";

/** メンバー本人の操作: 「払いました」を知らせる／取り消す（支払い済みにするのは会計担当だけ） */
export async function POST(request: NextRequest, ctx: { params: Promise<{ itemId: string }> }) {
  const member = await getCurrentMember();
  if (!member || !features.fees) return redirectWithMessage(request, "/dashboard", { error: "ログインしてください" });
  const { itemId } = await ctx.params;
  // 自分の請求で、まだ未払いのものだけ（他の人の分は触れない）
  const [item] = await db
    .select({ id: feeItems.id })
    .from(feeItems)
    .where(and(eq(feeItems.id, itemId), eq(feeItems.memberId, member.id), eq(feeItems.status, "UNPAID")))
    .limit(1);
  if (!item) return redirectWithMessage(request, "/my-fees", { error: "対象の請求が見つかりません" });
  const formData = await request.formData();
  const action = String(formData.get("action") ?? "");
  const now = new Date();
  if (action === "report") {
    await db.update(feeItems).set({ reportedAt: now, returnedAt: null, updatedAt: now }).where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, "/my-fees", { ok: "お知らせしました。会計担当が確認します" });
  }
  if (action === "cancel") {
    await db.update(feeItems).set({ reportedAt: null, updatedAt: now }).where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, "/my-fees", { ok: "取り消しました" });
  }
  return redirectWithMessage(request, "/my-fees", { error: "操作が正しくありません" });
}
