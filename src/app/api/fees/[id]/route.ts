import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { feeCharges } from "@/db/schema";
import { getTreasurer, recalcCharge } from "@/lib/fees";
import { parseChargeInput } from "@/lib/feeInput";

/** 請求の内容を直す（会計担当だけ）。直したあと、未払い・金額を直していない人の金額を計算し直す */
export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const member = await getTreasurer();
  if (!member) return NextResponse.json({ error: "会計担当だけが使えます" }, { status: 403 });
  const { id } = await ctx.params;
  const [existing] = await db.select().from(feeCharges).where(eq(feeCharges.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: "請求が見つかりません" }, { status: 404 });
  const body = await request.json().catch(() => null);
  const parsed = await parseChargeInput(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  // 種類と対象の予定は、あとから変えられない（一覧の人がずれるため）
  const { kind: _k, eventId: _e, ...rest } = parsed.input;
  void _k;
  void _e;
  const [updated] = await db
    .update(feeCharges)
    .set({ ...rest, updatedAt: new Date() })
    .where(eq(feeCharges.id, id))
    .returning();
  const changed = await recalcCharge(updated);
  return NextResponse.json({ ok: true, changed });
}
