import { NextRequest } from "next/server";
import { db } from "@/db";
import { events } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { newId } from "@/lib/id";
import { redirectWithMessage } from "@/lib/formRedirect";
import { resolveAppUrl } from "@/lib/appUrl";
import { syncEventById } from "@/lib/eventSync";
import { calendarErrorNote } from "@/lib/googleCalendar";
import { VALID_EVENT_TYPES as VALID_TYPES, parseJstDatetimeLocal, resolveEndDate, parseEventStart, parseEndDay } from "@/lib/labels";

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return redirectWithMessage(request, "/dashboard", { error: "管理者のみ操作できます" });
  }

  const formData = await request.formData();
  const type = formData.get("type");
  const title = String(formData.get("title") || "").trim();
  const location = String(formData.get("location") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const feeAmountRaw = String(formData.get("feeAmount") || "").trim();

  if (!VALID_TYPES.includes(type as (typeof VALID_TYPES)[number]) || !title) {
    return redirectWithMessage(request, "/admin/events/new", { error: "種類とタイトルは必須です" });
  }

  let feeAmount: number | null = null;
  if (feeAmountRaw) {
    const parsed = Number(feeAmountRaw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return redirectWithMessage(request, "/admin/events/new", { error: "参加費が不正です" });
    }
    feeAmount = parsed;
  }

  const { eventDate, hasStartTime } = parseEventStart(formData);
  const endDay = parseEndDay(formData, eventDate);
  // 開始時刻が未定の予定には、終了時刻を付けない
  const endDate = hasStartTime ? resolveEndDate(eventDate, String(formData.get("endTime") || "")) : null;
  const responseDeadline = parseJstDatetimeLocal(String(formData.get("responseDeadline") || ""));

  const id = newId();
  await db.insert(events).values({
    id,
    type: type as (typeof VALID_TYPES)[number],
    title,
    eventDate,
    hasStartTime,
    endDay,
    endDate,
    responseDeadline,
    location: location || null,
    description: description || null,
    feeAmount,
  });

  const sync = await syncEventById(id, resolveAppUrl(request.nextUrl.origin));
  return redirectWithMessage(request, `/admin/events/${id}`, {
    ok: `予定を作成しました${sync.status === "error" ? calendarErrorNote(sync.message) : ""}`,
  });
}
