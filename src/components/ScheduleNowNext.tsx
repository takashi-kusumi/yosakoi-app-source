import { minutesOf } from "@/lib/scheduleParse";
import { jstNowMinutes, pickNowAndNext, scheduleTimeLabel, type ScheduleRow } from "@/lib/eventSchedule";
import { flowForRow, type OwnFlow } from "@/lib/venueFlow";
import { VenueFlowView } from "@/components/VenueFlowView";

function untilLabel(diff: number): string {
  if (diff <= 0) return "まもなく";
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h === 0) return `あと${m}分`;
  return m === 0 ? `あと${h}時間` : `あと${h}時間${m}分`;
}

/** 「いま」と「次の演舞」のカード。お祭り当日のホームと、しおりのページで使う */
export function ScheduleNowNext({ rows, flows = [] }: { rows: ScheduleRow[]; flows?: OwnFlow[] }) {
  const nowMin = jstNowMinutes();
  const { current, next } = pickNowAndNext(rows, nowMin);
  const hasPerformance = rows.some((r) => r.isPerformance);
  const nextStart = next ? minutesOf(next.startText) : null;
  const nextFlow = next ? flowForRow(flows, next) : null;

  return (
    <div className="space-y-2">
      <div className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3.5">
        <p className="text-[11px] font-bold text-orange-700">次の演舞</p>
        {next ? (
          <>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold tabular-nums text-neutral-900">{next.startText}</span>
              {nextStart !== null && (
                <span className="text-sm font-bold text-orange-700">{untilLabel(nextStart - nowMin)}</span>
              )}
            </div>
            <p className="mt-0.5 text-sm font-semibold text-neutral-800">{next.place || next.item}</p>
            {next.note && <p className="text-xs text-neutral-500">{next.note}</p>}
            {next.changedFrom && (
              <p className="mt-1 text-xs font-bold text-red-600">変更あり（{next.changedFrom} → {next.startText}）</p>
            )}
          </>
        ) : (
          <p className="mt-0.5 text-sm font-semibold text-neutral-700">
            {hasPerformance ? "今日の演舞はすべて終わりました。おつかれさまでした！" : "演舞の予定は入っていません"}
          </p>
        )}
      </div>
      {nextFlow && <VenueFlowView flow={nextFlow} />}
      {current && (
        <div className="flex items-baseline gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
          <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">いま</span>
          <span className="text-sm font-bold text-neutral-900">{current.item}</span>
          <span className="ml-auto shrink-0 text-xs tabular-nums text-neutral-500">{scheduleTimeLabel(current)}</span>
        </div>
      )}
    </div>
  );
}
