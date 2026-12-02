// 複数日にまたがる予定（2日間のお祭りなど）と、片日参加の扱い。サーバー・クライアントどちらからも使える。
import { jstDateKey } from "@/lib/calendar";
import { addDaysKey } from "@/lib/recurrence";

/** 1つの予定で設定できる最大の日数 */
export const MAX_EVENT_DAYS = 7;

type EventDays = { eventDate: Date | string | null; endDay?: string | null };

const toDate = (d: Date | string) => (typeof d === "string" ? new Date(d) : d);

/** 予定の各日（"YYYY-MM-DD"）。日時未定なら空、1日だけの予定なら1件 */
export function eventDayKeys(event: EventDays): string[] {
  if (!event.eventDate) return [];
  const first = jstDateKey(toDate(event.eventDate));
  const keys = [first];
  if (event.endDay && event.endDay > first) {
    let k = first;
    while (keys.length < MAX_EVENT_DAYS) {
      k = addDaysKey(k, 1);
      if (k > event.endDay) break;
      keys.push(k);
    }
  }
  return keys;
}

export function isMultiDay(event: EventDays): boolean {
  return eventDayKeys(event).length > 1;
}

/** 予定の最終日（"YYYY-MM-DD"）。「これからの予定」かどうかの判定に使う。日時未定なら null */
export function eventLastDayKey(event: EventDays): string | null {
  const keys = eventDayKeys(event);
  return keys.length ? keys[keys.length - 1] : null;
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** "2027-08-28" → 「8/28(土)」 */
export function formatDayKey(key: string): string {
  const [, m, d] = key.split("-").map(Number);
  const w = WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()];
  return `${m}/${d}(${w})`;
}

/** 片日参加の日（DBでは "2027-08-28,2027-08-29" のようなカンマ区切り。null は全日参加） */
export function parseAttendDays(value: string | null | undefined): string[] | null {
  if (!value) return null;
  const days = value.split(",").filter(Boolean);
  return days.length ? days : null;
}

/** 全日参加なら null、片日参加なら「8/28(土)のみ」のような表示 */
export function attendDaysLabel(attendDays: string | null | undefined, dayKeys: string[]): string | null {
  const days = parseAttendDays(attendDays)?.filter((d) => dayKeys.includes(d));
  if (!days || days.length === 0 || days.length >= dayKeys.length) return null;
  return `${days.map(formatDayKey).join("・")}のみ`;
}

/**
 * フォームで選ばれた日を検証して保存用の値にする。
 * 全日を選んだ場合は null（全日参加）、1日も正しい日が無ければ undefined（エラー）。
 */
export function normalizeAttendDays(selected: string[], dayKeys: string[]): string | null | undefined {
  const days = dayKeys.filter((k) => selected.includes(k));
  if (days.length === 0) return undefined;
  if (days.length === dayKeys.length) return null;
  return days.join(",");
}

/** その日に参加するか（全日参加、またはその日を含む片日参加） */
export function attendsOn(attendDays: string | null | undefined, dayKey: string): boolean {
  const days = parseAttendDays(attendDays);
  return !days || days.includes(dayKey);
}
