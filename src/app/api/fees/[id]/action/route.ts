import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { feeCharges } from "@/db/schema";
import { addMembersToCharge, getTreasurer, pendingCandidates, recalcCharge } from "@/lib/fees";
import { MAX_FEE_AMOUNT } from "@/lib/feeRules";
import { redirectWithMessage } from "@/lib/formRedirect";

/** 請求まるごとの操作（会計担当だけ）: 計算し直す／新しい人を追加／人を選んで追加／請求を消す */
export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const member = await getTreasurer();
  if (!member) return redirectWithMessage(request, "/dashboard", { error: "会計担当だけが使えます" });
  const { id } = await ctx.params;
  const back = `/fees/${id}`;
  const [charge] = await db.select().from(feeCharges).where(eq(feeCharges.id, id)).limit(1);
  if (!charge) return redirectWithMessage(request, "/fees", { error: "請求が見つかりません" });

  const formData = await request.formData();
  const action = String(formData.get("action") ?? "");

  if (action === "recalc") {
    const n = await recalcCharge(charge);
    return redirectWithMessage(request, back, {
      ok: n > 0 ? `${n}人の金額を計算し直しました` : "金額の変わる人はいませんでした",
    });
  }
  if (action === "addPending") {
    const pending = await pendingCandidates(charge);
    const n = await addMembersToCharge(charge, pending.map((p) => ({ id: p.id })));
    return redirectWithMessage(request, back, { ok: `${n}人を対象に追加しました` });
  }
  if (action === "addMembers") {
    const ids = formData.getAll("memberId").map(String).filter(Boolean);
    if (ids.length === 0) return redirectWithMessage(request, back, { error: "追加する人を選んでください" });
    const entries = ids.map((mid) => {
      const raw = String(formData.get(`amount_${mid}`) ?? "").trim();
      const num = Number(raw);
      return { id: mid, amount: raw !== "" && Number.isInteger(num) && num >= 0 && num <= MAX_FEE_AMOUNT ? num : null };
    });
    if (charge.kind === "OTHER" && entries.some((e) => e.amount === null)) {
      return redirectWithMessage(request, back, { error: "選んだ人の金額を入れてください" });
    }
    const n = await addMembersToCharge(charge, entries);
    return redirectWithMessage(request, back, {
      ok: n > 0 ? `${n}人を対象に追加しました` : "選んだ人はすでに対象に入っています",
    });
  }
  if (action === "delete") {
    await db.delete(feeCharges).where(eq(feeCharges.id, id));
    return redirectWithMessage(request, "/fees", { ok: `「${charge.title}」を消しました` });
  }
  return redirectWithMessage(request, back, { error: "操作が正しくありません" });
}
