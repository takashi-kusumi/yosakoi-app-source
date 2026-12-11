import { jstNowMinutes, splitRowsByNow, scheduleTimeLabel, type ScheduleRow } from "@/lib/eventSchedule";
import { flowForRow, type OwnFlow } from "@/lib/venueFlow";
import { VenueFlowView } from "@/components/VenueFlowView";
import { isGatheringItem, minutesOf } from "@/lib/scheduleParse";
import { mapHref } from "@/lib/mapLink";
import { noteWithoutKind, performanceKind } from "@/lib/scheduleKind";
import { KindPill } from "@/components/KindPill";

const NEXT_LIST_COUNT = 4;

function untilLabel(diff: number): string {
  if (diff <= 0) return "まもなく";
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h === 0) return `あと${m}分`;
  return m === 0 ? `あと${h}時間` : `あと${h}時間${m}分`;
}

function rowMap(r: ScheduleRow): string | null {
  return r.mapUrl || (isGatheringItem(r.item) && r.place) ? mapHref(r) : null;
}

/** お祭り当日のホーム: 「次は何か」を1つの大きなカードで見せて、そのあとの予定を並べる */
export function ScheduleNextUp({ rows, flows = [] }: { rows: ScheduleRow[]; flows?: OwnFlow[] }) {
  const nowMin = jstNowMinutes();
  const { past, current, upcoming } = splitRowsByNow(rows, nowMin);
  const next = upcoming[0] ?? null;
  const after = upcoming.slice(1, 1 + NEXT_LIST_COUNT);
  const start = next ? minutesOf(next.startText) : null;
  const changed = next ? !!next.changedFrom || !!next.placeChangedFrom : false;
  const nextMap = next ? rowMap(next) : null;
  const nextFlow = next?.isPerformance ? flowForRow(flows, next) : null;
  const nextKind = next?.isPerformance ? performanceKind(next.note) : null;
  const nextNote = next ? (next.isPerformance ? noteWithoutKind(next.note) : next.note && next.note.trim() !== "地図" ? next.note : null) : null;

  return (
    <div className="space-y-2.5">
      {current && (
        <div className="flex items-baseline gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
          <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">いま</span>
          <span className="text-sm font-bold text-neutral-900">
            {current.item}
          </span>
          <span className="ml-auto shrink-0 text-xs tabular-nums text-neutral-500">{scheduleTimeLabel(current)}</span>
        </div>
      )}

      <div
        className={`rounded-2xl border-2 px-4 py-3.5 ${
          next && changed ? "border-red-400 bg-amber-50" : "border-orange-400 bg-orange-50"
        }`}
      >
        {next ? (
          <>
            <p className="text-[11px] font-bold text-orange-800">次は</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xl font-bold leading-tight text-neutral-900">
              {next.item}
              {nextKind && <KindPill kind={nextKind} size="lg" />}
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-extrabold tabular-nums text-neutral-900">{next.startText || "時間未定"}</span>
              {next.changedFrom && (
                <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">変更あり</span>
              )}
              {start !== null && <span className="ml-auto text-sm font-bold text-orange-700">{untilLabel(start - nowMin)}</span>}
            </div>
            {next.changedFrom && <p className="text-xs text-neutral-500 line-through">もとは {next.changedFrom}</p>}
            {(next.place || nextMap) && (
              <p className="mt-1.5 text-base font-bold text-neutral-900">{next.place || next.item}</p>
            )}
            {next.placeChangedFrom && (
              <p className="text-xs">
                <span className="mr-1 rounded-md bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">場所が変わりました</span>
                <span className="text-neutral-500 line-through">もとは {next.placeChangedFrom}</span>
              </p>
            )}
            {nextMap && (
              <a
                href={nextMap}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 block rounded-xl border border-orange-300 bg-white px-3 py-2.5 text-center text-sm font-bold text-orange-700 active:scale-[0.99]"
              >
                🗺 Googleマップで開く
              </a>
            )}
            {nextNote && <p className="mt-1.5 text-xs text-neutral-600">{nextNote}</p>}
            {nextFlow && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-bold text-orange-700">前後のチームを見る</summary>
                <div className="mt-1.5">
                  <VenueFlowView flow={nextFlow} />
                </div>
              </details>
            )}
          </>
        ) : (
          <p className="text-sm font-semibold text-neutral-700">
            {rows.length > 0 ? "今日の予定はすべて終わりました。おつかれさまでした！" : "予定は入っていません"}
          </p>
        )}
      </div>

      {after.length > 0 && (
        <div className="rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 shadow-sm">
          <p className="text-[11px] font-bold text-neutral-400">このあと</p>
          <ul className="mt-1 divide-y divide-neutral-100">
            {after.map((r) => {
              const rc = !!r.changedFrom || !!r.placeChangedFrom;
              const flow = r.isPerformance ? flowForRow(flows, r) : null;
              const map = rowMap(r);
              return (
                <li key={r.id} className={`py-2 text-sm ${r.isPerformance ? "rounded-lg bg-orange-50 px-2" : ""}`}>
                  <div className="flex items-baseline gap-2">
                    <span className="w-12 shrink-0 font-bold tabular-nums text-neutral-900">{r.startText || "—"}</span>
                    <span className={`min-w-0 flex-1 ${r.isPerformance ? "font-bold text-orange-800" : "text-neutral-800"}`}>
                      {r.item}
                      {r.isPerformance && performanceKind(r.note) && (
                        <span className="ml-1.5 align-middle">
                          <KindPill kind={performanceKind(r.note)!} size="sm" />
                        </span>
                      )}
                    </span>
                    {rc && <span className="shrink-0 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">変更あり</span>}
                    {map && (
                      <a href={map} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-bold text-orange-700 underline underline-offset-2">
                        地図
                      </a>
                    )}
                  </div>
                  {r.place && <p className="mt-0.5 pl-[3.5rem] text-xs text-neutral-500">{r.place}</p>}
                  {flow && (
                    <details className="mt-1">
                      <summary className="cursor-pointer pl-[4.25rem] text-[11px] font-bold text-orange-700">前後のチームを見る</summary>
                      <div className="mt-1.5">
                        <VenueFlowView flow={flow} />
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {past.length > 0 && (
        <details className="rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 shadow-sm">
          <summary className="cursor-pointer text-xs font-bold text-neutral-500">終わった予定 {past.length}件</summary>
          <ul className="mt-1 divide-y divide-neutral-100 opacity-60">
            {past.map((r) => (
              <li key={r.id} className="flex items-baseline gap-2 py-1.5 text-sm">
                <span className="w-12 shrink-0 font-bold tabular-nums text-neutral-700">{r.startText || "—"}</span>
                <span className="min-w-0 flex-1 text-neutral-700">{r.item}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
