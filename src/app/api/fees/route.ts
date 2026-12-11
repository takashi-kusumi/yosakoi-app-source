import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { feeCharges } from "@/db/schema";
import { getTreasurer, createItemsForCharge, addMembersToCharge } from "@/lib/fees";
import { parseChargeInput } from "@/lib/feeInput";
import { newId } from "@/lib/id";

/** 請求を作る（会計担当だけ） */
export async function POST(request: NextRequest) {
  const member = await getTreasurer();
  if (!member) return NextResponse.json({ error: "会計担当だけが使えます" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = await parseChargeInput(body, true);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const [charge] = await db
    .insert(feeCharges)
    .values({ id: newId(), ...parsed.input, createdBy: member.id })
    .returning();
  let count = await createItemsForCharge(charge);
  if (parsed.people.length > 0) {
    // 個別に選んだ人：金額を入れた人はその金額で、空欄の人はきまりから計算
    count += await addMembersToCharge(
      charge,
      parsed.people.map((p) => ({ id: p.memberId, amount: p.amount })),
      true
    );
  }
  return NextResponse.json({ ok: true, id: charge.id, count });
}
