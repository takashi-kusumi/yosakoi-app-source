import "server-only";
import { db } from "@/db";
import { eventScheduleRows, eventVenueSlots, events, responses } from "@/db/schema";
import { org } from "@/orgs";
import { computeOwnFlows, type OwnFlow } from "@/lib/venueFlow";
import { and, asc, eq, inArray } from "drizzle-orm";
import { minutesOf } from "@/lib/scheduleParse";
import { parseAttendDays } from "@/lib/multiday";

export type ScheduleRow = typeof eventScheduleRows.$inferSelect;

/** 予定の当日スケジュールを、日（YYYY-MM-DD）ごとにまとめて返す。日の順に並ぶ */
export async function getScheduleByDay(eventId: string): Promise<Map<string, ScheduleRow[]>> {
  const rows = await db
    .select()
    .from(eventScheduleRows)
    .where(eq(eventScheduleRows.eventId, eventId))
    .orderBy(asc(eventScheduleRows.dayKey), asc(eventScheduleRows.sortOrder));
  const map = new Map<string, ScheduleRow[]>();
  for (const r of rows) {
    const list = map.get(r.dayKey) ?? [];
    list.push(r);
    map.set(r.dayKey, list);
  }
  return map;
}

/** いまのJSTの時刻（0:00からの分） */
export function jstNowMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return (get("hour") % 24) * 60 + get("minute");
}

/** 「9:30〜9:45」「10:06〜」「〜8:30」のような時刻の表示（どちらも空なら空文字） */
export function scheduleTimeLabel(row: Pick<ScheduleRow, "startText" | "endText">): string {
  const s = row.startText?.trim() ?? "";
  const e = row.endText?.trim() ?? "";
  if (s && e) return `${s}〜${e}`;
  if (s) return `${s}〜`;
  if (e) return `〜${e}`;
  return "";
}

/**
 * 今の行と、次の演舞を求める。
 * 今の行は「開始 ≦ いま ＜ 終了」の行（終了が無い行は、次の行の開始まで）。次の演舞は、いまより後に始まる演舞の行のうち一番早いもの。
 */
export function pickNowAndNext(rows: ScheduleRow[], nowMin: number) {
  let current: ScheduleRow | null = null;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const start = minutesOf(row.startText);
    if (start === null || start > nowMin) continue;
    let end = minutesOf(row.endText);
    if (end === null) {
      end = rows.slice(i + 1).map((r) => minutesOf(r.startText)).find((m) => m !== null) ?? null;
    }
    if (end !== null && nowMin < end) current = row;
  }
  const next =
    rows
      .filter((r) => r.isPerformance && (minutesOf(r.startText) ?? -1) > nowMin)
      .sort((a, b) => (minutesOf(a.startText) ?? 0) - (minutesOf(b.startText) ?? 0))[0] ?? null;
  return { current, next };
}

/** 今日が当日のしおりがある予定と、その日の行。本人が「参加」「調整中」と答えた予定かも返す */
export async function getTodaySchedulesForMember(memberId: string, todayKey: string) {
  const rows = await db
    .select()
    .from(eventScheduleRows)
    .where(eq(eventScheduleRows.dayKey, todayKey))
    .orderBy(asc(eventScheduleRows.eventId), asc(eventScheduleRows.sortOrder));
  if (rows.length === 0) return [];

  const eventIds = [...new Set(rows.map((r) => r.eventId))];
  const [evs, mine, todaySlots] = await Promise.all([
    db.select().from(events).where(inArray(events.id, eventIds)),
    db
      .select()
      .from(responses)
      .where(and(eq(responses.memberId, memberId), inArray(responses.eventId, eventIds))),
    db
      .select()
      .from(eventVenueSlots)
      .where(and(eq(eventVenueSlots.dayKey, todayKey), inArray(eventVenueSlots.eventId, eventIds))),
  ]);

  return eventIds.flatMap((eventId) => {
    const event = evs.find((e) => e.id === eventId);
    if (!event) return [];
    const response = mine.find((r) => r.eventId === eventId);
    const days = parseAttendDays(response?.attendDays);
    // 片日参加の人は、参加する日だけ「参加」として扱う
    const attendsToday = !days || days.includes(todayKey);
    const participating =
      !!response && (response.status === "ATTENDING" || response.status === "UNDECIDED") && attendsToday;
    const flows = computeOwnFlows(
      todaySlots
        .filter((s) => s.eventId === eventId)
        .map((s) => ({ venue: s.venue, timeText: s.timeText, team: s.teamName })),
      org.ownTeamKeyword
    );
    return [{ event, rows: rows.filter((r) => r.eventId === eventId), participating, flows }];
  });
}

/** 公式の演舞順（取り込み済みのもの）から、自チームの演舞ごとの前後のチームを日ごとに求める */
export async function getOwnFlowsByDay(eventId: string): Promise<Map<string, OwnFlow[]>> {
  const slots = await db.select().from(eventVenueSlots).where(eq(eventVenueSlots.eventId, eventId));
  const byDay = new Map<string, typeof slots>();
  for (const s of slots) byDay.set(s.dayKey, [...(byDay.get(s.dayKey) ?? []), s]);
  const result = new Map<string, OwnFlow[]>();
  for (const [day, list] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    result.set(
      day,
      computeOwnFlows(
        list.map((s) => ({ venue: s.venue, timeText: s.timeText, team: s.teamName })),
        org.ownTeamKeyword
      )
    );
  }
  return result;
}
