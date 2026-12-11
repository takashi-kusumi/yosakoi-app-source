import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events, surveyOptions } from "@/db/schema";
import { cleanPrices, feeKindHasEvent, feeKindRoleFromFestival, isFeeKind, MAX_FEE_AMOUNT } from "@/lib/feeRules";

export type ChargeInput = {
  title: string;
  kind: string;
  eventId: string | null;
  dueDate: string | null;
  paymentInfo: string | null;
  prices: ReturnType<typeof cleanPrices>;
  partialAdjust: number;
  lodgingAmount: number;
  lodgingOptionId: string | null;
};

const asInt = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : v === "" || v == null ? 0 : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

/** 請求を作る・直すときの入力を確かめる。まちがいがあれば、画面に出す文章を返す */
export async function parseChargeInput(body: unknown): Promise<{ input: ChargeInput } | { error: string }> {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 80) : "";
  if (!title) return { error: "名前を入れてください" };
  if (!isFeeKind(b.kind)) return { error: "種類を選んでください" };
  const kind = b.kind;

  let eventId: string | null = null;
  if (feeKindHasEvent(kind)) {
    const id = typeof b.eventId === "string" ? b.eventId : "";
    if (!id) return { error: "対象の予定を選んでください" };
    const [e] = await db.select({ id: events.id }).from(events).where(eq(events.id, id)).limit(1);
    if (!e) return { error: "選んだ予定が見つかりません" };
    eventId = id;
  }

  if (feeKindRoleFromFestival(kind)) {
    // 年会費・衣装代：役割を見るお祭り（選ばなくてもよい）
    const id = typeof b.eventId === "string" ? b.eventId : "";
    if (id) {
      const [e] = await db.select({ id: events.id, type: events.type }).from(events).where(eq(events.id, id)).limit(1);
      if (!e || e.type !== "FESTIVAL") return { error: "選んだお祭りが見つかりません" };
      eventId = id;
    }
  }

  const dueRaw = typeof b.dueDate === "string" ? b.dueDate.trim() : "";
  if (dueRaw && !/^\d{4}-\d{2}-\d{2}$/.test(dueRaw)) return { error: "期限の日付が正しくありません" };

  const prices = cleanPrices(b.prices, kind);
  if (!Object.values(prices).some((row) => Object.values(row).some((n) => n > 0))) {
    return { error: "金額のきまりに、1つ以上の金額を入れてください" };
  }

  const partialAdjust = kind === "FESTIVAL" ? asInt(b.partialAdjust, -MAX_FEE_AMOUNT, MAX_FEE_AMOUNT) : 0;
  const lodgingAmount = feeKindHasEvent(kind) ? asInt(b.lodgingAmount, 0, MAX_FEE_AMOUNT) : 0;
  if (partialAdjust === null || lodgingAmount === null) return { error: "加える・引く金額は、整数で入れてください" };

  let lodgingOptionId: string | null = null;
  if (lodgingAmount > 0) {
    const id = typeof b.lodgingOptionId === "string" ? b.lodgingOptionId : "";
    if (!id) return { error: "宿泊の金額を入れたときは、「宿泊する」にあたるアンケートの選択肢を選んでください" };
    const [o] = await db.select({ id: surveyOptions.id }).from(surveyOptions).where(eq(surveyOptions.id, id)).limit(1);
    if (!o) return { error: "選んだアンケートの選択肢が見つかりません" };
    lodgingOptionId = id;
  }

  const info = typeof b.paymentInfo === "string" ? b.paymentInfo.trim().slice(0, 600) : "";
  return {
    input: {
      title,
      kind,
      eventId,
      dueDate: dueRaw || null,
      paymentInfo: info || null,
      prices,
      partialAdjust,
      lodgingAmount,
      lodgingOptionId,
    },
  };
}
