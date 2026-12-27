import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { shownNameSql } from "@/lib/memberName";
import { db } from "@/db";
import { feeItems, members } from "@/db/schema";
import { getTreasurer } from "@/lib/fees";
import { FEE_METHODS, MAX_FEE_AMOUNT } from "@/lib/feeRules";
import { redirectWithMessage } from "@/lib/formRedirect";

/** 1人分の操作（会計担当だけ）: 支払い済み／未払いに戻す／免除／対象外／戻す／金額を直す／メモ */
export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string; itemId: string }> }) {
  const member = await getTreasurer();
  if (!member) return redirectWithMessage(request, "/dashboard", { error: "会計担当だけが使えます" });
  const { id, itemId } = await ctx.params;
  const [item] = await db
    .select()
    .from(feeItems)
    .where(and(eq(feeItems.id, itemId), eq(feeItems.chargeId, id)))
    .limit(1);
  const formData = await request.formData();
  const view = formData.get("view") === "excluded" ? "?view=excluded" : "";
  const back = `/fees/${id}${view}#i-${itemId}`;
  if (!item) return redirectWithMessage(request, `/fees/${id}`, { error: "対象の人が見つかりません" });
  const [person] = await db.select({ name: shownNameSql }).from(members).where(eq(members.id, item.memberId)).limit(1);
  const name = person?.name ?? "";
  const now = new Date();
  const action = String(formData.get("action") ?? "");

  if (action === "pay") {
    const method = String(formData.get("method") ?? "");
    const valid = FEE_METHODS.some((m) => m.value === method) ? method : null;
    await db
      .update(feeItems)
      .set({ status: "PAID", paidAt: now, paidMethod: valid, reportedAt: null, returnedAt: null, updatedAt: now })
      .where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, back, { ok: `${name}さんを支払い済みにしました` });
  }
  if (action === "return") {
    // 振り込みが見つからないとき：「払いました」を取り消して、メンバーのホームにまた出す
    await db
      .update(feeItems)
      .set({ reportedAt: null, returnedAt: now, updatedAt: now })
      .where(and(eq(feeItems.id, itemId), eq(feeItems.status, "UNPAID")));
    return redirectWithMessage(request, back, { ok: `${name}さんに差し戻しました（ホームにまた表示されます）` });
  }
  if (action === "unpay" || action === "restore") {
    await db
      .update(feeItems)
      .set({ status: "UNPAID", paidAt: null, paidMethod: null, reportedAt: null, returnedAt: null, updatedAt: now })
      .where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, back, {
      ok: action === "unpay" ? `${name}さんを未払いに戻しました` : `${name}さんを対象に戻しました`,
    });
  }
  if (action === "waive") {
    await db
      .update(feeItems)
      .set({ status: "WAIVED", paidAt: null, paidMethod: null, reportedAt: null, returnedAt: null, updatedAt: now })
      .where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, back, { ok: `${name}さんを免除にしました` });
  }
  if (action === "exclude") {
    await db
      .update(feeItems)
      .set({ status: "EXCLUDED", paidAt: null, paidMethod: null, reportedAt: null, returnedAt: null, updatedAt: now })
      .where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, `/fees/${id}`, { ok: `${name}さんを対象外にしました（一覧の下の「対象外の人」から戻せます）` });
  }
  if (action === "amount") {
    const raw = String(formData.get("amount") ?? "").trim();
    const n = Number(raw);
    if (raw === "" || !Number.isInteger(n) || n < 0 || n > MAX_FEE_AMOUNT) {
      return redirectWithMessage(request, back, { error: "金額は0以上の整数で入れてください" });
    }
    await db.update(feeItems).set({ amount: n, manualAmount: true, updatedAt: now }).where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, back, { ok: `${name}さんの金額を${n.toLocaleString("ja-JP")}円にしました` });
  }
  if (action === "note") {
    const note = String(formData.get("note") ?? "").trim().slice(0, 200);
    await db.update(feeItems).set({ note: note || null, updatedAt: now }).where(eq(feeItems.id, itemId));
    return redirectWithMessage(request, back, { ok: "メモを保存しました" });
  }
  return redirectWithMessage(request, back, { error: "操作が正しくありません" });
}
