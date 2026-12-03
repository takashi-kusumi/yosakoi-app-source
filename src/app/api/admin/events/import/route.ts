import { NextRequest } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { newId } from "@/lib/id";
import { redirectWithMessage } from "@/lib/formRedirect";
import { resolveAppUrl } from "@/lib/appUrl";
import { syncEventById } from "@/lib/eventSync";
import { CALENDAR_ERROR_NOTE } from "@/lib/googleCalendar";
import { parseJstDatetimeLocal, resolveEndDate } from "@/lib/labels";
import { parseCsv, validateImport } from "@/lib/eventImport";

const BACK = "/admin/events/import";

/**
 * CSVの予定をまとめて登録する。確認画面（ブラウザ）で読み取ったCSVの文字列をそのまま受け取り、
 * サーバーでも同じ検証をし直してから登録する。同じ種類・タイトル・開始日時の予定が既にあれば飛ばす（二重登録の防止）。
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return redirectWithMessage(request, "/dashboard", { error: "管理者のみ操作できます" });
  }

  const formData = await request.formData();
  const csv = String(formData.get("csv") || "");
  const { rows, error } = validateImport(parseCsv(csv));
  if (error) return redirectWithMessage(request, BACK, { error });
  const bad = rows.find((r) => r.errors.length > 0);
  if (bad) return redirectWithMessage(request, BACK, { error: `${bad.line}行目: ${bad.errors[0]}` });

  const items = rows.map((r) => {
    const e = r.event!;
    const eventDate = e.day ? parseJstDatetimeLocal(`${e.day}T${e.startTime ?? "00:00"}`) : null;
    return {
      e,
      eventDate,
      hasStartTime: !!e.startTime || !e.day,
      endDate: e.startTime && e.endTime ? resolveEndDate(eventDate, e.endTime) : null,
      responseDeadline: e.deadline ? parseJstDatetimeLocal(e.deadline) : null,
    };
  });

  // 二重登録の防止: 同じ種類・タイトル・開始日時の予定が既にあるものは飛ばす
  const titles = [...new Set(items.map((i) => i.e.title))];
  const existing = titles.length
    ? await db
        .select({ type: events.type, title: events.title, eventDate: events.eventDate })
        .from(events)
        .where(inArray(events.title, titles))
    : [];
  const keyOf = (type: string, title: string, d: Date | null) => `${type}|${title}|${d ? d.getTime() : "none"}`;
  const existingKeys = new Set(existing.map((x) => keyOf(x.type, x.title, x.eventDate)));

  const appUrl = resolveAppUrl(request.nextUrl.origin);
  let created = 0;
  let skipped = 0;
  let calendarFailed = false;
  for (const item of items) {
    const key = keyOf(item.e.type, item.e.title, item.eventDate);
    if (existingKeys.has(key)) {
      skipped++;
      continue;
    }
    existingKeys.add(key);
    const id = newId();
    await db.insert(events).values({
      id,
      type: item.e.type,
      title: item.e.title,
      eventDate: item.eventDate,
      hasStartTime: item.hasStartTime,
      endDay: item.e.endDay,
      endDate: item.endDate,
      responseDeadline: item.responseDeadline,
      location: item.e.location,
      description: item.e.description,
      feeAmount: item.e.feeAmount,
    });
    created++;
    const sync = await syncEventById(id, appUrl);
    if (sync.status === "error") calendarFailed = true;
  }

  return redirectWithMessage(request, "/admin", {
    ok:
      `${created}件の予定を登録しました` +
      (skipped ? `（${skipped}件は同じ予定が既にあるため飛ばしました）` : "") +
      (calendarFailed ? CALENDAR_ERROR_NOTE : ""),
  });
}
