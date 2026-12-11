import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { feeCharges } from "@/db/schema";
import { getTreasurer, createItemsForCharge } from "@/lib/fees";
import { parseChargeInput } from "@/lib/feeInput";
import { newId } from "@/lib/id";

/** 請求を作る（会計担当だけ） */
export async function POST(request: NextRequest) {
  const member = await getTreasurer();
  if (!member) return NextResponse.json({ error: "会計担当だけが使えます" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = await parseChargeInput(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const [charge] = await db
    .insert(feeCharges)
    .values({ id: newId(), ...parsed.input, createdBy: member.id })
    .returning();
  const count = await createItemsForCharge(charge);
  return NextResponse.json({ ok: true, id: charge.id, count });
}
