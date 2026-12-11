import "server-only";
import { db } from "@/db";
import { eventScheduleRows, eventVenueSlots, events } from "@/db/schema";
import { org } from "@/orgs";
import { computeOwnFlows, type OwnFlow } from "@/lib/venueFlow";
import { and, asc, eq, inArray } from "drizzle-orm";
import { minutesOf } from "@/lib/scheduleParse";
import { isChangeWindow } from "@/lib/scheduleChange";

export type ScheduleRow = typeof eventScheduleRows.$inferSelect;

/** 前日の18時より前に直した分は「変更あり」にしない（変更前の時間・場所を消して返す） */
function withChangeWindow(row: ScheduleRow): ScheduleRow {
  if (!row.changedFrom && !row.placeChangedFrom) return row;
  if (isChangeWindow(row.dayKey, row.updatedAt)) return row;
  return { ...row, changedFrom: null, placeChangedFrom: null };
}

/** 予定の当日スケジュールを、日（YYYY-MM-DD）ごとにまとめて返す。日の順に並ぶ */
export async function getScheduleByDay(eventId: string): Promise<Map<string, ScheduleRow[]>> {
  const rows = await db
    .select()
    .from(eventScheduleRows)
    .where(eq(eventScheduleRows.eventId, eventId))
    .orderBy(asc(eventScheduleRows.dayKey), asc(eventScheduleRows.sortOrder));
  const map = new Map<string, ScheduleRow[]>();
  for (const r of rows.map(withChangeWindow)) {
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

/**
 * 行を「終わった」「いま」「これから」に分ける。
 * 終わりの時刻が無い行は、次の行の開始までとみなす。時刻がまったく無い行は「これから」に入れる。
 */
export function splitRowsByNow(rows: ScheduleRow[], nowMin: number) {
  const past: ScheduleRow[] = [];
  const upcoming: ScheduleRow[] = [];
  let current: ScheduleRow | null = null;
  rows.forEach((row, i) => {
    const start = minutesOf(row.startText);
    let end = minutesOf(row.endText);
    if (end === null) end = rows.slice(i + 1).map((r) => minutesOf(r.startText)).find((m) => m !== null) ?? null;
    if (start !== null && start > nowMin) {
      upcoming.push(row);
    } else if (end !== null && end <= nowMin) {
      past.push(row);
    } else if (start !== null && end !== null && start <= nowMin && nowMin < end) {
      current = row;
    } else if (start !== null && end === null) {
      // 最後の行で終わりが分からないとき: 開始から30分たっていたら終わったことにする
      (nowMin >= start + 30 ? past : upcoming).push(row);
    } else {
      upcoming.push(row);
    }
  });
  return { past, current: current as ScheduleRow | null, upcoming };
}

/** ホームなどで出す「最終更新」の時刻（行のうち一番新しい更新） */
export function latestUpdate(rows: ScheduleRow[]): Date | null {
  return rows.reduce<Date | null>((a, r) => (!a || r.updatedAt > a ? r.updatedAt : a), null);
}

/** 「YYYY-MM-DD」の次の日 */
function nextDayKey(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export type HomeSchedule = {
  event: typeof events.$inferSelect;
  dayKey: string;
  /** 明日の分か（前日の17時から、集合を先に見せるため） */
  isTomorrow: boolean;
  rows: ScheduleRow[];
  flows: OwnFlow[];
};

/** 集合を前日から見せる時刻（JSTの17時） */
export const GATHER_PREVIEW_FROM_MINUTES = 17 * 60;

/**
 * ホームに出す当日スケジュール。今日が当日のしおりがある予定と、前日の17時以降は明日の分。
 * 回答（参加・不参加など）に関わらず、メンバー全員に出す。
 */
export async function getHomeSchedules(todayKey: string, now: Date = new Date()): Promise<HomeSchedule[]> {
  const tomorrowKey = nextDayKey(todayKey);
  const showTomorrow = jstNowMinutes(now) >= GATHER_PREVIEW_FROM_MINUTES;
  const dayKeys = showTomorrow ? [todayKey, tomorrowKey] : [todayKey];

  const rows = (
    await db
      .select()
      .from(eventScheduleRows)
      .where(inArray(eventScheduleRows.dayKey, dayKeys))
      .orderBy(asc(eventScheduleRows.eventId), asc(eventScheduleRows.dayKey), asc(eventScheduleRows.sortOrder))
  ).map(withChangeWindow);
  if (rows.length === 0) return [];

  const eventIds = [...new Set(rows.map((r) => r.eventId))];
  const [evs, slots] = await Promise.all([
    db.select().from(events).where(inArray(events.id, eventIds)),
    db
      .select()
      .from(eventVenueSlots)
      .where(and(inArray(eventVenueSlots.dayKey, dayKeys), inArray(eventVenueSlots.eventId, eventIds))),
  ]);

  const result: HomeSchedule[] = [];
  for (const dayKey of dayKeys) {
    for (const eventId of eventIds) {
      const event = evs.find((e) => e.id === eventId);
      const dayRows = rows.filter((r) => r.eventId === eventId && r.dayKey === dayKey);
      if (!event || dayRows.length === 0) continue;
      const flows = computeOwnFlows(
        slots
          .filter((s) => s.eventId === eventId && s.dayKey === dayKey)
          .map((s) => ({ venue: s.venue, timeText: s.timeText, team: s.teamName })),
        org.ownTeamKeyword
      );
      result.push({ event, dayKey, isTomorrow: dayKey !== todayKey, rows: dayRows, flows });
    }
  }
  return result;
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
