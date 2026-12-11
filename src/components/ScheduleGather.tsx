import { isGatheringItem, minutesOf } from "@/lib/scheduleParse";
import { jstNowMinutes, type ScheduleRow } from "@/lib/eventSchedule";
import { mapHref } from "@/lib/mapLink";

function untilLabel(diff: number): string {
  if (diff <= 0) return "まもなく";
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h === 0) return `あと${m}分`;
  return m === 0 ? `あと${h}時間` : `あと${h}時間${m}分`;
}

function jstClock(d: Date): string {
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "numeric", minute: "2-digit", hour12: false }).format(d);
}

/** これから（または明日）の集合の行。当日は、集合の時刻を過ぎた行は外す（時刻が決まっていない行は残す） */
export function upcomingGatherings(rows: ScheduleRow[], tomorrow: boolean, nowMin: number): ScheduleRow[] {
  return rows.filter((r) => {
    if (!isGatheringItem(r.item)) return false;
    if (tomorrow) return true;
    const start = minutesOf(r.startText);
    return start === null || start >= nowMin;
  });
}

function MapButton({ row }: { row: Pick<ScheduleRow, "mapUrl" | "place"> }) {
  const href = mapHref(row);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 block rounded-xl border border-orange-300 bg-white px-3 py-2 text-center text-sm font-bold text-orange-700 active:scale-[0.99]"
    >
      🗺 Googleマップで開く
    </a>
  );
}

/** 集合のカード（次の集合を大きく）。当日は「次の集合」、前日の17時以降は「明日のはじめの集合」 */
export function GatherCard({ rows, tomorrow }: { rows: ScheduleRow[]; tomorrow: boolean }) {
  const nowMin = jstNowMinutes();
  const upcoming = upcomingGatherings(rows, tomorrow, nowMin);
  const next = upcoming[0];
  if (!next) return null;
  const idx = rows.findIndex((r) => r.id === next.id);
  const perf = rows.slice(idx + 1).find((r) => r.isPerformance);
  const start = minutesOf(next.startText);
  const changed = !!next.changedFrom || !!next.placeChangedFrom;

  return (
    <div className="rounded-2xl border-2 border-orange-400 bg-orange-50 px-4 py-3.5">
      <p className="text-[11px] font-bold text-orange-800">
        📍 {tomorrow ? "明日のはじめの集合" : "次の集合"}
        {perf && !tomorrow ? `　${perf.place || perf.item}${perf.startText ? `（${perf.startText}）` : ""}の前` : ""}
      </p>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
        <span className="text-3xl font-extrabold tabular-nums text-neutral-900">{next.startText || "時間未定"}</span>
        {next.changedFrom && <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">変更あり</span>}
        {!tomorrow && start !== null && (
          <span className="ml-auto text-sm font-bold text-orange-700">{untilLabel(start - nowMin)}</span>
        )}
      </div>
      {next.changedFrom && <p className="text-xs text-neutral-500 line-through">もとは {next.changedFrom}</p>}
      <p className="mt-1.5 text-base font-bold text-neutral-900">{next.place || next.item}</p>
      {next.placeChangedFrom && (
        <p className="text-xs text-neutral-500">
          <span className="mr-1 rounded-md bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white no-underline">場所が変わりました</span>
          <span className="line-through">もとは {next.placeChangedFrom}</span>
        </p>
      )}
      <MapButton row={next} />
      {(next.note || changed) && (
        <p className="mt-1.5 text-xs text-neutral-600">
          {next.note && <span>{next.note}　</span>}
          {changed && <span className="text-neutral-400">{jstClock(next.updatedAt)} に変更</span>}
        </p>
      )}
    </div>
  );
}

/** 次の集合のあとの集合（当日）。時刻と場所と地図 */
export function GatherRest({ rows }: { rows: ScheduleRow[] }) {
  const nowMin = jstNowMinutes();
  const rest = upcomingGatherings(rows, false, nowMin).slice(1);
  if (rest.length === 0) return null;
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 shadow-sm">
      <p className="text-[11px] font-bold text-neutral-400">このあとの集合</p>
      <ul className="mt-1 divide-y divide-neutral-100">
        {rest.map((r) => {
          const href = mapHref(r);
          return (
            <li key={r.id} className="flex items-baseline gap-2 py-1.5 text-sm">
              <span className="w-14 shrink-0 font-bold tabular-nums text-neutral-900">{r.startText || "—"}</span>
              <span className="min-w-0 flex-1 text-neutral-800">
                📍 {r.item}
                {r.place && <span className="ml-1 text-[11px] text-neutral-500">{r.place}</span>}
                {(r.changedFrom || r.placeChangedFrom) && <span className="ml-1 text-[11px] font-bold text-red-600">変更あり</span>}
              </span>
              {href && (
                <a href={href} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-bold text-orange-700 underline underline-offset-2">
                  地図
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 明日の集合と演舞の一覧（前日の17時以降のホーム用） */
export function TomorrowList({ rows }: { rows: ScheduleRow[] }) {
  const list = rows.filter((r) => isGatheringItem(r.item) || r.isPerformance);
  if (list.length === 0) return null;
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 shadow-sm">
      <p className="text-[11px] font-bold text-neutral-400">明日の集合と演舞</p>
      <ul className="mt-1 divide-y divide-neutral-100">
        {list.map((r) => (
          <li key={r.id} className="flex items-baseline gap-2 py-1.5 text-sm">
            <span className="w-14 shrink-0 font-bold tabular-nums text-neutral-900">{r.startText || "—"}</span>
            <span className={`min-w-0 flex-1 ${r.isPerformance ? "font-semibold text-orange-800" : "text-neutral-800"}`}>
              {isGatheringItem(r.item) ? "📍 " : ""}
              {r.item}
              {r.place && !r.isPerformance && <span className="ml-1 text-[11px] text-neutral-500">{r.place}</span>}
              {(r.changedFrom || r.placeChangedFrom) && <span className="ml-1 text-[11px] font-bold text-red-600">変更あり</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
